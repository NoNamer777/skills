import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { write } from '../skills/review/review-state.ts';

// Written by the script that posts it, so a change of its format fails here.
const BLOCK = write('', {
    rounds: [{ head: 'a'.repeat(40) }],
    points: [],
    leftOut: [],
    dropped: [],
    gaps: [],
    declinedLessons: [],
}).trim();

const review = (url: string, login: string, body: string | null, state = 'COMMENTED') => ({
    id: url,
    url,
    state,
    submittedAt: '2026-01-01T00:00:00Z',
    body,
    author: { __typename: 'User', login },
    reactionGroups: [],
});

const REVIEWS = [
    review('with-summary', 'reviewer', `Rename it.\n\n${BLOCK}\n`),
    review('state-only', 'author', `${BLOCK}\n`),
    review('quoted', 'reviewer', `See \`${BLOCK}\` here.`),
    review('empty', 'author', ''),
    review('no-body', 'author', null),
    review('written', 'author', 'Rename it too.'),
    review('bare-by-reviewer', 'reviewer', `${BLOCK}\n`),
    review('null-by-reviewer', 'reviewer', null),
    review('bare-approval', 'author', '', 'APPROVED'),
];

describe.each(['summarize.jq', 'details.jq'])('%s', (script) => {
    let folder: string;
    let output: string;

    beforeAll(() => {
        folder = mkdtempSync(join(tmpdir(), 'address-comments-'));
        const connections = { reviews: REVIEWS, reviewThreads: [], comments: [] };
        const files = Object.entries(connections).map(([name, nodes]) => {
            const file = join(folder, `${name}.json`);
            writeFileSync(file, JSON.stringify([{ data: { repository: { pullRequest: { [name]: { nodes } } } } }]));
            return file;
        });
        const [reviews = '', threads = '', comments = ''] = files;
        const { stdout, stderr } = spawnSync(
            'jq',
            [
                ...['-r', '-n', '--arg', 'author', 'author', '--slurpfile', 'reviews', reviews],
                ...['--slurpfile', 'threads', threads, '--slurpfile', 'comments', comments],
                ...['-f', join(import.meta.dirname, '../skills/address-comments', script)],
            ],
            { encoding: 'utf8' },
        );
        expect(stderr).toBe('');
        output = stdout;
    });

    afterAll(() => {
        rmSync(folder, { recursive: true });
    });

    it('leaves out only the comment reviews of the author without visible text', () => {
        expect(output).toContain('with-summary');
        expect(output).toContain('quoted');
        expect(output).toContain('written');
        expect(output).toContain('bare-by-reviewer');
        expect(output).toContain('null-by-reviewer');
        expect(output).toContain('bare-approval');
        expect(output).not.toContain('state-only');
        expect(output).not.toContain('empty');
        expect(output).not.toContain('no-body');
    });

    it('prints no state at the end of a summary, and keeps one that the text quotes', () => {
        expect(output.split(BLOCK)).toHaveLength(script === 'details.jq' ? 2 : 1);
    });
});
