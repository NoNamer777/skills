/**
 * Reads what the user's config, ~/.agents/skills-config.json, allows an unattended run in one repository.
 *
 * Usage: node config.ts --repo [<host>/]<owner>/<repo>
 *
 * Prints the settings that apply as JSON. Exits 2 with the reason when the run is blocked: no entry covers the
 * repository, the config is missing, unreadable, or not valid against config.schema.json beside this script, or the home
 * folder is not an absolute path. Runs on Node.js 22.18 or later, which strips the types. Node.js itself exits 1 when it
 * cannot run the script.
 */
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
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

export interface Entry {
    account: string;
    trustedAuthors?: string[];
    review?: { verdicts?: string[]; actions?: string[] };
}

export interface Config {
    repositories: Record<string, Entry>;
}

export interface Settings {
    /** The key of the entry that applies. */
    entry: string;
    account: string;
    trustedAuthors: string[];
    review: { verdicts: string[]; actions: string[] };
}

const SCHEMA = JSON.parse(readFileSync(join(import.meta.dirname, 'config.schema.json'), 'utf8')) as Schema;
const ANNOTATIONS = ['$schema', 'title', 'description', 'definitions'];
const CHECKED = ['type', 'enum', 'pattern', 'items', 'required', 'properties', 'propertyNames', 'additionalProperties'];
const TYPES = ['array', 'object', 'string'];
const DEFINITION = '#/definitions/';
const REPO = /^([A-Za-z0-9.-]+\/)?[A-Za-z0-9_-]+\/(?!.*\.git$)[A-Za-z0-9._-]+$/i;
const DEFAULT_HOST = 'github.com';

/**
 * Returns what keeps a value from matching the schema, one line per problem. Throws on a keyword, type, or reference it
 * does not know, so a rule added to the schema never goes unchecked.
 */
export function problems(value: unknown, schema: Schema = SCHEMA, at = 'the config', root = schema): string[] {
    if (schema.$ref !== undefined) {
        // Draft 7 ignores every keyword beside a $ref.
        return problems(value, definition(root, schema.$ref), at, root);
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
    const [key, { account, trustedAuthors = [], review: { verdicts = [], actions = [] } = {} }] = match;
    return { entry: key, account, trustedAuthors, review: { verdicts, actions } };
}

/** Reads a config file. Throws when it is missing, unreadable, or not valid. */
export function read(path: string): Config {
    let text: string;

    try {
        text = readFileSync(path, 'utf8');
    } catch (error) {
        throw isMissing(error) ? new Error('the file does not exist') : error;
    }
    // Windows PowerShell 5.1 and some editors start a UTF-8 file with a byte order mark, which JSON.parse refuses.
    const json = text.replace(/^\uFEFF/, '');
    const config: unknown = JSON.parse(json);
    const found = [...repeatedKeys(json), ...problems(config)];

    if (found.length > 0) {
        throw new Error(found.join('\n'));
    }
    return config as Config;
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
    const { repo } = parseArgs({ options: { repo: { type: 'string' } } }).values;

    if (repo === undefined) {
        throw new Error('Usage: node config.ts --repo [<host>/]<owner>/<repo>');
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

    try {
        console.log(JSON.stringify(settings(read(path), repo), null, 2));
    } catch (error) {
        throw new Error(`${path}: ${describe(error)}`, { cause: error });
    }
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
