import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { decode, newest, problems, write, type Review } from '../skills/review/review-state.ts';
import { ghEnv, ghLog, installGh } from './gh-stub.ts';

const HEAD = 'a'.repeat(40);
const AUTHOR = { __typename: 'User', login: 'Reviewer' };

const SCRIPT = join(import.meta.dirname, '../skills/review/review-state.ts');

const STATE = {
    rounds: [{ head: HEAD, base: 'b'.repeat(40) }],
    points: [{ at: 'src/a.ts:3', level: 'Blocking', claim: 'Ends a comment --> early, café 👍', outcome: 'open' }],
    leftOut: [{ level: 'Nit', claim: 'The name is long', reason: 'a Blocking finding', answer: 'declined' }],
    dropped: [{ at: 'src/b.ts:1', claim: 'Leaks a handle', outcome: 'refuted' }],
    gaps: ['The Jira page'],
    declinedLessons: ['Name the unit'],
};

/** A body whose block holds the given text, whether or not it is a valid state. */
const block = (text: string, version = 1) =>
    `Summary\n\n<!-- review-state:${String(version)} ${deflateRawSync(text).toString('base64')} -->`;

/** The edits of a review, by the accounts that made them. */
const edits = (...editors: ({ __typename: string; login: string } | null)[]): Partial<Review> => ({
    userContentEdits: { nodes: editors.map((editor) => ({ editor })) },
});

const review = (changes: Partial<Review> = {}): Review => ({
    url: 'https://github.com/o/r/pull/1#pullrequestreview-1',
    body: write('Summary', STATE),
    submittedAt: '2026-01-02T00:00:00Z',
    author: AUTHOR,
    userContentEdits: { nodes: [] },
    commit: { oid: HEAD },
    ...changes,
});

describe('problems', () => {
    it('takes a state with every field', () => {
        expect(problems(STATE)).toEqual([]);
    });

    it('takes a SHA-256 commit, and entries without their optional fields', () => {
        const text = 'x';
        const state = {
            ...STATE,
            rounds: [{ head: 'a'.repeat(64) }],
            points: [{ level: text, claim: text, outcome: text }],
            leftOut: [{ level: text, claim: text, reason: text }],
            dropped: [{ claim: text, outcome: text }],
        };

        expect(problems(state)).toEqual([]);
    });

    it.each([
        ['rounds', 'head'],
        ['points', 'level'],
        ['points', 'claim'],
        ['points', 'outcome'],
        ['leftOut', 'level'],
        ['leftOut', 'claim'],
        ['leftOut', 'reason'],
        ['dropped', 'claim'],
        ['dropped', 'outcome'],
    ] as const)('refuses an entry of %s without its %s', (name, field) => {
        const entry = Object.fromEntries(Object.entries(STATE[name][0] ?? {}).filter(([key]) => key !== field));

        expect(problems({ ...STATE, [name]: [entry] })).toEqual([`${name}[0].${field}: missing`]);
    });

    it.each([
        ['a state that is no object', [], 'the state is not an object'],
        ['a state that is null', null, 'the state is not an object'],
        ['an unknown field', { ...STATE, worktree: 'x' }, 'worktree: unknown field'],
        ['a field with an inherited name', { ...STATE, constructor: 'x' }, 'constructor: unknown field'],
        ['a missing list', { ...STATE, points: undefined }, 'points: not a list'],
        ['no round', { ...STATE, rounds: [] }, 'rounds: holds no round'],
        ['an entry that is no object', { ...STATE, dropped: ['x'] }, 'dropped[0]: not an object'],
        [
            'an unknown field of an entry',
            { ...STATE, rounds: [{ head: HEAD, path: 'x' }] },
            'rounds[0].path: unknown field',
        ],
        ['an entry that is a list', { ...STATE, dropped: [[]] }, 'dropped[0]: not an object'],
        [
            'an answer in the words of the user',
            { ...STATE, leftOut: [{ level: 'Nit', claim: 'x', reason: 'x', answer: 'No, too long' }] },
            'leftOut[0].answer: not accepted or declined',
        ],
        ['a short head', { ...STATE, rounds: [{ head: 'abc1234' }] }, 'rounds[0].head: not a full commit SHA'],
        ['a long head', { ...STATE, rounds: [{ head: `${HEAD}a` }] }, 'rounds[0].head: not a full commit SHA'],
        ['a head after text', { ...STATE, rounds: [{ head: `x${HEAD}` }] }, 'rounds[0].head: not a full commit SHA'],
        [
            'a base that is no text',
            { ...STATE, rounds: [{ head: HEAD, base: 1 }] },
            'rounds[0].base: not a full commit SHA',
        ],
        ['a head in a list', { ...STATE, rounds: [{ head: [HEAD] }] }, 'rounds[0].head: not a full commit SHA'],
        ['an empty text', { ...STATE, gaps: [' '] }, 'gaps[0]: not a text'],
        ['a text that is no string', { ...STATE, gaps: [1] }, 'gaps[0]: not a text'],
        [
            'a local path in an entry',
            { ...STATE, dropped: [{ claim: '/home/me/x', outcome: 'x' }] },
            'dropped[0].claim: names a local path',
        ],
    ])('refuses %s', (_, state, problem) => {
        expect(problems(state)).toEqual([problem]);
    });

    it.each([
        'C:\\Users\\me',
        'in D:/work',
        '/Users/me/x',
        '(/home/me)',
        '/mnt/d/x',
        '/var/folders/x',
        '\\\\nas\\share',
        '/c/Users/me',
    ])('refuses the local path %s', (text) => {
        expect(problems({ ...STATE, gaps: [text] })).toEqual(['gaps[0]: names a local path']);
    });

    it.each([
        'https://example.com/home/page',
        'src/home/page.ts:4',
        '`/tmp` and `~/.agents/`',
        'the /home route',
        'a\\b',
        './home/page',
        'a-/home/page',
    ])('takes %s', (text) => {
        expect(problems({ ...STATE, gaps: [text] })).toEqual([]);
    });
});

describe('write and decode', () => {
    it('gives back the state it wrote, behind the summary', () => {
        const body = write('Summary\n', STATE);

        expect(body).toMatch(/^Summary\n\n<!-- review-state:1 [A-Za-z0-9+/=]+ -->\n$/);
        expect(decode(body)).toEqual(STATE);
        expect(decode(body.replaceAll('\n', '\r\n'))).toEqual(STATE);
    });

    it('replaces the block of an earlier write', () => {
        expect(write(write('Summary', { ...STATE, gaps: [] }), STATE)).toBe(write('Summary', STATE));
    });

    it('refuses a state that may not be posted', () => {
        expect(() => write('Summary', { ...STATE, worktree: 'x' })).toThrow('worktree: unknown field');
    });

    it('takes a body of 65,536 characters and refuses a longer one', () => {
        const rest = 65_536 - write('x', STATE).length;

        expect(write('x'.repeat(rest + 1), STATE)).toHaveLength(65_536);
        expect(() => write('x'.repeat(rest + 2), STATE)).toThrow('65537 characters');
    });

    it('finds no state in a body without one, or with one that the text quotes', () => {
        expect(decode('Summary')).toBeUndefined();
        expect(decode(`See \`${write('', STATE).trim()}\` here`)).toBeUndefined();
        expect(decode(`See ${write('', STATE).trim()}\nMore text`)).toBeUndefined();
    });

    it.each([
        ['a state that text follows', `${write('Summary', STATE)}\nMore text`, 'text follows the state'],
        ['an unknown version', block(JSON.stringify(STATE), 2), 'version 2'],
        ['data that is not compressed', 'x\n\n<!-- review-state:1 AAAA -->', ''],
        ['text that is not JSON', block('{'), 'JSON'],
        ['a state that is not valid', block('{}'), 'rounds: not a list'],
        ['a state that unpacks to more than 1 MB', block(' '.repeat(1024 * 1024 + 1)), 'larger than'],
    ])('refuses %s', (_, body, message) => {
        expect(() => decode(body)).toThrow(message);
    });
});

describe('newest', () => {
    const older = review({ url: 'older', submittedAt: '2026-01-01T00:00:00Z' });

    it('takes the latest state, wherever it is in the list', () => {
        const found = {
            review: { url: 'new', commit: HEAD, submittedAt: '2026-01-02T00:00:00Z' },
            state: STATE,
            skipped: [],
        };

        expect(newest([older, review({ url: 'new' })], 'reviewer')).toEqual(found);
        expect(newest([review({ url: 'new' }), older], 'reviewer')).toEqual(found);
    });

    it('passes over a later review without a state', () => {
        expect(newest([older, review({ body: 'By hand' })], 'Reviewer')).toMatchObject({
            review: { url: 'older' },
            skipped: [],
        });
    });

    it.each([
        ['another account edited', edits({ __typename: 'User', login: 'other' }), 'other edited the review'],
        ['a deleted account edited', edits(null), 'an unknown account edited the review'],
        ['an app with the name of the author edited', edits({ ...AUTHOR, __typename: 'Bot' }), 'Reviewer edited'],
        [
            'another account edited between two edits of the author',
            edits(AUTHOR, { __typename: 'User', login: 'other' }, AUTHOR),
            'other edited the review',
        ],
        [
            'another account broke',
            { ...edits({ __typename: 'User', login: 'other' }), body: block('{"SECRET":1}') },
            'other edited the review',
        ],
        [
            'another account edited, with text after the state',
            { ...edits({ __typename: 'User', login: 'other' }), body: `${write('', STATE)}\nMore text` },
            'other edited the review',
        ],
        [
            'another account edited, with the state behind text on its line',
            { ...edits({ __typename: 'User', login: 'other' }), body: `Summary ${write('', STATE)}` },
            'other edited the review',
        ],
        ['has text after its state', { body: `${write('', STATE)}\nMore text` }, 'text follows the state'],
        ['holds a broken state', { body: block('{}') }, 'rounds: not a list'],
    ])('skips a review that %s, and says so', (_, changes, reason) => {
        const found = newest([older, review({ url: 'new', ...changes })], 'Reviewer');

        expect(found.review?.url).toBe('older');
        expect(found.skipped).toEqual([{ url: 'new', reason: expect.stringContaining(reason) as string }]);
    });

    it('leaves out a review without a state that another account edited', () => {
        const edited = review({ body: 'By hand', ...edits({ __typename: 'User', login: 'other' }) });

        expect(newest([edited], 'Reviewer').skipped).toEqual([]);
    });

    it('takes a review its author edited', () => {
        const edited = review(edits(AUTHOR, AUTHOR));

        expect(newest([edited], 'Reviewer').review?.url).toBe(edited.url);
    });

    it.each([
        ['another account', { author: { __typename: 'User', login: 'other' } }, 'Reviewer'],
        ['a deleted account', { author: null }, 'Reviewer'],
        ['an app with the name of the user', { author: { __typename: 'Bot', login: 'Reviewer' } }, 'Reviewer'],
        ['a user with the name of the app', {}, 'Reviewer[bot]'],
        ['the login, not submitted yet', { submittedAt: null }, 'Reviewer'],
    ])('leaves out a review by %s', (_, changes, login) => {
        expect(newest([review(changes)], login)).toEqual({ review: null, state: null, skipped: [] });
    });

    it('takes a review by an app', () => {
        const app = review({ author: { __typename: 'Bot', login: 'reviewer' } });

        expect(newest([app], 'reviewer[bot]').review?.url).toBe(app.url);
    });
});

describe('the command', () => {
    let folder: string;
    const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), 'review-state-'));
        writeFileSync(join(folder, 'summary.md'), 'Summary\n');
    });

    afterEach(() => {
        rmSync(folder, { recursive: true });
    });

    it('prints the body to post', () => {
        writeFileSync(join(folder, 'state.json'), JSON.stringify(STATE));
        const { status, stdout } = run('write', '--summary', join(folder, 'summary.md'), join(folder, 'state.json'));

        expect(status).toBe(0);
        expect(decode(stdout)).toEqual(STATE);
    });

    it('prints no body, and exits 2, for a state that may not be posted', () => {
        writeFileSync(join(folder, 'state.json'), '{}');
        const { status, stdout, stderr } = run(
            'write',
            '--summary',
            join(folder, 'summary.md'),
            join(folder, 'state.json'),
        );

        expect({ status, stdout }).toEqual({ status: 2, stdout: '' });
        expect(stderr).toContain('rounds: not a list');
    });

    it('exits 2 without the arguments it needs', () => {
        expect(run('read', '1')).toMatchObject({ status: 2, stderr: expect.stringContaining('Usage:') as string });
    });

    describe('read, with a stub gh', () => {
        /** What gh prints with --slurp: a list with a page per group of reviews. */
        const pages = (...groups: Review[][]) =>
            JSON.stringify(groups.map((nodes) => ({ data: { repository: { pullRequest: { reviews: { nodes } } } } })));
        const read = (output: string | undefined) => {
            const { status, stdout, stderr } = spawnSync(
                process.execPath,
                [SCRIPT, 'read', '--repo', 'o/r', '--login', 'Reviewer', '7'],
                { encoding: 'utf8', env: ghEnv(folder, output) },
            );
            return { status, stdout, stderr };
        };

        beforeEach(() => {
            installGh(folder);
        });

        it('exits 0 with the newest state of every page', () => {
            const older = review({ url: 'older', submittedAt: '2026-01-01T00:00:00Z' });
            const other = review({ url: 'other', author: { __typename: 'User', login: 'other' } });
            const { status, stdout } = read(pages([older], [other, review({ url: 'new' })]));

            expect(status).toBe(0);
            expect(JSON.parse(stdout)).toEqual({
                review: { url: 'new', commit: HEAD, submittedAt: '2026-01-02T00:00:00Z' },
                state: STATE,
                skipped: [],
            });
        });

        it('asks for every page of the reviews, with the fields it decides by', () => {
            read(pages([]));
            const log = ghLog(folder).replace(/\s+/g, ' ');

            expect(log).toMatch(/^api graphql --paginate --slurp -f owner=o -f name=r -F number=7 -f query=/);
            expect(log).toContain('repository(owner: $owner, name: $name) { pullRequest(number: $number)');
            expect(log).toContain('reviews(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor }');
            expect(log).toContain('url body submittedAt author { __typename login } commit { oid }');
            expect(log).toContain('userContentEdits(first: 100) { nodes { editor { __typename login } } }');
        });

        it('exits 3 without a state, and still lists the ones it skipped', () => {
            const { status, stdout } = read(pages([review({ url: 'new', body: block('{}') })]));

            expect(status).toBe(3);
            expect(JSON.parse(stdout)).toMatchObject({ review: null, skipped: [{ url: 'new' }] });
        });

        it('exits 2 when gh fails', () => {
            expect(read(undefined)).toEqual({
                status: 2,
                stdout: '',
                stderr: expect.stringContaining('Command failed: gh api graphql') as string,
            });
        });
    });
});
