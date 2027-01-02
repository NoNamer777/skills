import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    alone,
    isRemoteOf,
    isRepository,
    layered,
    problems,
    REPOSITORY_SCHEMA,
    settings,
    type Entry,
    type RepositoryConfig,
    type Schema,
} from '../skills/unattended/config.ts';
import { ghEnv, ghLog, installGh } from './gh-stub.ts';

const SKILL = join(import.meta.dirname, '../skills/unattended');

const ENTRY = {
    'account': 'critsource-bot',
    'trustedAuthors': ['NoNamer777', 'renovate[bot]'],
    'review': {
        verdicts: ['approve', 'comment', 'request-changes'],
        actions: ['resolve-thread', 'create-issue'],
    },
    'update-branch': {
        account: 'NoNamer777',
        actions: ['push', 'resolve-conflict', 'drop-approval', 'edit-pull-request', 'rerun-checks', 'stack'],
    },
    'clean-up': {
        account: 'NoNamer777',
        actions: [
            'remove',
            'delete-remote-branch',
            'resolve-thread',
            'create-issue',
            'edit-issue',
            'close-issue',
            'edit-pull-request',
            'post-merge',
            'stack',
            'sweep',
        ],
    },
};

/** The settings of a config that allows nothing. */
const NOTHING = {
    'trustedAuthors': [],
    'review': { verdicts: [], actions: [] },
    'update-branch': { actions: [] },
    'clean-up': { actions: [] },
};

/** What is left of ENTRY where a file allows nothing: the accounts of the two skills that have one. */
const ACCOUNTS = {
    'update-branch': { account: 'NoNamer777', actions: [] },
    'clean-up': { account: 'NoNamer777', actions: [] },
};

/** A config with one entry, which holds the given changes. */
const config = (changes: object = {}, key = 'critsource/*') => ({ repositories: { [key]: { ...ENTRY, ...changes } } });

const AT = 'the config["repositories"]["critsource/*"]';

describe('problems', () => {
    it('takes a config with every field', () => {
        expect(problems({ $schema: 'x', ...config() })).toEqual([]);
    });

    it('takes the examples of the skill', () => {
        const text = readFileSync(join(SKILL, 'SKILL.md'), 'utf8');
        const [user = '', repository = '', ...rest] = [...text.matchAll(/```json\n(.*?)```/gs)].map(
            ([, json = '']) => json,
        );

        expect(problems(JSON.parse(user))).toEqual([]);
        expect(problems(JSON.parse(repository), REPOSITORY_SCHEMA)).toEqual([]);
        expect(rest).toEqual([]);
    });

    it('takes an entry with only an account', () => {
        expect(problems({ repositories: { 'o/r': { account: 'a' } } })).toEqual([]);
    });

    it.each([
        'o/r',
        'o/*',
        'My-Org_1/A.b_C-2',
        'o/a.github.io',
        'o/.github',
        'o/git',
        'GitHub-1.example.com/o/r',
        'github.example.com/o/*',
    ])('takes the key %s', (key) => {
        expect(problems(config({}, key))).toEqual([]);
    });

    it.each([
        '*',
        '*/*',
        '*/r',
        'o',
        'o/',
        '/r',
        'o/r*',
        'o/**',
        'https://github.com/o/r',
        'a/b/c/d',
        'o/r\n',
        'o /r',
        'o/a b',
        'a.b/r',
        'h_1/o/r',
        'o/r.git',
        'o/r.GIT',
        'h.com/o/r.Git',
    ])('refuses the key %j', (key) => {
        expect(problems(config({}, key))).toEqual([
            expect.stringContaining(`key: ${JSON.stringify(key)} does not match`) as string,
        ]);
    });

    it.each(['a', 'My-Org_1', 'app-1[bot]'])('takes the login %s', (login) => {
        expect(problems(config({ account: login, trustedAuthors: [login] }))).toEqual([]);
    });

    it.each(['', '*', '*a', 'a*', 'a.b', 'a b', '@a', 'app/a', '[bot]', 'a[bot]b', 'a\n'])(
        'refuses the login %j',
        (login) => {
            const problem = `${JSON.stringify(login)} does not match: The login of a GitHub account, in letters, digits, `;

            expect(problems(config({ account: login, trustedAuthors: ['a', login] }))).toEqual([
                expect.stringContaining(`${AT}["account"]: ${problem}`) as string,
                expect.stringContaining(`${AT}["trustedAuthors"][1]: ${problem}`) as string,
            ]);
        },
    );

    it('names the pattern of a value that the schema does not describe', () => {
        expect(problems('b', { pattern: '^a$' })).toEqual(['the config: "b" does not match: ^a$']);
    });

    it.each([
        ['a config that is a list', [], 'the config: not an object'],
        ['a config that is null', null, 'the config: not an object'],
        ['a schema that is no text', { ...config(), $schema: 1 }, 'the config["$schema"]: not a string'],
        ['repositories that are a list', { repositories: [] }, 'the config["repositories"]: not an object'],
        ['no repositories', {}, 'the config: repositories is missing'],
        ['an unknown field', { ...config(), repos: {} }, 'the config["repos"]: unknown field'],
        ['an entry that is no object', { repositories: { 'o/r': 'x' } }, '["o/r"]: not an object'],
        ['no account', config({ account: undefined }), `${AT}["account"]: not a string`],
        ['an entry without its account', { repositories: { 'o/r': {} } }, '["o/r"]: account is missing'],
        ['an unknown setting', config({ trusted: [] }), `${AT}["trusted"]: unknown field`],
        ['an inherited name', config({ constructor: 'x' }), `${AT}["constructor"]: unknown field`],
        ['trusted authors that are no list', config({ trustedAuthors: 'a' }), `${AT}["trustedAuthors"]: not an array`],
        ['an author that is no text', config({ trustedAuthors: [1] }), `${AT}["trustedAuthors"][0]: not a string`],
        ['an unknown review setting', config({ review: { verdict: [] } }), `${AT}["review"]["verdict"]: unknown field`],
        ['a review that is a list', config({ review: [] }), `${AT}["review"]: not an object`],
        [
            'verdicts that are no list',
            config({ review: { verdicts: 'approve' } }),
            `${AT}["review"]["verdicts"]: not an array`,
        ],
        [
            'actions that are no list',
            config({ review: { actions: 'create-issue' } }),
            `${AT}["review"]["actions"]: not an array`,
        ],
        [
            'an unknown verdict',
            config({ review: { verdicts: ['Approve'] } }),
            `${AT}["review"]["verdicts"][0]: "Approve" is not one of approve, comment, request-changes`,
        ],
        [
            'a verdict in a list of its own',
            config({ review: { verdicts: [['approve']] } }),
            `${AT}["review"]["verdicts"][0]: ["approve"] is not one of approve, comment, request-changes`,
        ],
        [
            'an unknown action',
            config({ review: { actions: ['merge'] } }),
            `${AT}["review"]["actions"][0]: "merge" is not one of resolve-thread, create-issue`,
        ],
        [
            'an unknown update-branch setting',
            config({ 'update-branch': { verdicts: [] } }),
            `${AT}["update-branch"]["verdicts"]: unknown field`,
        ],
        [
            'an update-branch account that is no login',
            config({ 'update-branch': { account: 1 } }),
            `${AT}["update-branch"]["account"]: not a string`,
        ],
        [
            'an update-branch account that is a wildcard',
            config({ 'update-branch': { account: '*' } }),
            'That of a GitHub App ends in [bot].',
        ],
        ['an update-branch that is a list', config({ 'update-branch': [] }), `${AT}["update-branch"]: not an object`],
        [
            'update-branch actions that are no list',
            config({ 'update-branch': { actions: 'push' } }),
            `${AT}["update-branch"]["actions"]: not an array`,
        ],
        [
            'an action of review for update-branch',
            config({ 'update-branch': { actions: ['create-issue'] } }),
            `${AT}["update-branch"]["actions"][0]: "create-issue" is not one of push, resolve-conflict, drop-approval, edit-pull-request, rerun-checks, stack`,
        ],
        [
            'an unknown clean-up setting',
            config({ 'clean-up': { verdicts: [] } }),
            `${AT}["clean-up"]["verdicts"]: unknown field`,
        ],
        [
            'a clean-up account that is a wildcard',
            config({ 'clean-up': { account: '*' } }),
            'That of a GitHub App ends in [bot].',
        ],
        ['a clean-up that is a list', config({ 'clean-up': [] }), `${AT}["clean-up"]: not an object`],
        [
            'clean-up actions that are no list',
            config({ 'clean-up': { actions: 'remove' } }),
            `${AT}["clean-up"]["actions"]: not an array`,
        ],
        [
            'an action of update-branch for clean-up',
            config({ 'clean-up': { actions: ['push'] } }),
            `${AT}["clean-up"]["actions"][0]: "push" is not one of remove, delete-remote-branch, resolve-thread, create-issue, edit-issue, close-issue, edit-pull-request, post-merge, stack, sweep`,
        ],
    ])('refuses %s', (_, value, problem) => {
        // The end of the message, where a value added to a list would show.
        expect(problems(value).map((found) => found.slice(-problem.length))).toEqual([problem]);
    });

    it('lists every problem', () => {
        expect(problems({ x: 1, repositories: { 'o': {}, 'o/r': { account: 'a', x: 1 } } })).toHaveLength(4);
    });

    it.each([
        ['keyword', { minLength: 1 }, 'the schema uses minLength'],
        ['type', { type: 'integer' }, 'the schema uses type integer'],
        ['definition', { $ref: '#/definitions/x', definitions: {} }, 'the schema refers to #/definitions/x'],
        [
            'kind of reference',
            { $ref: '#/Definitions/x', definitions: { x: {} } },
            'the schema refers to #/Definitions/x',
        ],
    ])('throws on a %s it does not know', (_, schema, message) => {
        expect(() => problems('x', schema as Schema)).toThrow(message);
    });

    it.each([
        ['a list without items', { type: 'array' }, [1]],
        ['a field the schema does not name', { type: 'object' }, { x: 1 }],
        ['a pattern on a value that is no text', { pattern: 'a' }, 1],
    ])('takes %s, as JSON Schema does', (_, schema, value) => {
        expect(problems(value, schema)).toEqual([]);
    });
});

describe('problems of the repository config', () => {
    it.each([
        ['every field', { $schema: 'x', ...ENTRY }],
        ['no field', {}],
    ])('takes %s', (_, value) => {
        expect(problems(value, REPOSITORY_SCHEMA)).toEqual([]);
    });

    it.each([
        ['the form of the user config', config(), 'the config["repositories"]: unknown field'],
        ['an unknown field', { trusted: [] }, 'the config["trusted"]: unknown field'],
        ['a list', [], 'the config: not an object'],
        ['a schema that is no text', { $schema: 1 }, 'the config["$schema"]: not a string'],
        ['an account that is no text', { account: 1 }, 'the config["account"]: not a string'],
        ['an unknown verdict', { review: { verdicts: ['x'] } }, '"x" is not one of approve, comment, request-changes'],
        ['an unknown update-branch action', { 'update-branch': { actions: ['x'] } }, '"x" is not one of push, '],
        ['an unknown clean-up action', { 'clean-up': { actions: ['x'] } }, '"x" is not one of remove, '],
    ])('refuses %s', (_, value, problem) => {
        expect(problems(value, REPOSITORY_SCHEMA)).toEqual([expect.stringContaining(problem) as string]);
    });

    it('checks each author with the definitions of the user config', () => {
        expect(problems({ trustedAuthors: ['a', '*'] }, REPOSITORY_SCHEMA)).toEqual([
            expect.stringContaining('the config["trustedAuthors"][1]: "*" does not match') as string,
        ]);
    });
});

describe('layered', () => {
    const user = { entry: 'critsource/*', ...ENTRY };

    it('keeps the settings of the user without other files', () => {
        expect(layered(user)).toEqual(user);
    });

    it('keeps only what the committed file holds too', () => {
        const committed = {
            'trustedAuthors': ['nonamer777', 'stranger'],
            'review': { verdicts: ['comment', 'approve'], actions: ['create-issue'] },
            'update-branch': { actions: ['stack', 'push'] },
            'clean-up': { actions: ['sweep', 'remove'] },
        };
        const own = {
            ...user,
            'review': { verdicts: ['comment', 'request-changes'], actions: ['resolve-thread'] },
            'update-branch': { account: 'NoNamer777', actions: ['push', 'edit-pull-request'] },
            'clean-up': { account: 'NoNamer777', actions: ['remove', 'stack'] },
        };

        expect(layered(own, committed)).toEqual({
            ...user,
            'trustedAuthors': ['NoNamer777'],
            'review': { verdicts: ['comment'], actions: [] },
            'update-branch': { account: 'NoNamer777', actions: ['push'] },
            'clean-up': { account: 'NoNamer777', actions: ['remove'] },
        });
    });

    it.each([
        ['an empty file', {}],
        ['an empty object per skill', { 'review': {}, 'update-branch': {}, 'clean-up': {} }],
    ])('allows nothing that the committed file leaves out, %s', (_, committed) => {
        expect(layered(user, committed)).toEqual({
            ...user,
            ...NOTHING,
            ...ACCOUNTS,
        });
    });

    it.each<[string, RepositoryConfig, object]>([
        ['account', { account: 'x' }, { account: 'x' }],
        ['trusted authors', { trustedAuthors: ['x'] }, { trustedAuthors: ['x'] }],
        ['verdicts', { review: { verdicts: ['approve'] } }, { review: { verdicts: ['approve'], actions: [] } }],
        ['actions', { review: { actions: ['create-issue'] } }, { review: { verdicts: [], actions: ['create-issue'] } }],
        [
            'update-branch account',
            { 'update-branch': { account: 'x' } },
            { 'update-branch': { account: 'x', actions: [] } },
        ],
        [
            'update-branch actions',
            { 'update-branch': { actions: ['push'] } },
            { 'update-branch': { actions: ['push'] } },
        ],
        ['clean-up account', { 'clean-up': { account: 'x' } }, { 'clean-up': { account: 'x', actions: [] } }],
        ['clean-up actions', { 'clean-up': { actions: ['remove'] } }, { 'clean-up': { actions: ['remove'] } }],
    ])('takes from the local file only its own setting: %s', (_, local, changes) => {
        const nothing = { ...user, ...NOTHING };
        const own = {
            ...user,
            'update-branch': { actions: ENTRY['update-branch'].actions },
            'clean-up': { actions: ENTRY['clean-up'].actions },
        };

        expect(layered(own, {}, local)).toEqual({ ...nothing, ...changes });
        expect(layered(nothing, undefined, local)).toEqual({ ...nothing, ...changes });
    });

    it.each<[string, RepositoryConfig, object]>([
        ['trusted authors', { trustedAuthors: [] }, { trustedAuthors: [] }],
        ['verdicts', { review: { verdicts: [] } }, { review: { ...ENTRY.review, verdicts: [] } }],
        ['actions', { review: { actions: [] } }, { review: { ...ENTRY.review, actions: [] } }],
        [
            'update-branch actions',
            { 'update-branch': { actions: [] } },
            { 'update-branch': { account: 'NoNamer777', actions: [] } },
        ],
        ['clean-up actions', { 'clean-up': { actions: [] } }, { 'clean-up': { account: 'NoNamer777', actions: [] } }],
    ])('allows nothing where the local file holds an empty list: %s', (_, local, changes) => {
        expect(layered(user, ENTRY, local)).toEqual({ ...user, ...changes });
    });

    it('refuses another account in the committed file', () => {
        expect(() => layered(user, { account: 'app[bot]' })).toThrow(
            "names the account app[bot], and the user's config critsource-bot. .agents/skills-config.local.json can settle it",
        );
        expect(() => layered(user, { account: 'app[bot]' }, { trustedAuthors: [] })).toThrow('app[bot]');
    });

    it('takes the same account in another letter case', () => {
        expect(layered(user, { account: 'Critsource-Bot' }).account).toBe('critsource-bot');
    });

    it.each(['critsource-bot', 'app[bot]', 'third'])('lets the local file settle the account, as %s', (account) => {
        expect(layered(user, { account: 'app[bot]' }, { account }).account).toBe(account);
    });
});

describe.each([
    ['update-branch', 'push'],
    ['clean-up', 'remove'],
] as const)('the %s account in layered', (skill, action) => {
    const user = { entry: 'critsource/*', ...ENTRY };
    const without = { ...user, [skill]: { actions: [action] } };
    const committed = (account: string) => ({ ...ENTRY, [skill]: { account, actions: [action] } });

    it('takes none when no file names one, and never the account that posts', () => {
        expect(layered(without, { ...ENTRY, [skill]: { actions: [action] } })[skill]).toStrictEqual({
            actions: [action],
        });
    });

    it('refuses one in the committed file that the user does not name', () => {
        expect(() => layered(user, committed('app[bot]'))).toThrow(
            `names the ${skill} account app[bot], and the user's config NoNamer777. .agents/skills-config.local.json`,
        );
        expect(() => layered(without, committed('app[bot]'))).toThrow("app[bot], and the user's config none.");
        expect(() => layered(user, committed('app[bot]'), { [skill]: { actions: [] } })).toThrow('app[bot]');
    });

    it('takes the same one in another letter case', () => {
        expect(layered(user, committed('nonamer777'))[skill].account).toBe('NoNamer777');
    });

    it('lets the local file settle it', () => {
        const local = { [skill]: { account: 'third' } };

        expect(layered(user, committed('app[bot]'), local)[skill].account).toBe('third');
        expect(layered(without, committed('app[bot]'), local)[skill].account).toBe('third');
    });
});

describe('alone', () => {
    it('returns every setting, and no other field', () => {
        expect(alone({ $schema: 'x', ...ENTRY } as RepositoryConfig)).toEqual(ENTRY);
    });

    it.each([{}, { 'review': {}, 'update-branch': {}, 'clean-up': {} }])(
        'allows nothing that is left out of %j',
        (changes) => {
            expect(alone({ account: 'a', ...changes })).toEqual({ account: 'a', ...NOTHING });
        },
    );

    it('refuses a file without an account', () => {
        expect(() => alone({ trustedAuthors: ['a'] })).toThrow('account is missing, which CI needs');
    });
});

describe('isRemoteOf', () => {
    it.each([
        'https://github.com/o/r',
        'https://github.com/O/R.git',
        'https://github.com/o/r.git/',
        'https://user:token@github.com:443/o/r',
        'https://user@github.com/o/r',
        'http://www.github.com/o/r',
        'git@github.com:o/r.git',
        'github-work:O/R.git',
        'ssh://git@ssh.github.com:443/o/r.git',
    ])('takes %s', (url) => {
        expect(isRemoteOf(url, 'github.com/o/r')).toBe(true);
    });

    it.each([
        'https://github.com/o/r2',
        'https://github.com/oo/r',
        'https://ghe.example.com/o/r',
        'http://ghe.example.com/o/r',
        'https://ghe.example.com:8443/o/r',
        'https://user:token@ghe.example.com/o/r',
        'https://github.com/x/o/r',
        'https://github.com@ghe.example.com/o/r',
        'git@github.com:oo/r.git',
        'git@github.com:fork/r.git',
        'git@github.com:o/r2.git',
        'ssh://git@github.com/o/r2.git',
        'o/r',
    ])('refuses %s', (url) => {
        expect(isRemoteOf(url, 'github.com/o/r')).toBe(false);
    });

    it('takes a repository on another host', () => {
        expect(isRemoteOf('https://ghe.example.com/o/r.git', 'ghe.example.com/o/r')).toBe(true);
        expect(isRemoteOf('https://github.com/o/r.git', 'ghe.example.com/o/r')).toBe(false);
    });
});

describe('settings', () => {
    const entry = (account: string): Entry => ({ account });
    const apply = (repositories: Record<string, Entry>, repo: string) => settings({ repositories }, repo);

    it('returns every setting of the entry, with its key', () => {
        expect(settings(config(), 'critsource/web')).toEqual({ entry: 'critsource/*', ...ENTRY });
    });

    it.each([
        ['only an account', {}],
        ['an empty object per skill', { 'review': {}, 'update-branch': {}, 'clean-up': {} }],
    ])('trusts nobody and allows nothing for an entry with %s', (_, changes) => {
        expect(apply({ 'o/r': { account: 'a', ...changes } }, 'o/r')).toEqual({
            entry: 'o/r',
            account: 'a',
            ...NOTHING,
        });
    });

    it.each([
        ['wildcard first', { 'o/*': ENTRY, 'o/r': entry('own') }],
        ['wildcard last', { 'o/r': entry('own'), 'o/*': ENTRY }],
    ])("takes only the repository's own entry over that of its owner, %s", (_, repositories) => {
        expect(apply(repositories, 'o/r')).toMatchObject({ entry: 'o/r', account: 'own', trustedAuthors: [] });
        expect(apply(repositories, 'o/other')).toMatchObject({ entry: 'o/*' });
    });

    it.each([
        ['O/R', 'o/r'],
        ['o/r', 'O/R'],
        ['github.com/o/r', 'o/r'],
        ['o/r', 'github.com/o/r'],
        ['o/*', 'GitHub.com/o/r'],
        ['www.github.com/o/r', 'o/r'],
        ['ssh.github.com/o/r', 'o/r'],
        ['API.github.com/o/r', 'o/r'],
        ['github.com./o/r', 'o/r'],
        ['o/r', 'WWW.github.com/o/r'],
        ['ghe.example.com/o/*', 'ghe.example.com/o/r'],
    ])('covers with %s the repository %s', (key, repo) => {
        expect(apply({ [key]: entry('a') }, repo).entry).toBe(key);
    });

    it.each([
        ['o/*', 'other/r'],
        ['o/*', 'oo/r'],
        ['o/r', 'o/r2'],
        ['o/a.b', 'o/axb'],
        ['o/*', 'ghe.example.com/o/r'],
        ['ghe.example.com/o/*', 'o/r'],
        ['www.ghe.example.com/o/*', 'ghe.example.com/o/r'],
        ['agithub.com./o/*', 'agithub.com/o/r'],
        ['notgithub.com/o/*', 'o/r'],
        ['github.com.example.com/o/*', 'o/r'],
        ['www.githubxcom/o/*', 'o/r'],
    ])('does not cover with %s the repository %s', (key, repo) => {
        expect(() => apply({ [key]: entry('a') }, repo)).toThrow(`no entry covers ${repo}`);
    });

    it.each([
        ['o/r', 'O/r'],
        ['o/*', 'github.com/o/*'],
        ['github.com/o/r', 'www.github.com/o/r'],
        ['www.github.com/o/r', 'ssh.github.com/o/r'],
    ])('refuses two entries for the same repositories, %s and %s, also when another applies', (one, two) => {
        const repositories = { [one]: entry('a'), [two]: entry('b'), 'x/y': entry('c') };

        expect(() => apply(repositories, 'x/y')).toThrow(`"${one}" and "${two}" name the same repositories`);
    });
});

describe('isRepository', () => {
    it.each(['o/r', 'My-Org_1/A.b_C-2', 'o/a.github.io', 'o/.github', 'o/git', 'GitHub-1.example.com/o/r'])(
        'takes %s',
        (name) => {
            expect(isRepository(name)).toBe(true);
        },
    );

    it.each([
        'o/*',
        'o',
        '',
        'https://github.com/o/r',
        'o/r\n',
        'a.b/r',
        'o/a b',
        'h_1/o/r',
        'a/b/c/d',
        'o/r.git',
        'o/r.GIT',
    ])('refuses %j', (name) => {
        expect(isRepository(name)).toBe(false);
    });
});

describe('the command', () => {
    let home: string;
    /** What GitHub answers for the repository. */
    let answer: object | undefined;
    let env: NodeJS.ProcessEnv;
    const run = (args: string[], script = join(SKILL, 'config.ts'), user = home) => {
        const output = answer === undefined ? undefined : JSON.stringify({ data: { repository: answer } });
        const stub = ghEnv(home, output);
        const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
            // A skill runs from the user's folder, never from its own.
            cwd: home,
            encoding: 'utf8',
            // Node.js reads the home folder from HOME, and from USERPROFILE on Windows.
            // The stub gh comes first on the PATH, and the real git is further on.
            env: {
                ...stub,
                PATH: [stub['PATH'], process.env['PATH']].join(delimiter),
                HOME: user,
                USERPROFILE: user,
                ...env,
            },
        });
        return { status, stdout, stderr };
    };
    const blocked = (reason: string) => ({
        status: 2,
        stdout: '',
        stderr: expect.stringContaining(reason) as string,
    });
    const file = () => join(home, '.agents', 'skills-config.json');
    const branch = { defaultBranchRef: { name: 'main' } };
    const commit = (value: unknown) => {
        answer = { ...branch, object: { text: JSON.stringify(value), isTruncated: false } };
    };
    const git = (folder: string, ...args: string[]) => {
        const identity = ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'commit.gpgsign=false'];
        const options = [...identity, '-c', 'protocol.file.allow=always', '-c', 'core.hooksPath=/dev/null'];
        const { status, stderr } = spawnSync('git', ['-C', folder, ...options, ...args], {
            encoding: 'utf8',
            // Git sets GIT_DIR for a hook that runs the tests, and each command would then act on that repository.
            env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
        });

        expect({ status, stderr: status === 0 ? '' : stderr }).toEqual({ status: 0, stderr: '' });
    };
    /** Makes a repository with one commit, and a remote that names critsource/web. */
    const clone = (name: string, url = 'https://github.com/critsource/web.git') => {
        const folder = join(home, name);
        git(home, 'init', '--quiet', name);
        git(folder, 'remote', 'add', 'origin', url);
        git(folder, 'commit', '--quiet', '--allow-empty', '-m', 'first');
        return folder;
    };
    /** Writes a local file, and returns its path as the script prints it. */
    const local = (folder: string, value: unknown, name = '.agents/skills-config.local.json') => {
        mkdirSync(dirname(join(folder, name)), { recursive: true });
        writeFileSync(join(folder, name), typeof value === 'string' ? value : JSON.stringify(value));
        return join(realpathSync.native(folder), '.agents', 'skills-config.local.json');
    };
    const printed = ({ status, stdout, stderr }: ReturnType<typeof run>) => {
        expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
        return JSON.parse(stdout) as Record<string, unknown>;
    };
    const COMMITTED = '.agents/skills-config.json on the default branch of critsource/web';
    const WEB = ['--repo', 'critsource/web'];

    beforeEach(() => {
        home = mkdtempSync(join(tmpdir(), 'unattended-config-'));
        answer = { ...branch, object: null, root: { entries: [{ name: '.agents', type: 'tree' }] } };
        // The tests can run in CI themselves.
        env = { CI: '' };
        installGh(home);
        mkdirSync(join(home, '.agents'));
        writeFileSync(file(), JSON.stringify(config()));
    });

    afterEach(() => {
        rmSync(home, { recursive: true });
    });

    it('prints the settings that apply', () => {
        const { status, stdout } = run(['--repo', 'critsource/web']);

        expect(status).toBe(0);
        expect(JSON.parse(stdout)).toEqual({ entry: 'critsource/*', ...ENTRY, files: [file()] });
    });

    it('runs through a symlink to its folder', () => {
        symlinkSync(SKILL, join(home, 'skill'), 'junction');

        const { status, stdout } = run(['--repo', 'critsource/web'], join(home, 'skill', 'config.ts'));

        // A script that takes itself for an import prints nothing, and exits 0 too.
        expect(status).toBe(0);
        expect(JSON.parse(stdout)).toMatchObject({ entry: 'critsource/*' });
    });

    it('takes a file that starts with a byte order mark', () => {
        writeFileSync(file(), `\uFEFF${JSON.stringify(config())}`);

        expect(run(['--repo', 'critsource/web']).status).toBe(0);
    });

    it('is blocked in a repository that no entry covers', () => {
        expect(run(['--repo', 'o/r'])).toEqual(blocked(`${file()}: no entry covers o/r`));
    });

    it('is blocked without a config', () => {
        rmSync(file());

        expect(run(['--repo', 'critsource/web'])).toEqual(blocked(`${file()}: the file does not exist`));
    });

    it('is blocked by a config it cannot read, and does not call that a missing one', () => {
        rmSync(file());
        mkdirSync(file());

        expect(run(['--repo', 'critsource/web'])).toEqual(blocked('EISDIR'));
    });

    it.each([
        ['that is empty', '', 'JSON'],
        ['that is no JSON', '{', 'JSON'],
        ['with an invalid entry for another repository', JSON.stringify(config({ x: 1 }, 'o/r')), 'unknown field'],
    ])('is blocked by a config %s', (_, text, reason) => {
        writeFileSync(file(), text);

        expect(run(['--repo', 'critsource/web'])).toEqual(blocked(reason));
    });

    it.each([
        ['an entry', '{"repositories":{"o/r":{"account":"a","x":1},"o/r":{"account":"a"}}}', 'o/r'],
        [
            'an entry, spelled with an escape',
            '{"repositories":{"o/r":{"account":"a"},"o\\u002fr":{"account":"b"}}}',
            'o/r',
        ],
        ['a setting', '{"repositories":{"o/r":{"account":"a","account" : "b"}}}', 'account'],
        ['a field, with a brace in a text before it', '{"$schema":"}","repositories":{},"$schema":""}', '$schema'],
        ['the entries', '{"repositories":{},"repositories":{"o/r":{"account":"a"}}}', 'repositories'],
    ])('is blocked by a config that repeats %s', (_, text, key) => {
        writeFileSync(file(), text);

        expect(run(['--repo', 'o/r'])).toEqual(blocked(`"${key}" is repeated in the same object`));
    });

    it('names the line of each repeated key', () => {
        writeFileSync(
            file(),
            ['{"repositories":{', '"o/r":{"account":"a",', '"account":"b"},', '"o/r":{"account":"a"}}}'].join('\r\n'),
        );

        expect(run(['--repo', 'o/r'])).toEqual(
            blocked(
                'the config, line 3: "account" is repeated in the same object\nthe config, line 4: "o/r" is repeated',
            ),
        );
    });

    it('takes a config whose texts hold braces, quotes, colons, and the name of a key', () => {
        writeFileSync(
            file(),
            '{"$schema":"{\\"a\\":1,\\"a\\":{","repositories":{"o/r":{"account":"account"},"o/*":{"account":"a"}}}',
        );

        expect(run(['--repo', 'o/r']).status).toBe(0);
    });

    it.each(['', 'relative'])('is blocked with %j as home folder, and reads no config from the current one', (user) => {
        mkdirSync(join(home, user, '.agents'), { recursive: true });
        writeFileSync(join(home, user, '.agents', 'skills-config.json'), JSON.stringify(config()));

        expect(run(['--repo', 'critsource/web'], undefined, user)).toMatchObject({ status: 2, stdout: '' });
    });

    it('blames a repository that is none on the argument, also when the config is invalid', () => {
        writeFileSync(file(), '{');

        expect(run(['--repo', 'o/r.git'])).toEqual({
            status: 2,
            stdout: '',
            stderr: '"o/r.git" is not a repository, as [<host>/]<owner>/<repo> without .git\n',
        });
    });

    it.each([
        ['no repository', [], 'Usage:'],
        ['an unknown option', ['--repo', 'critsource/web', '--force'], '--force'],
        ['an argument it does not take', ['--repo', 'critsource/web', 'x'], "'x'"],
    ])('is blocked by %s', (_, args, reason) => {
        expect(run(args)).toEqual(blocked(reason));
    });

    it.each([
        ['o/r', 'github.com'],
        ['WWW.github.com/o/r', 'github.com'],
        ['ghe.example.com/O/r', 'ghe.example.com'],
    ])('reads the committed file of %s from %s', (repo, host) => {
        writeFileSync(file(), JSON.stringify(config({}, repo)));

        expect(run(['--repo', repo]).status).toBe(0);
        expect(ghLog(home)).toContain(`api graphql --hostname ${host} -f owner=o -f name=r -f query=`);
        expect(ghLog(home)).toContain('followRenames: false');
        expect(ghLog(home)).toContain('"HEAD:.agents/skills-config.json"');
    });

    it('tightens the settings with the committed file', () => {
        commit({ trustedAuthors: ['NoNamer777'], review: { verdicts: ['comment'] } });

        expect(printed(run(WEB))).toEqual({
            entry: 'critsource/*',
            account: 'critsource-bot',
            trustedAuthors: ['NoNamer777'],
            review: { verdicts: ['comment'], actions: [] },
            ...ACCOUNTS,
            files: [file(), COMMITTED],
        });
    });

    it('stays blocked without an entry of the user, whatever the committed file allows', () => {
        commit(ENTRY);

        expect(run(['--repo', 'o/r'])).toEqual(blocked('no entry covers o/r'));
    });

    it.each<[string, object | undefined, string]>([
        ['GitHub does not answer', undefined, 'gh failed: exit code 1'],
        ['shows no default branch', { defaultBranchRef: null, object: null }, 'shows no default branch'],
        ['returns a part of', { ...branch, object: { text: '{}', isTruncated: true } }, 'not a text file'],
        ['calls binary', { ...branch, object: { text: null, isTruncated: false } }, 'not a text file'],
        ['calls a folder', { ...branch, object: {} }, 'not a text file'],
        ['returns as invalid', { ...branch, object: { text: '{"x":1}', isTruncated: false } }, 'unknown field'],
        ['returns as no JSON', { ...branch, object: { text: '{', isTruncated: false } }, 'JSON'],
        [
            'returns with a repeated key',
            { ...branch, object: { text: '{"review":{},"review":{}}', isTruncated: false } },
            'repeated',
        ],
    ])('is blocked by a committed file that GitHub %s', (_, value, reason) => {
        answer = value;

        const result = run(WEB);
        expect(result).toEqual(blocked(reason));
        expect(result).toEqual(blocked(`${COMMITTED}: `));
    });

    it.each(['blob', 'commit'])('is blocked when GitHub shows .agents as a %s, and no file behind it', (type) => {
        const entries = [
            { name: 'docs', type: 'tree' },
            { name: '.agents', type },
        ];
        answer = { ...branch, object: null, root: { entries } };

        expect(run(WEB)).toEqual(blocked(`${COMMITTED}: .agents is a symlink or a submodule`));
        expect(ghLog(home)).toContain('root: object(expression: "HEAD:")');
    });

    it('goes on when only another name at the root is a file', () => {
        answer = { ...branch, object: null, root: { entries: [{ name: 'README.md', type: 'blob' }] } };

        expect(printed(run(WEB))['files']).toEqual([file()]);
    });

    it('names what gh reports', () => {
        answer = undefined;
        env['STUB_ERROR'] = 'gh: Could not resolve to a Repository';

        expect(run(WEB)).toEqual(blocked(`${COMMITTED}: gh failed: gh: Could not resolve to a Repository`));
    });

    it.each(['CLICOLOR_FORCE', 'GH_FORCE_TTY'])('reads what gh prints when %s is set', (name) => {
        env[name] = '1';

        expect(printed(run(WEB))['files']).toEqual([file()]);
    });

    it('is blocked without gh', () => {
        env['PATH'] = join(home, 'nowhere');

        expect(run(WEB)).toEqual(blocked(`${COMMITTED}: spawnSync gh ENOENT`));
    });

    describe('with a checkout', () => {
        const LOOSER = { review: { verdicts: ['approve'] } };

        it('applies the local file of the main checkout last, from a worktree, a folder in it, and the checkout', () => {
            const main = clone('main');
            const path = local(main, LOOSER);
            git(main, 'worktree', 'add', '--quiet', '../tree');
            local(join(home, 'tree'), { review: { verdicts: ['request-changes'] } });
            commit({});

            for (const folder of ['main', 'tree', join('tree', '.agents'), join(home, 'tree')]) {
                expect(printed(run([...WEB, '--checkout', folder]))).toEqual({
                    entry: 'critsource/*',
                    account: 'critsource-bot',
                    trustedAuthors: [],
                    review: { verdicts: ['approve'], actions: [] },
                    ...ACCOUNTS,
                    files: [file(), COMMITTED, path],
                });
            }
        });

        it('reads no local file without the option', () => {
            local(clone('main'), LOOSER);

            expect(printed(run(WEB))['files']).toEqual([file()]);
        });

        it('goes on without a local file', () => {
            clone('main');

            expect(printed(run([...WEB, '--checkout', 'main']))).toEqual({
                entry: 'critsource/*',
                ...ENTRY,
                files: [file()],
            });
        });

        it('goes on without a main checkout', () => {
            clone('main');
            git(home, 'clone', '--quiet', '--bare', 'main', 'bare');
            git(join(home, 'bare'), 'remote', 'set-url', 'origin', 'git@github.com:critsource/web.git');
            git(join(home, 'bare'), 'worktree', 'add', '--quiet', '../tree');
            local(join(home, 'tree'), LOOSER);
            local(join(home, 'bare'), LOOSER);

            expect(printed(run([...WEB, '--checkout', 'tree']))['files']).toEqual([file()]);

            // Git 2.47 then no longer lists the repository as bare.
            git(join(home, 'tree'), 'sparse-checkout', 'set', 'docs');
            // With this setting, Git reads no bare repository that it only comes across.
            writeFileSync(join(home, '.gitconfig'), '[safe]\n\tbareRepository = explicit\n');

            expect(printed(run([...WEB, '--checkout', 'tree']))['files']).toEqual([file()]);
        });

        it.each(['git', '.git'])('reads the local file of a checkout whose Git folder is elsewhere, as %s', (name) => {
            const main = join(home, 'main');
            mkdirSync(join(home, 'store'));
            git(home, 'init', '--quiet', '--separate-git-dir', join(home, 'store', name), 'main');
            git(main, 'remote', 'add', 'origin', 'https://github.com/critsource/web.git');
            const path = local(main, LOOSER);
            local(join(home, 'store'), { review: { verdicts: ['request-changes'] } });

            for (const folder of ['main', join('main', '.agents')]) {
                expect(printed(run([...WEB, '--checkout', folder]))['files']).toEqual([file(), path]);
            }
        });

        it('reads the local file of a submodule', () => {
            clone('sub');
            const parent = clone('parent', 'https://github.com/critsource/parent.git');
            git(parent, 'submodule', '--quiet', 'add', join(home, 'sub'), 'sub');
            git(join(parent, 'sub'), 'remote', 'set-url', 'origin', 'https://github.com/critsource/web.git');
            git(join(parent, 'sub'), 'worktree', 'add', '--quiet', join(home, 'tree'));
            const path = local(join(parent, 'sub'), LOOSER);

            for (const folder of [join('parent', 'sub'), 'tree']) {
                expect(printed(run([...WEB, '--checkout', folder]))['files']).toEqual([file(), path]);
            }
        });

        it.each(['.agents/skills-config.local.json', '.AGENTS/Skills-Config.local.json'])(
            'is blocked by a local file that Git tracks as %s',
            (name) => {
                const main = clone('main');
                local(main, LOOSER, name);
                git(main, 'add', '.');
                // A file system that heeds the case holds another file under the name that the script reads.
                const path = local(main, LOOSER);

                expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${path}: Git tracks this file`));
            },
        );

        it('is blocked by a local file in a submodule at .agents, also once its branch is no longer checked out', () => {
            const main = clone('main');
            const sub = clone('sub');
            writeFileSync(join(sub, 'skills-config.local.json'), JSON.stringify(LOOSER));
            git(sub, 'add', '.');
            git(sub, 'commit', '--quiet', '-m', 'second');
            git(main, 'switch', '--quiet', '-c', 'other');
            git(main, 'submodule', '--quiet', 'add', sub, '.agents');
            git(main, 'commit', '--quiet', '-m', 'second');

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked('Git tracks this file'));

            // With this setting, Git would remove the folder of the submodule.
            git(main, '-c', 'submodule.recurse=false', 'switch', '--quiet', '-');

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked('Git tracks this file'));
        });

        it('is blocked by a local file that Git tracks under a Windows short name', ({ skip }) => {
            const main = clone('main');
            const path = local(main, LOOSER);
            const name = 'AGENTS~1/skills-config.local.json';
            // Only Windows makes short names, and not on every volume.
            skip(!existsSync(join(main, name)));
            git(main, 'update-index', '--add', '--cacheinfo', `100644,${'1'.repeat(40)},${name}`);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${path}: Git tracks this file`));
        });

        it('is blocked by a local file when Git tracks .agents as a symlink', () => {
            const main = clone('main');
            const path = local(main, LOOSER);
            // Only in the index, since Windows makes no symlink without extra rights.
            git(main, 'update-index', '--add', '--cacheinfo', `120000,${'1'.repeat(40)},.agents`);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${path}: Git tracks this file`));
        });

        it('goes on without a tracked local file that is gone', () => {
            const main = clone('main');
            const path = local(main, LOOSER);
            git(main, 'add', '.');
            rmSync(path);

            expect(printed(run([...WEB, '--checkout', 'main']))['files']).toEqual([file()]);
        });

        it('applies an untracked local file beside tracked files', () => {
            const main = clone('main');
            local(main, '{}', '.agents/skills-config.json');
            local(main, '{}', '.agents/skills-config.local.json.example');
            local(main, '{}', '.agents/skills-config.local.json~');
            local(main, '{}', 'gone~');
            git(main, 'add', '.');
            rmSync(join(main, 'gone~'));
            const path = local(main, LOOSER);

            expect(printed(run([...WEB, '--checkout', 'main']))['files']).toEqual([file(), path]);
        });

        it('lets the local file settle another account in the committed file', () => {
            local(clone('main'), { account: 'app[bot]' });
            commit({ account: 'app[bot]' });

            expect(run(WEB)).toEqual(blocked('names the account app[bot]'));
            expect(printed(run([...WEB, '--checkout', 'main']))['account']).toBe('app[bot]');
        });

        it('lets the local file settle another update-branch account in the committed file', () => {
            local(clone('main'), { 'update-branch': { account: 'app[bot]' } });
            commit({ 'update-branch': { account: 'app[bot]' } });

            expect(run(WEB)).toEqual(blocked('names the update-branch account app[bot]'));
            expect(printed(run([...WEB, '--checkout', 'main']))['update-branch']).toEqual({
                account: 'app[bot]',
                actions: [],
            });
        });

        it.each([
            ['invalid', '{"x":1}', 'unknown field'],
            ['no JSON', '', 'JSON'],
        ])('is blocked by a local file that is %s', (_, text, reason) => {
            const path = local(clone('main'), text);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(reason));
            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(path));
        });

        it('is blocked by a local file that is a symlink to a missing target', () => {
            const path = local(clone('main'), LOOSER);
            rmSync(path);
            symlinkSync(join(home, 'gone'), path);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${path} is a symlink to a missing target`));
        });

        it('is blocked by a folder of the local file that is a symlink to a missing target', () => {
            const folder = join(realpathSync.native(clone('main')), '.agents');
            symlinkSync(join(home, 'gone'), folder, 'junction');

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${folder} is a symlink to a missing target`));
        });

        it('is blocked by a local file in a folder that is a symlink to a tracked one', () => {
            const main = clone('main');
            local(main, LOOSER, 'tools/skills-config.local.json');
            git(main, 'add', '.');
            symlinkSync(join(main, 'tools'), join(main, '.agents'), 'junction');

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked('this file or .agents is a symlink'));
        });

        it('is blocked by a local file that is a symlink to a tracked one', () => {
            const main = clone('main');
            const path = local(main, LOOSER);
            rmSync(path);
            local(main, LOOSER, 'tools/config.json');
            git(main, 'add', '.');
            symlinkSync(join(main, 'tools', 'config.json'), path);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(blocked(`${path}: this file or .agents is a symlink`));
        });

        it('goes on without a local file when its folder is a symlink to another one', () => {
            mkdirSync(join(home, 'shared'));
            symlinkSync(join(home, 'shared'), join(clone('main'), '.agents'), 'junction');

            expect(printed(run([...WEB, '--checkout', 'main']))['files']).toEqual([file()]);
        });

        it('is blocked by a checkout of another repository', () => {
            local(clone('main', 'https://github.com/critsource/other.git'), LOOSER);

            expect(run([...WEB, '--checkout', 'main'])).toEqual(
                blocked(`${join(home, 'main')}: no remote of this checkout names critsource/web`),
            );
        });

        it('takes a fork whose other remote names the repository', () => {
            const path = local(clone('main', 'git@github.com:fork/web.git'), LOOSER);
            git(join(home, 'main'), 'remote', 'add', 'upstream', 'git@github.com:critsource/web.git');

            expect(printed(run([...WEB, '--checkout', 'main']))['files']).toEqual([file(), path]);
        });

        it.each([
            ['that is no repository', '.agents', 'git failed: fatal: not a git repository'],
            ['that does not exist', 'nowhere', 'git failed: fatal: cannot change to'],
            ['without a name', '', 'Usage:'],
        ])('is blocked by a folder %s', (_, folder, reason) => {
            expect(run([...WEB, '--checkout', folder])).toEqual(blocked(reason));
        });

        it('heeds no repository that a Git hook names', () => {
            const path = local(clone('main'), LOOSER);
            env['GIT_DIR'] = join(clone('other', 'https://github.com/o/r.git'), '.git');

            expect(printed(run([...WEB, '--checkout', 'main']))['files']).toEqual([file(), path]);
        });

        it.runIf(process.platform === 'win32')('runs no git.exe from the current folder', () => {
            clone('main');
            symlinkSync(process.execPath, join(home, 'git.exe'));
            // Where this is set, Windows never looks in the current folder. Vitest gives the name in upper case.
            env['NODEFAULTCURRENTDIRECTORYINEXEPATH'] = undefined;

            expect(run([...WEB, '--checkout', 'main']).status).toBe(0);
        });
    });

    describe('in CI', () => {
        beforeEach(() => {
            env['CI'] = 'true';
            rmSync(file());
        });

        it('applies only the committed file, as it is', () => {
            local(clone('main'), { review: { verdicts: [] } });
            commit({ $schema: 'x', ...ENTRY });

            expect(printed(run([...WEB, '--checkout', 'main']))).toEqual({ ...ENTRY, files: [COMMITTED] });
        });

        it.each<[string, () => void, string]>([
            ['a committed file', () => undefined, `${COMMITTED}: the file does not exist`],
            [
                'an account',
                () => {
                    commit({ trustedAuthors: [] });
                },
                `${COMMITTED}: account is missing`,
            ],
        ])('is blocked without %s', (_, prepare, reason) => {
            prepare();

            expect(run(WEB)).toEqual(blocked(reason));
        });

        it.each([
            ['an unknown field', { ...ENTRY, x: 1 }, 'unknown field'],
            ['an account that is no login', { ...ENTRY, account: '*' }, '["account"]'],
        ])('is blocked by a committed file with %s', (_, value, reason) => {
            commit(value);

            expect(run(WEB)).toEqual(blocked(reason));
        });

        it.each([
            ['exists', JSON.stringify(config())],
            ['is invalid', '{'],
            ['is empty', ''],
        ])('is blocked when a user config %s', (_, text) => {
            commit(ENTRY);
            writeFileSync(file(), text);

            expect(run(WEB)).toEqual(blocked(`${file()} exists, and CI is true`));
        });

        it('is blocked when a user config is a symlink to a missing target', () => {
            commit(ENTRY);
            symlinkSync(join(home, 'gone'), file());

            expect(run(WEB)).toEqual(blocked(`${file()} is a symlink to a missing target`));
        });

        it.each(['false', '1', ''])('needs the user config when CI is %j', (value) => {
            commit(ENTRY);
            env['CI'] = value;

            expect(run(WEB)).toEqual(blocked(`${file()}: the file does not exist`));
        });
    });
});
