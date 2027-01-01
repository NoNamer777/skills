import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isRepository, problems, settings, type Entry, type Schema } from '../skills/unattended/config.ts';

const SKILL = join(import.meta.dirname, '../skills/unattended');

const ENTRY = {
    account: 'critsource-bot',
    trustedAuthors: ['NoNamer777', 'renovate[bot]'],
    review: {
        verdicts: ['approve', 'comment', 'request-changes'],
        actions: ['resolve-thread', 'rerun-checks', 'create-issue'],
    },
};

/** A config with one entry, which holds the given changes. */
const config = (changes: object = {}, key = 'critsource/*') => ({ repositories: { [key]: { ...ENTRY, ...changes } } });

const AT = 'the config["repositories"]["critsource/*"]';

describe('problems', () => {
    it('takes a config with every field', () => {
        expect(problems({ $schema: 'x', ...config() })).toEqual([]);
    });

    it('takes the example of the skill', () => {
        const [, example = ''] = /```json\n(.*?)```/s.exec(readFileSync(join(SKILL, 'SKILL.md'), 'utf8')) ?? [];

        expect(problems(JSON.parse(example))).toEqual([]);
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
            `${AT}["review"]["actions"][0]: "merge" is not one of resolve-thread, rerun-checks, create-issue`,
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

describe('settings', () => {
    const entry = (account: string): Entry => ({ account });
    const apply = (repositories: Record<string, Entry>, repo: string) => settings({ repositories }, repo);

    it('returns every setting of the entry, with its key', () => {
        expect(settings(config(), 'critsource/web')).toEqual({ entry: 'critsource/*', ...ENTRY });
    });

    it.each([
        ['only an account', {}],
        ['an empty review', { review: {} }],
    ])('trusts nobody and allows nothing for an entry with %s', (_, changes) => {
        expect(apply({ 'o/r': { account: 'a', ...changes } }, 'o/r')).toEqual({
            entry: 'o/r',
            account: 'a',
            trustedAuthors: [],
            review: { verdicts: [], actions: [] },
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
    const run = (args: string[], script = join(SKILL, 'config.ts'), user = home) => {
        const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
            // A skill runs from the user's folder, never from its own.
            cwd: home,
            encoding: 'utf8',
            // Node.js reads the home folder from HOME, and from USERPROFILE on Windows.
            env: { ...process.env, HOME: user, USERPROFILE: user },
        });
        return { status, stdout, stderr };
    };
    const blocked = (reason: string) => ({
        status: 2,
        stdout: '',
        stderr: expect.stringContaining(reason) as string,
    });
    const file = () => join(home, '.agents', 'skills-config.json');

    beforeEach(() => {
        home = mkdtempSync(join(tmpdir(), 'unattended-config-'));
        mkdirSync(join(home, '.agents'));
        writeFileSync(file(), JSON.stringify(config()));
    });

    afterEach(() => {
        rmSync(home, { recursive: true });
    });

    it('prints the settings that apply', () => {
        const { status, stdout } = run(['--repo', 'critsource/web']);

        expect(status).toBe(0);
        expect(JSON.parse(stdout)).toEqual({ entry: 'critsource/*', ...ENTRY });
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
});
