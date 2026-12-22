/**
 * Checks changed Markdown files the way GitHub shows them: each source table must render with all its rows, each row must
 * have as many cells as its header, and each relative link must point at a file, and a heading, that exists. It does not
 * compare the text of cells. Prints one line per problem.
 *
 * Usage: node check-markdown.ts [--repo <owner>/<repo>] [--root <checkout>] [--hostname <host>] -- <file>...
 *
 * Runs on Node.js 22.18 or later, which strips the types, and renders through `gh api markdown`. Exits 1 when it finds a
 * problem, and 2 when it could not check a file.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

export interface Problem {
    line: number;
    message: string;
    /** Set when the script could not compare something, rather than found it wrong. */
    unchecked?: true;
}

export interface SourceTable {
    /** The line of the header row, from 1. */
    line: number;
    /** The number of cells in the header, the separator, and each body row. Empty for a table written in HTML. */
    header: number;
    separator: number;
    rows: { line: number; cells: number }[];
    html: boolean;
}

export interface Link {
    line: number;
    target: string;
}

const FENCE = /^(\s*)(`{3,}|~{3,})(.*)$/;
const SEPARATOR = /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/;
const LIST_ITEM = /^(\s*(?:[-*+]|\d{1,9}[.)])\s+)/;
const OTHER_BLOCK = /^(#{1,6}\s|>|`{3,}|~{3,}|[-*+]\s|\d{1,9}[.)]\s|<[a-z!/]|([-*_])[ \t]*(?:\2[ \t]*){2,}$)/i;
/** A `<pre>` element, where GitHub reads no Markdown. */
const PRE = /<pre\b(?<=^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*<pre)[\s\S]*?<\/pre>/gim;
/** Math within a paragraph. A table takes precedence over it, so it only excuses rows that no table holds. */
const MATH = /^[ \t>]*\$\$(?:(?!\$\$|\n[ \t>]*\n)[\s\S])*\$\$/gm;
const PIPED_ROW = /^\|.+(?<!\\)\|$/;
const ESCAPE_HINT = ' (write a pipe inside a cell as \\|)';
const MARKDOWN = /\.(md|markdown)$/i;

const blank = (text: string) => text.replace(/[^\n]/g, ' ');

/** Blanks the fenced code blocks and HTML comments of a text, and keeps its line numbers. */
export function maskBlocks(text: string): string {
    let fence: string | undefined;
    const lines = text.split(/\r?\n/).map((line) => {
        const [, , marks = '', info = ''] = FENCE.exec(line.replace(/^(\s*>)+ ?/, '').replace(LIST_ITEM, '')) ?? [];

        if (fence !== undefined) {
            if (marks.startsWith(fence) && info.trim() === '') {
                fence = undefined;
            }
            return '';
        }
        if (marks !== '' && !(marks.startsWith('`') && info.includes('`'))) {
            fence = marks;
            return '';
        }
        return line;
    });
    return lines.join('\n').replace(/<!--[\s\S]*?-->/g, blank);
}

/** Blanks the code spans of a text whose blocks are masked. */
function maskSpans(text: string): string {
    return text.replace(/(?<![`\\])(`+)(?!`)((?:(?!\n\s*\n)[\s\S])*?)(?<!`)\1(?!`)/g, blank);
}

/** Counts the cells of a table row. GitHub splits on each pipe without a backslash, those in code spans included. */
export function countCells(row: string): number {
    const inner = row
        .trim()
        .replace(/^\|/, '')
        .replace(/(?<!\\)\|$/, '');
    return inner.split(/(?<!\\)\|/).length;
}

/**
 * Finds each table of a Markdown text, one GitHub does not render for its separator row included, and the line of each
 * row between outer pipes that no table holds.
 */
export function sourceTables(text: string): { tables: SourceTable[]; strayRows: number[] } {
    const body = maskBlocks(text).replace(PRE, blank);
    const lines = body.split('\n');
    const prose = body.replace(MATH, blank).split('\n');
    const tables: SourceTable[] = [];
    const strayRows: number[] = [];
    let listIndent = 0;

    const strip = (line: string) => line.replace(/^(\s*>)+ ?/, '');
    const indent = (line: string) => line.length - line.trimStart().length;

    for (let index = 0; index < lines.length; index += 1) {
        const line = strip(lines[index] ?? '');
        const [marker] = LIST_ITEM.exec(line) ?? [];

        if (marker !== undefined) {
            listIndent = marker.length;
        } else if (line.trim() !== '' && indent(line) === 0) {
            listIndent = 0;
        }
        const htmlTables = maskSpans(line).match(/<table\b/gi) ?? [];
        tables.push(...htmlTables.map(() => ({ line: index + 1, header: 0, separator: 0, rows: [], html: true })));
        const header = marker === undefined ? line : line.slice(marker.length);
        const separator = strip(lines[index + 1] ?? '');

        if (header.trim() === '' || indent(header) - listIndent >= 4) {
            continue;
        }
        if (!separator.includes('|') || !SEPARATOR.test(separator.trim())) {
            if (PIPED_ROW.test(header.trim()) && prose[index]?.trim() !== '') {
                strayRows.push(index + 1);
            }
            continue;
        }
        const table: SourceTable = {
            line: index + 1,
            header: countCells(header),
            separator: countCells(separator),
            rows: [],
            html: false,
        };
        const quoted = /^\s*>/.test(lines[index] ?? '');
        index += 1;

        while (index + 1 < lines.length) {
            const raw = lines[index + 1] ?? '';
            const row = strip(raw).trim();

            if (row === '' || OTHER_BLOCK.test(row) || /^\s*>/.test(raw) !== quoted) {
                break;
            }
            index += 1;
            table.rows.push({ line: index + 1, cells: countCells(row) });
        }
        tables.push(table);
    }
    return { tables, strayRows };
}

/** Returns the number of rows, the header included, of each table in the HTML GitHub renders. */
export function renderedTables(html: string): number[] {
    return [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/g)].map(
        ([, body = '']) => [...body.matchAll(/<tr\b/g)].length,
    );
}

/** Compares the tables found in a Markdown text with the HTML GitHub renders for it. */
export function checkTables(tables: SourceTable[], html: string): Problem[] {
    const problems: Problem[] = [];
    const expected: SourceTable[] = [];

    for (const table of tables) {
        if (table.header === table.separator) {
            expected.push(table);
        } else {
            problems.push({
                line: table.line,
                message: `table does not render: its header has ${String(table.header)} cells and its separator row ${String(table.separator)}${table.header > table.separator ? ESCAPE_HINT : ''}`,
            });
            continue;
        }
        for (const row of table.html ? [] : table.rows) {
            if (row.cells !== table.header) {
                problems.push({
                    line: row.line,
                    message: `table row has ${String(row.cells)} cells and its header ${String(table.header)}: GitHub ${row.cells > table.header ? `drops the rest${ESCAPE_HINT}` : 'leaves the missing ones empty'}`,
                });
            }
        }
    }
    const rendered = renderedTables(html);

    if (rendered.length !== expected.length) {
        problems.push({
            line: expected[0]?.line ?? 1,
            message: `GitHub renders ${String(rendered.length)} tables and the source holds ${String(expected.length)}: compare them by hand`,
            unchecked: true,
        });
        return problems;
    }
    expected.forEach((table, index) => {
        const rows = rendered[index] ?? 0;

        if (!table.html && rows !== table.rows.length + 1) {
            problems.push({
                line: table.line,
                message: `GitHub renders ${String(rows)} rows of this table and the source holds ${String(table.rows.length + 1)}, the header included`,
            });
        }
    });
    return problems;
}

/**
 * Prepares a Markdown text for the render: blanks the frontmatter, which GitHub shows as a table rather than a heading,
 * and splits each emoji shortcode with a zero-width space, since GitHub builds a slug from the name of the emoji.
 */
export function renderInput(text: string): string {
    return text
        .replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, blank)
        .replace(/:(?=[+-]?[a-z0-9][\w+\\-]*:)/gi, ':\u200B');
}

/** Returns the anchors GitHub gives the headings in the HTML it renders, and those the HTML sets itself. */
export function anchors(html: string): Set<string> {
    const found = new Set<string>();

    for (const [, , heading = ''] of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)) {
        const slug = slugify(heading);
        let unique = slug;

        for (let count = 1; found.has(unique); count += 1) {
            unique = `${slug}-${String(count)}`;
        }
        found.add(unique);
    }
    for (const [, id = ''] of html.matchAll(/\s(?:id|name)="user-content-([^"]+)"/g)) {
        found.add(decodeEntities(id));
    }
    return found;
}

/** Turns the rendered HTML of a heading into GitHub's slug. */
export function slugify(heading: string): string {
    return decodeEntities(heading.replace(/<[^>]*>/g, ''))
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
        .replace(/ /g, '-');
}

function decodeEntities(html: string): string {
    return html
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

/** Finds the links of a Markdown text that point inside the repository. */
export function relativeLinks(text: string): Link[] {
    const body = maskSpans(maskBlocks(text));
    const patterns = [
        /\]\(\s*(<[^>\n]*>|[^\s()<]+(?:\([^\s()]*\)[^\s()]*)*)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g,
        /^ {0,3}\[[^\]^][^\]]*\]:\s*(<[^>\n]*>|\S+)/gm,
        /<(?:a|img)\b[^>]*?\s(?:href|src)\s*=\s*("[^"]+"|'[^']+'|[^\s"'>]+)/gi,
    ];
    return patterns
        .flatMap((pattern) =>
            [...body.matchAll(pattern)].map((match) => ({
                line: body.slice(0, match.index + match[0].length).split('\n').length,
                target: (match[1] ?? '').replace(/^[<"']|[>"']$/g, ''),
            })),
        )
        .filter(({ target }) => target !== '' && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(target))
        .sort((a, b) => a.line - b.line);
}

/**
 * Returns the problem with a relative link in the given file, or undefined when it resolves. It renders the file an
 * anchor points at with the given function, which returns GitHub's HTML for a path.
 */
export function checkLink(
    root: string,
    file: string,
    target: string,
    html: (path: string) => string,
): string | undefined {
    const [address = '', fragment = ''] = target.split('#', 2);
    let path: string;
    let anchor: string;

    try {
        path = decodeURIComponent(address.replace(/\?.*$/, ''));
        // With ?plain=1 GitHub shows the source, where a fragment such as L3 names a line.
        anchor = /\?(?:.*&)?plain=1(?:&|$)/.test(address) && /^L\d/.test(fragment) ? '' : decodeURIComponent(fragment);
    } catch {
        return `link ${target} is not a valid URL`;
    }
    const base = realpathSync.native(root);
    const full =
        path === ''
            ? resolve(base, file)
            : path.startsWith('/')
              ? join(base, path)
              : resolve(base, dirname(file), path);
    // Two levels above the repository, a link such as ../../issues reaches GitHub's own pages.
    if (relative(base, full).startsWith(join('..', '..'))) {
        return undefined;
    }
    if (relative(base, full).split(sep)[0] === '..') {
        return `link ${target} points outside the repository`;
    }
    let real: string;

    try {
        real = realpathSync.native(full);
    } catch {
        return `link ${target} points at a file that does not exist`;
    }
    // A file system that ignores case finds a file GitHub does not. A symlink resolves elsewhere, so it is left alone.
    if (real !== full && real.toLowerCase() === full.replace(/[\\/]$/, '').toLowerCase()) {
        const written = full.replace(/[\\/]$/, '');

        if (real !== written) {
            return `link ${target} differs in case from ${relative(base, real).split(sep).join('/')}`;
        }
    }
    if (anchor === '' || !statSync(real).isFile() || !MARKDOWN.test(real)) {
        return undefined;
    }
    return anchor === 'top' || anchors(html(real)).has(anchor)
        ? undefined
        : `link ${target} points at a heading that does not exist`;
}

/** Returns a function that renders a file through GitHub, once per file, since each render costs a request. */
function renderer(repo: string | undefined, hostname: string | undefined): (path: string) => string {
    const context = repo === undefined ? [] : ['-f', `context=${repo}`];
    const host = hostname === undefined ? [] : ['--hostname', hostname];
    const rendered = new Map<string, string>();

    return (path) => {
        const known = rendered.get(path);

        if (known !== undefined) {
            return known;
        }
        const html = execFileSync('gh', ['api', 'markdown', ...host, '-f', 'mode=gfm', ...context, '-F', 'text=@-'], {
            encoding: 'utf8',
            input: renderInput(readFileSync(path, 'utf8')),
            maxBuffer: 64 * 1024 * 1024,
        });
        rendered.set(path, html);
        return html;
    };
}

function main(): number {
    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: { repo: { type: 'string' }, root: { type: 'string' }, hostname: { type: 'string' } },
    });
    const { repo, root = process.cwd(), hostname } = values;

    if (positionals.length === 0) {
        console.error(
            'Usage: node check-markdown.ts [--repo <owner>/<repo>] [--root <checkout>] [--hostname <host>] -- <file>...',
        );
        return 2;
    }
    const html = renderer(repo, hostname);
    let tables = 0;
    let links = 0;
    let problems = 0;
    let unchecked = 0;

    for (const file of positionals) {
        const results: Problem[] = [];

        try {
            const path = realpathSync.native(resolve(root, file));
            const text = readFileSync(path, 'utf8');
            const { tables: found, strayRows } = sourceTables(text);
            const targets = relativeLinks(text);
            tables += found.length;
            links += targets.length;

            for (const line of strayRows) {
                results.push({
                    line,
                    message: 'row belongs to no table: look for a blank line or a broken separator above it',
                });
            }
            if (found.length > 0) {
                results.push(...checkTables(found, html(path)));
            }
            for (const { line, target } of targets) {
                const message = checkLink(root, file, target, html);

                if (message !== undefined) {
                    results.push({ line, message });
                }
            }
        } catch (error) {
            results.push({ line: 1, message: `check stopped: ${describe(error)}`, unchecked: true });
        }
        for (const { line, message } of results.sort((a, b) => a.line - b.line)) {
            console.log(`${file}:${String(line)}: ${message}`);
        }
        problems += results.filter((result) => result.unchecked === undefined).length;
        unchecked += results.some((result) => result.unchecked) ? 1 : 0;
    }
    console.log(
        `Checked ${String(positionals.length)} files, ${String(tables)} tables, ${String(links)} relative links. Problems found: ${String(problems)}. Files to check by hand: ${String(unchecked)}.`,
    );
    return unchecked > 0 ? 2 : problems > 0 ? 1 : 0;
}

function describe(error: unknown): string {
    return (error instanceof Error ? error.message : String(error)).trim().replace(/\s*\n\s*/g, ' ');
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
