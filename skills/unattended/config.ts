/**
 * Reads what the config allows an unattended run in one repository.
 *
 * Usage: node config.ts --repo [<host>/]<owner>/<repo> [--checkout <folder>]
 *
 * Three files apply in turn: the user's ~/.agents/skills-config.json, the repository's .agents/skills-config.json on its
 * default branch, and .agents/skills-config.local.json in the main checkout of the given folder. With CI=true, only the
 * repository's file applies. It is read through gh, and the main checkout is found through git.
 *
 * Prints the settings that apply as JSON. Exits 2 with the reason when the run is blocked, such as when no entry covers
 * the repository, or a file is unreadable or not valid against its schema beside this script. Runs on Node.js 22.18 or
 * later, which strips the types. Node.js itself exits 1 when it cannot run the script.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

/** The part of JSON Schema draft 7 that the script checks. */
export interface Schema {
    description?: string;
    $ref?: string;
    type?: string;
    enum?: string[];
    pattern?: string;
    items?: Schema;
    required?: string[];
    properties?: Record<string, Schema>;
    propertyNames?: Schema;
    additionalProperties?: false | Schema;
    definitions?: Record<string, Schema>;
}

/** What a skill may do, and the account it writes from. */
interface SkillConfig {
    account?: string;
    actions?: string[];
}

/** The form of the committed and the local file. */
export interface RepositoryConfig {
    'account'?: string;
    'trustedAuthors'?: string[];
    'review'?: { verdicts?: string[]; actions?: string[] };
    'update-branch'?: SkillConfig;
    'clean-up'?: SkillConfig;
}

export interface Entry extends RepositoryConfig {
    account: string;
}

export interface Config {
    repositories: Record<string, Entry>;
}

type SkillSettings = SkillConfig & { actions: string[] };

export interface Settings {
    /** The key of the user's entry that applies. CI reads no entry. */
    'entry'?: string;
    'account': string;
    'trustedAuthors': string[];
    'review': { verdicts: string[]; actions: string[] };
    /** Without an account, the remote's own credentials decide who pushes. */
    'update-branch': SkillSettings;
    /** Without an account, the remote's own credentials delete the remote branch, and the active gh account edits. */
    'clean-up': SkillSettings;
}

const schemaFile = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, name), 'utf8')) as Schema;
const SCHEMA = schemaFile('config.schema.json');
export const REPOSITORY_SCHEMA = schemaFile('repository-config.schema.json');
const ANNOTATIONS = ['$schema', 'title', 'description', 'definitions'];
const CHECKED = ['type', 'enum', 'pattern', 'items', 'required', 'properties', 'propertyNames', 'additionalProperties'];
const TYPES = ['array', 'object', 'string'];
const DEFINITION = '#/definitions/';
const SHARED = `config.schema.json${DEFINITION}`;
const REPO = /^([A-Za-z0-9.-]+\/)?[A-Za-z0-9_-]+\/(?!.*\.git$)[A-Za-z0-9._-]+$/i;
const DEFAULT_HOST = 'github.com';
const COMMITTED = '.agents/skills-config.json';
const LOCAL = '.agents/skills-config.local.json';
// followRenames: a config can hold a stricter entry under the new name, which the old one would miss.
const QUERY = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name, followRenames: false) {
    defaultBranchRef { name }
    object(expression: "HEAD:${COMMITTED}") { ... on Blob { text isTruncated } }
    root: object(expression: "HEAD:") { ... on Tree { entries { name type } } }
  }
}`;

/**
 * Returns what keeps a value from matching the schema, one line per problem. Throws on a keyword, type, or reference it
 * does not know, so a rule added to the schema never goes unchecked.
 */
export function problems(value: unknown, schema: Schema = SCHEMA, at = 'the config', root = schema): string[] {
    if (schema.$ref !== undefined) {
        // Draft 7 ignores every keyword beside a $ref.
        const home = schema.$ref.startsWith(SHARED) ? SCHEMA : root;
        return problems(value, definition(home, schema.$ref.replace(SHARED, DEFINITION)), at, home);
    }
    const unknown = Object.keys(schema).find((key) => !ANNOTATIONS.includes(key) && !CHECKED.includes(key));

    if (unknown !== undefined) {
        throw new Error(`the schema uses ${unknown}, which the script does not check`);
    }
    if (schema.type !== undefined && !TYPES.includes(schema.type)) {
        throw new Error(`the schema uses type ${schema.type}, which the script does not check`);
    }
    if (schema.type !== undefined && typeOf(value) !== schema.type) {
        return [`${at}: not ${schema.type === 'string' ? 'a' : 'an'} ${schema.type}`];
    }
    const found: string[] = [];

    if (schema.enum !== undefined && !schema.enum.includes(value as string)) {
        found.push(`${at}: ${JSON.stringify(value)} is not one of ${schema.enum.join(', ')}`);
    }
    if (schema.pattern !== undefined && typeof value === 'string' && !new RegExp(schema.pattern, 'u').test(value)) {
        found.push(`${at}: ${JSON.stringify(value)} does not match: ${schema.description ?? schema.pattern}`);
    }
    if (Array.isArray(value)) {
        const { items } = schema;
        return items === undefined
            ? found
            : [...found, ...value.flatMap((item, index) => problems(item, items, `${at}[${String(index)}]`, root))];
    }
    return isRecord(value) ? [...found, ...recordProblems(value, schema, at, root)] : found;
}

/** Whether a text names one repository, as [<host>/]<owner>/<repo>, without the .git of a clone URL. */
export function isRepository(name: string): boolean {
    return REPO.test(name);
}

/** Returns the settings of the entry that covers the repository: its own, or else that of its owner. */
export function settings(config: Config, repo: string): Settings {
    const entries = new Map<string, [string, Entry]>();

    for (const [key, entry] of Object.entries(config.repositories)) {
        const [other] = entries.get(normalize(key)) ?? [];

        if (other !== undefined) {
            throw new Error(`${JSON.stringify(other)} and ${JSON.stringify(key)} name the same repositories`);
        }
        entries.set(normalize(key), [key, entry]);
    }
    const name = normalize(repo);
    const match = entries.get(name) ?? entries.get(name.replace(/[^/]+$/, '*'));

    if (match === undefined) {
        throw new Error(`no entry covers ${repo}`);
    }
    const [key, entry] = match;
    return { entry: key, ...complete(entry, entry.account) };
}

/** Returns what is left of the user's settings once the committed file tightens them and the local one replaces its own. */
export function layered(user: Settings, committed?: RepositoryConfig, local: RepositoryConfig = {}): Settings {
    const account = settled('account', user.account, committed?.account, local.account) ?? user.account;
    const both = (own: string[], other: string[] = []) =>
        committed === undefined ? own : own.filter((value) => other.some((item) => same(item, value)));
    const skill = (name: 'update-branch' | 'clean-up'): SkillSettings => {
        const [own, other, last] = [user[name], committed?.[name], local[name]];
        const writer = settled(`${name} account`, own.account, other?.account, last?.account);
        return {
            ...(writer === undefined ? {} : { account: writer }),
            actions: last?.actions ?? both(own.actions, other?.actions),
        };
    };
    return {
        // Not ...user, so the type check finds a setting that is missing here and would skip the other files.
        ...(user.entry === undefined ? {} : { entry: user.entry }),
        account,
        'trustedAuthors': local.trustedAuthors ?? both(user.trustedAuthors, committed?.trustedAuthors),
        'review': {
            verdicts: local.review?.verdicts ?? both(user.review.verdicts, committed?.review?.verdicts),
            actions: local.review?.actions ?? both(user.review.actions, committed?.review?.actions),
        },
        'update-branch': skill('update-branch'),
        'clean-up': skill('clean-up'),
    };
}

/** Returns the account of the local file, or else of the user. Throws when the committed file names another one. */
function settled(name: string, user?: string, committed?: string, local?: string): string | undefined {
    if (committed !== undefined && local === undefined && (user === undefined || !same(committed, user))) {
        throw new Error(
            `${COMMITTED} names the ${name} ${committed}, and the user's config ${user ?? 'none'}. ${LOCAL} can settle it`,
        );
    }
    return local ?? user;
}

/** Returns the settings of a committed file that applies alone, as in CI. */
export function alone(config: RepositoryConfig): Settings {
    if (config.account === undefined) {
        throw new Error('account is missing, which CI needs');
    }
    return complete(config, config.account);
}

/** Returns every setting of one file, with an empty list for each that it leaves out. */
function complete(config: RepositoryConfig, account: string): Settings {
    const { trustedAuthors = [], review = {}, 'update-branch': update = {}, 'clean-up': cleanUp = {} } = config;
    return {
        account,
        trustedAuthors,
        'review': { verdicts: review.verdicts ?? [], actions: review.actions ?? [] },
        'update-branch': { ...update, actions: update.actions ?? [] },
        'clean-up': { ...cleanUp, actions: cleanUp.actions ?? [] },
    };
}

/**
 * Whether a remote's URL names the repository, given as <host>/<owner>/<repo> in lower case. The host of an SSH URL can
 * be an alias from the user's SSH config, so only the one of a web URL counts.
 */
export function isRemoteOf(url: string, repo: string): boolean {
    const plain = url
        .toLowerCase()
        .replace(/\/+$/, '')
        .replace(/\.git$/, '');
    const [, host, path] = /^https?:\/\/(?:[^/]*@)?([^/:]+)(?::\d+)?\/(.+)$/.exec(plain) ?? [];

    if (host !== undefined && path !== undefined) {
        return normalize(`${host}/${path}`) === repo;
    }
    const name = repo.slice(repo.indexOf('/') + 1);
    return plain.endsWith(`/${name}`) || plain.endsWith(`:${name}`);
}

/** Reads the text of a config. Throws when it is not valid. */
function parse(text: string, schema: Schema): unknown {
    // Windows PowerShell 5.1 and some editors start a UTF-8 file with a byte order mark, which JSON.parse refuses.
    const json = text.replace(/^\uFEFF/, '');
    const config: unknown = JSON.parse(json);
    const found = [...repeatedKeys(json), ...problems(config, schema)];

    if (found.length > 0) {
        throw new Error(found.join('\n'));
    }
    return config;
}

/** Returns the text of a file, or undefined when it does not exist. */
function textOf(path: string): string | undefined {
    try {
        return readFileSync(path, 'utf8');
    } catch (error) {
        const broken = [dirname(path), path].find(isBrokenLink);

        if (broken !== undefined) {
            throw new Error(`${broken} is a symlink to a missing target`, { cause: error });
        }
        if (isMissing(error)) {
            return undefined;
        }
        throw error;
    }
}

const isBrokenLink = (path: string) => lstatSync(path, { throwIfNoEntry: false }) !== undefined && !existsSync(path);

/** Returns the text of the committed file on the repository's default branch, or undefined when it does not exist. */
function committedText(repo: string): string | undefined {
    const [host = '', owner = '', name = ''] = normalize(repo).split('/');
    const fields = ['-f', `owner=${owner}`, '-f', `name=${name}`, '-f', `query=${QUERY}`];
    const { data } = JSON.parse(run('gh', ['api', 'graphql', '--hostname', host, ...fields])) as {
        data: {
            repository: {
                defaultBranchRef: { name: string } | null;
                object: { text?: string | null; isTruncated?: boolean } | null;
                root: { entries: { name: string; type: string }[] } | null;
            };
        };
    };
    const { defaultBranchRef, object, root } = data.repository;

    // Without a branch to read, a missing file says nothing.
    if (defaultBranchRef === null) {
        throw new Error('the repository shows no default branch');
    }
    if (object === null) {
        // GitHub follows no symlink or submodule, and returns nothing for a file behind one.
        if (root?.entries.some(({ name, type }) => name === '.agents' && type !== 'tree')) {
            throw new Error('.agents is a symlink or a submodule there, which GitHub does not follow');
        }
        return undefined;
    }
    if (typeof object.text !== 'string' || object.isTruncated !== false) {
        throw new Error('not a text file that GitHub returns as a whole');
    }
    return object.text;
}

/** Returns the main checkout of the repository the folder belongs to, or undefined when that one is bare. */
function mainCheckout(folder: string, repo: string): string | undefined {
    const urls = [...run('git', ['-C', folder, 'remote', '-v']).matchAll(/\t(.+) \(fetch\)/g)];

    if (!urls.some(([, url = '']) => isRemoteOf(url, normalize(repo)))) {
        throw new Error(`no remote of this checkout names ${repo}`);
    }
    const fields = run('git', ['-C', folder, 'worktree', 'list', '--porcelain', '-z']).split('\0');
    const first = (fields[0] ?? '').replace(/^worktree /, '');
    const isBare = ['-c', 'safe.bareRepository=all', '-C', first, 'rev-parse', '--is-bare-repository'];

    // The list has a field for this too, which Git 2.47 leaves out once a worktree has a sparse checkout.
    if (run('git', isBare).trim() === 'true') {
        return undefined;
    }
    const dirs = run('git', ['-C', folder, 'rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir']);
    const [own, common] = dirs.split(/\r?\n/);

    // A main checkout names itself, since the list goes by its Git folder, which can lie elsewhere. From a worktree of a
    // submodule, the list names the Git folder, which knows the checkout.
    const main = own === common ? folder : first;
    return run('git', ['-C', main, 'rev-parse', '--show-toplevel']).replace(/\r?\n$/, '');
}

/**
 * Whether Git tracks the local file, so that others can have written it. A tracked .agents is a symlink or a submodule,
 * which brings the file along. Git leaves the folder of a submodule behind when it switches to a branch without it. The
 * case is ignored, as some file systems do.
 */
function isTracked(checkout: string): boolean {
    const files = run('git', ['-C', checkout, 'ls-files', '-z', '--', ':(top,icase).agents']).toLowerCase().split('\0');
    return (
        files.includes('.agents') ||
        files.includes(LOCAL) ||
        existsSync(join(checkout, '.agents', '.git')) ||
        isTrackedByShortName(checkout)
    );
}

/** Whether Git tracks the local file under a Windows short name, such as AGENTS~1 for .agents. */
function isTrackedByShortName(checkout: string): boolean {
    const local = realPath(join(checkout, LOCAL));
    return run('git', ['-C', checkout, 'ls-files', '-z', '--', ':(top)*~*'])
        .split('\0')
        .some((file) => realPath(join(checkout, file)) === local);
}

/** Returns the long name of a path, or undefined when it does not exist. */
function realPath(path: string): string | undefined {
    try {
        return realpathSync.native(path);
    } catch {
        return undefined;
    }
}

/**
 * The variables a command does not get. Git sets ones such as GIT_DIR for its hooks, and they would point each command at
 * another repository. The other two make gh color its JSON.
 */
const LEFT_OUT = /^(GIT_.*|CLICOLOR_FORCE|GH_FORCE_TTY)$/i;

/** Returns what a command prints. Throws when it fails. */
function run(command: string, args: string[]): string {
    const { error, status, stdout, stderr } = spawnSync(command, args, {
        // Windows looks for the command in this folder first, and the current one can be the checkout under review.
        cwd: import.meta.dirname,
        encoding: 'utf8',
        env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !LEFT_OUT.test(key))),
        maxBuffer: 16 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
    });

    if (error !== undefined) {
        throw error;
    }
    if (status !== 0) {
        throw new Error(`${command} failed: ${stderr.trim() || `exit code ${String(status)}`}`);
    }
    return stdout;
}

/** Returns what the action returns, and puts the source in front of the message of an error. */
function from<T>(source: string, action: () => T): T {
    try {
        return action();
    } catch (error) {
        throw new Error(`${source}: ${describe(error)}`, { cause: error });
    }
}

/**
 * Returns a problem for each key that one object of the valid JSON text holds twice. JSON.parse keeps the last copy and
 * drops the others without a check.
 */
function repeatedKeys(json: string): string[] {
    const objects: Set<string>[] = [];
    const found: string[] = [];

    // Matches each string as a whole, so a brace or a colon inside one does not count. Only a key has a colon behind it.
    for (const { 0: token, 1: key, index } of json.matchAll(/("(?:[^"\\]|\\.)*")\s*:|"(?:[^"\\]|\\.)*"|[{}]/g)) {
        if (token === '{') {
            objects.push(new Set());
        } else if (token === '}') {
            objects.pop();
        } else if (key !== undefined) {
            const name = JSON.parse(key) as string;

            if (objects.at(-1)?.has(name)) {
                const line = json.slice(0, index).split('\n').length;
                found.push(`the config, line ${String(line)}: ${JSON.stringify(name)} is repeated in the same object`);
            }
            objects.at(-1)?.add(name);
        }
    }
    return found;
}

function recordProblems(value: Record<string, unknown>, schema: Schema, at: string, root: Schema): string[] {
    const { required = [], properties = {}, propertyNames, additionalProperties } = schema;
    const missing = required.filter((key) => !Object.hasOwn(value, key)).map((key) => `${at}: ${key} is missing`);
    return [
        ...missing,
        ...Object.entries(value).flatMap(([key, item]) => {
            const path = `${at}[${JSON.stringify(key)}]`;
            const names = propertyNames === undefined ? [] : problems(key, propertyNames, `${at}, key`, root);
            const property = Object.hasOwn(properties, key) ? properties[key] : additionalProperties;

            if (property === false) {
                return [...names, `${path}: unknown field`];
            }
            return property === undefined ? names : [...names, ...problems(item, property, path, root)];
        }),
    ];
}

function definition(root: Schema, ref: string): Schema {
    const found = ref.startsWith(DEFINITION) ? root.definitions?.[ref.slice(DEFINITION.length)] : undefined;

    if (found === undefined) {
        throw new Error(`the schema refers to ${ref}, which the script does not find`);
    }
    return found;
}

/**
 * Names a repository, or all of an owner's, the way each spelling of it compares equal. GitHub ignores the case, and gh
 * takes each subdomain of github.com, such as www or ssh, for github.com. A host may also end in a dot.
 */
function normalize(name: string): string {
    const full = name.split('/').length === 2 ? `${DEFAULT_HOST}/${name}` : name;
    return full.toLowerCase().replace(/^(?:[^/]+\.)?github\.com\.?\//, `${DEFAULT_HOST}/`);
}

/** Whether two logins, verdicts, or actions are the same. GitHub ignores the case of a login. */
function same(one: string, other: string): boolean {
    return one.toLowerCase() === other.toLowerCase();
}

function typeOf(value: unknown): string {
    if (Array.isArray(value)) {
        return 'array';
    }
    return value === null ? 'null' : typeof value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeOf(value) === 'object';
}

function isMissing(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function describe(error: unknown): string {
    return (error instanceof Error ? error.message : String(error)).trim();
}

function main(): void {
    const { repo, checkout } = parseArgs({
        options: { repo: { type: 'string' }, checkout: { type: 'string' } },
    }).values;

    if (repo === undefined || checkout === '') {
        throw new Error('Usage: node config.ts --repo [<host>/]<owner>/<repo> [--checkout <folder>]');
    }
    if (!isRepository(repo)) {
        throw new Error(`${JSON.stringify(repo)} is not a repository, as [<host>/]<owner>/<repo> without .git`);
    }
    const home = homedir();

    // An empty or relative one would read the config from the current folder, which can be the checkout under review.
    if (!isAbsolute(home)) {
        throw new Error(`the home folder, ${JSON.stringify(home)}, is not an absolute path`);
    }
    const path = join(home, '.agents', 'skills-config.json');
    const result = process.env['CI'] === 'true' ? inCi(path, repo) : onDevice(path, repo, checkout);
    console.log(JSON.stringify(result, null, 2));
}

interface Result extends Settings {
    /** The files the settings come from. */
    files: string[];
}

function inCi(path: string, repo: string): Result {
    // CI can be set on the user's own device too, where the repository would then decide whose code runs.
    if (from(path, () => textOf(path)) !== undefined) {
        throw new Error(`${path} exists, and CI is true. Only one of the two can hold, so unset CI or remove the file`);
    }
    const source = committedSource(repo);
    return from(source, () => {
        const config = committedConfig(repo);

        if (config === undefined) {
            throw new Error('the file does not exist');
        }
        return { ...alone(config), files: [source] };
    });
}

function onDevice(path: string, repo: string, checkout: string | undefined): Result {
    const user = from(path, () => {
        const text = textOf(path);

        if (text === undefined) {
            throw new Error('the file does not exist');
        }
        return settings(parse(text, SCHEMA) as Config, repo);
    });
    const source = committedSource(repo);
    const committed = from(source, () => committedConfig(repo));
    const local = checkout === undefined ? {} : localConfig(resolve(checkout), repo);
    return {
        ...layered(user, committed, local.config),
        files: [
            path,
            ...(committed === undefined ? [] : [source]),
            ...(local.config === undefined ? [] : [local.path]),
        ],
    };
}

const committedSource = (repo: string) => `${COMMITTED} on the default branch of ${repo}`;

function committedConfig(repo: string): RepositoryConfig | undefined {
    const text = committedText(repo);
    return text === undefined ? undefined : (parse(text, REPOSITORY_SCHEMA) as RepositoryConfig);
}

type LocalConfig = { path: string; config: RepositoryConfig } | { config?: never };

function localConfig(folder: string, repo: string): LocalConfig {
    const main = from(folder, () => mainCheckout(folder, repo));

    if (main === undefined) {
        return {};
    }
    const path = join(main, LOCAL);
    return from(path, () => {
        if (existsSync(path) && isTracked(main)) {
            throw new Error('Git tracks this file, or what .agents leads to, so others can have written it');
        }
        if (existsSync(path) && [dirname(path), path].some((part) => lstatSync(part).isSymbolicLink())) {
            throw new Error('this file or .agents is a symlink, so others can have written what it leads to');
        }
        const text = textOf(path);
        return text === undefined ? {} : { path, config: parse(text, REPOSITORY_SCHEMA) as RepositoryConfig };
    });
}

// A skill is often installed through a symlink, so compare real paths. import.meta.main is not true on
// every supported Node.js: 23.x and 24.0 lack it, and 24.2 reports false for a .ts file.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
    try {
        main();
    } catch (error) {
        console.error(describe(error));
        process.exitCode = 2;
    }
}
