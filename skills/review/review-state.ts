/**
 * Keeps the state of a review in the review it posts, as an encoded HTML comment at the end of the summary, so a later
 * round starts from it on any device. The comment is public to everyone who can read the pull request, so the script takes
 * only the fields below, and refuses text that looks like a common local path, such as a home folder or a Windows drive.
 *
 * Usage: node review-state.ts write --summary <file> <JSON file>
 *        node review-state.ts read --repo <owner>/<repo> --login <login> <number>
 *
 * `write` prints the body to post. `read` prints the newest state that the login posted, with the reviews it skipped.
 * Runs on Node.js 22.18 or later, which strips the types. Exits 3 when `read` finds no state, and 2 on an error.
 * Node.js itself exits 1 when it cannot run the script.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

export interface Review {
    url: string;
    body: string;
    submittedAt: string | null;
    author: { __typename: string; login: string } | null;
    userContentEdits: { nodes: { editor: { __typename: string; login: string } | null }[] } | null;
    commit: { oid: string } | null;
}

export interface Found {
    review: { url: string; commit: string | null; submittedAt: string } | null;
    state: unknown;
    /** The reviews that hold a state the script did not take, newest first. */
    skipped: { url: string; reason: string }[];
}

const VERSION = 1;
const MAX_BODY = 65_536;
const MAX_STATE = 1024 * 1024;
const BLOCK = /\s*<!-- review-state:(\d+) ([A-Za-z0-9+/=]+) -->\s*$/;
const BLOCK_LINE = /^<!-- review-state:\d+ [A-Za-z0-9+/=]+ -->\s*$/m;
const SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/;
const LOCAL_PATH =
    /(?<![A-Za-z0-9])[A-Za-z]:[\\/]|\\\\[\w.$-]+\\|(?<![\w.-])\/([A-Za-z]|Users|home|mnt|var\/folders)\/\w/;

/** The fields of each entry in a list. The ones that end in ? can be left out. */
const LISTS = {
    rounds: ['head', 'base?'],
    points: ['at?', 'level', 'claim', 'outcome'],
    leftOut: ['at?', 'level', 'claim', 'reason', 'answer?'],
    dropped: ['at?', 'claim', 'outcome'],
};
const ANSWERS = ['accepted', 'declined'];
const TEXTS = ['gaps', 'declinedLessons'];

/** Returns what keeps a value from being a state that may be posted, one line per problem. */
export function problems(state: unknown): string[] {
    if (!isRecord(state)) {
        return ['the state is not an object'];
    }
    const found = Object.keys(state)
        .filter((key) => !Object.hasOwn(LISTS, key) && !TEXTS.includes(key))
        .map((key) => `${key}: unknown field`);

    for (const [name, fields] of Object.entries(LISTS)) {
        for (const [index, entry] of list(state, name, found).entries()) {
            found.push(...entryProblems(`${name}[${String(index)}]`, entry, fields));
        }
    }
    for (const name of TEXTS) {
        for (const [index, text] of list(state, name, found).entries()) {
            found.push(...textProblems(`${name}[${String(index)}]`, text));
        }
    }
    if (Array.isArray(state['rounds']) && state['rounds'].length === 0) {
        found.push('rounds: holds no round');
    }
    return found;
}

/** Returns the summary with the state at its end. Throws when the state may not be posted, or the body is too long. */
export function write(summary: string, state: unknown): string {
    const found = problems(state);

    if (found.length > 0) {
        throw new Error(found.join('\n'));
    }
    const block = `<!-- review-state:${String(VERSION)} ${deflateRawSync(JSON.stringify(state)).toString('base64')} -->`;
    const body = `${summary.replace(BLOCK, '').trimEnd()}\n\n${block}\n`.trimStart();

    if (body.length > MAX_BODY) {
        throw new Error(`the body has ${String(body.length)} characters, and GitHub takes ${String(MAX_BODY)}`);
    }
    return body;
}

/** Returns the state at the end of a body, or undefined when it holds none. Throws when it is not valid, or text follows it. */
export function decode(body: string): unknown {
    const [, version, data] = BLOCK.exec(body) ?? [];

    if (version === undefined || data === undefined) {
        if (BLOCK_LINE.test(body)) {
            throw new Error('text follows the state');
        }
        return undefined;
    }
    if (Number(version) !== VERSION) {
        throw new Error(`version ${version} of the state is unknown`);
    }
    const text = inflateRawSync(Buffer.from(data, 'base64'), { maxOutputLength: MAX_STATE }).toString('utf8');
    const state: unknown = JSON.parse(text);
    const found = problems(state);

    if (found.length > 0) {
        throw new Error(found.join('; '));
    }
    return state;
}

/** Finds the newest state among the reviews the login submitted. The login of a GitHub App ends in [bot]. */
export function newest(reviews: Review[], login: string): Found {
    const skipped: Found['skipped'] = [];
    const own = reviews
        .filter((review) => review.submittedAt !== null && isAuthor(review, login))
        .sort((a, b) => Date.parse(b.submittedAt ?? '') - Date.parse(a.submittedAt ?? ''));

    for (const { url, body, submittedAt, author, userContentEdits, commit } of own) {
        try {
            const other = userContentEdits?.nodes.find(
                ({ editor }) => editor?.login !== author?.login || editor?.__typename !== author?.__typename,
            );

            // Before the state is decoded, so no text of another account reaches the reasons.
            if (other !== undefined && (BLOCK.test(body) || BLOCK_LINE.test(body))) {
                throw new Error(`${other.editor?.login ?? 'an unknown account'} edited the review`);
            }
            const state = decode(body);

            if (state === undefined) {
                continue;
            }
            return { review: { url, commit: commit?.oid ?? null, submittedAt: submittedAt ?? '' }, state, skipped };
        } catch (error) {
            skipped.push({ url, reason: describe(error) });
        }
    }
    return { review: null, state: null, skipped };
}

function isAuthor({ author }: Review, login: string): boolean {
    const bot = login.endsWith('[bot]');
    const name = bot ? login.slice(0, -'[bot]'.length) : login;
    return author?.login.toLowerCase() === name.toLowerCase() && (author.__typename === 'Bot') === bot;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function list(state: Record<string, unknown>, name: string, found: string[]): unknown[] {
    const value = state[name];

    if (Array.isArray(value)) {
        return value;
    }
    found.push(`${name}: not a list`);
    return [];
}

function entryProblems(at: string, entry: unknown, fields: string[]): string[] {
    if (!isRecord(entry)) {
        return [`${at}: not an object`];
    }
    const names = fields.map((field) => field.replace('?', ''));
    const missing = fields.filter((field) => !field.endsWith('?') && !(field in entry));
    return [
        ...missing.map((field) => `${at}.${field}: missing`),
        ...Object.entries(entry).flatMap(([key, value]) => {
            if (!names.includes(key)) {
                return [`${at}.${key}: unknown field`];
            }
            if ((key === 'head' || key === 'base') && !(typeof value === 'string' && SHA.test(value))) {
                return [`${at}.${key}: not a full commit SHA`];
            }
            if (key === 'answer' && !ANSWERS.includes(value as string)) {
                return [`${at}.answer: not ${ANSWERS.join(' or ')}`];
            }
            return textProblems(`${at}.${key}`, value);
        }),
    ];
}

function textProblems(at: string, text: unknown): string[] {
    if (typeof text !== 'string' || text.trim() === '') {
        return [`${at}: not a text`];
    }
    return LOCAL_PATH.test(text) ? [`${at}: names a local path`] : [];
}

function fetchReviews(repo: string, number: string): Review[] {
    const [owner = '', name = ''] = repo.split('/');
    const query = `query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
        repository(owner: $owner, name: $name) { pullRequest(number: $number) {
            reviews(first: 100, after: $endCursor) {
                pageInfo { hasNextPage endCursor }
                nodes {
                    url body submittedAt author { __typename login } commit { oid }
                    userContentEdits(first: 100) { nodes { editor { __typename login } } }
                }
            }
        } }
    }`;
    const fields = ['-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `number=${number}`, '-f', `query=${query}`];
    const pages = JSON.parse(
        execFileSync('gh', ['api', 'graphql', '--paginate', '--slurp', ...fields], {
            encoding: 'utf8',
            maxBuffer: 64 * 1024 * 1024,
        }),
    ) as { data: { repository: { pullRequest: { reviews: { nodes: Review[] } } } } }[];
    return pages.flatMap((page) => page.data.repository.pullRequest.reviews.nodes);
}

function main(): number {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: { summary: { type: 'string' }, repo: { type: 'string' }, login: { type: 'string' } },
    });
    const [command, target] = positionals;
    const { summary, repo, login } = values;

    if (command === 'write' && target !== undefined && summary !== undefined) {
        const state: unknown = JSON.parse(readFileSync(target, 'utf8'));
        process.stdout.write(write(readFileSync(summary, 'utf8'), state));
        return 0;
    }
    if (command === 'read' && target !== undefined && repo !== undefined && login !== undefined) {
        const found = newest(fetchReviews(repo, target), login);
        console.log(JSON.stringify(found, null, 2));
        return found.review === null ? 3 : 0;
    }
    console.error(
        'Usage: node review-state.ts write --summary <file> <JSON file>\n' +
            '       node review-state.ts read --repo <owner>/<repo> --login <login> <number>',
    );
    return 2;
}

function describe(error: unknown): string {
    return (error instanceof Error ? error.message : String(error)).trim();
}

// A skill is often installed through a symlink, so compare real paths. import.meta.main is not true on
// every supported Node.js: 23.x and 24.0 lack it, and 24.2 reports false for a .ts file.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
    try {
        process.exitCode = main();
    } catch (error) {
        console.error(describe(error));
        process.exitCode = 2;
    }
}
