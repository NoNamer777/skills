import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problems, settings, type Entry, type Schema } from '../skills/unattended/config.ts';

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

    it.each(['o/r', 'o/*', 'my-org_x/a.b_c-d', 'github.example.com/o/r', 'github.example.com/o/*'])(
        'takes the key %s',
        (key) => {
            expect(problems(config({}, key))).toEqual([]);
        },
    );

    it.each(['*', '*/*', '*/r', 'o', 'o/', '/r', 'o/r*', 'o/**', 'https://github.com/o/r', 'a/b/c/d', 'o/r\n', 'o /r'])(
        'refuses the key %j',
        (key) => {
            expect(problems(config({}, key))).toEqual([
                expect.stringContaining(`key: ${JSON.stringify(key)} does not match`) as string,
            ]);
        },
    );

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
        ['a wildcard as account', config({ account: '*' }), `${AT}["account"]: "*" does not match`],
        ['an unknown setting', config({ trusted: [] }), `${AT}["trusted"]: unknown field`],
        ['an inherited name', config({ constructor: 'x' }), `${AT}["constructor"]: unknown field`],
        ['trusted authors that are no list', config({ trustedAuthors: 'a' }), `${AT}["trustedAuthors"]: not an array`],
        ['a wildcard as author', config({ trustedAuthors: ['a', '*'] }), `${AT}["trustedAuthors"][1]: "*" does not`],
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
            'an unknown action',
            config({ review: { actions: ['merge'] } }),
            `${AT}["review"]["actions"][0]: "merge" is not one of resolve-thread, rerun-checks, create-issue`,
        ],
    ])('refuses %s', (_, value, problem) => {
        expect(problems(value)).toEqual([expect.stringContaining(problem) as string]);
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
    ])('does not cover with %s the repository %s', (key, repo) => {
        expect(() => apply({ [key]: entry('a') }, repo)).toThrow(`no entry covers ${repo}`);
    });

    it.each([
        ['o/r', 'O/r'],
        ['o/*', 'github.com/o/*'],
    ])('refuses two entries for the same repositories, %s and %s, also when another applies', (one, two) => {
        const repositories = { [one]: entry('a'), [two]: entry('b'), 'x/y': entry('c') };

        expect(() => apply(repositories, 'x/y')).toThrow(`"${one}" and "${two}" name the same repositories`);
    });

    it.each(['o/*', 'o', '', 'https://github.com/o/r', 'o/r\n'])('refuses the repository %j', (repo) => {
        expect(() => apply({ 'o/*': entry('a') }, repo)).toThrow('is not a repository');
    });
});

describe('the command', () => {
    let home: string;
    const run = (args: string[], script = join(SKILL, 'config.ts')) => {
        const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
            encoding: 'utf8',
            // Node.js reads the home folder from HOME, and from USERPROFILE on Windows.
            env: { ...process.env, HOME: home, USERPROFILE: home },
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
        ['no repository', [], 'Usage:'],
        ['an unknown option', ['--repo', 'critsource/web', '--force'], '--force'],
        ['an argument it does not take', ['--repo', 'critsource/web', 'x'], "'x'"],
    ])('is blocked by %s', (_, args, reason) => {
        expect(run(args)).toEqual(blocked(reason));
    });
});
