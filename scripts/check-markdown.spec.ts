import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    anchors,
    checkLink,
    checkTables,
    countCells,
    relativeLinks,
    renderInput,
    slugify,
    sourceTables,
} from '../skills/review/check-markdown.ts';

/** The HTML GitHub renders for tables with the given numbers of rows, the header included. */
const html = (...tables: number[]) =>
    tables.map((rows) => `<table role="table">\n${'<tr>\n<td>x</td>\n</tr>\n'.repeat(rows)}</table>`).join('\n');

const TABLE = '| a | b |\n|:--|--:|\n| 1 | 2 |';

describe('countCells', () => {
    it.each([
        ['| a | b |', 2],
        ['a | b', 2],
        ['| a |', 1],
        ['| `x|y` | b |', 3],
        ['| `x\\|y` | b |', 2],
        ['| a | b \\|', 2],
    ])('counts the cells of %j as GitHub splits them', (row, cells) => {
        expect(countCells(row)).toBe(cells);
    });
});

describe('sourceTables', () => {
    it.each([
        ['on its own', TABLE],
        ['in a block quote', TABLE.replace(/^/gm, '> ')],
        ['in a list item', `- item\n\n${TABLE.replace(/^/gm, '  ')}`],
        ['deep in a nested list', `- item\n  - nested\n\n${TABLE.replace(/^/gm, '    ')}`],
        ['without outer pipes', 'a | b\n--|--\n1 | 2'],
        ['after a line that only looks like a fence', `\`\`\`a\`b\n\n${TABLE}`],
        ['between two pre elements', `<pre>x</pre>\n\n${TABLE}\n\n<pre>x</pre>`],
        ['between code spans that name the pre tags', `Open with \`<pre>\`.\n\n${TABLE}\n\nClose with \`</pre>\`.`],
    ])('finds a table %s', (_, text) => {
        expect(sourceTables(text)).toMatchObject({
            tables: [{ header: 2, separator: 2, rows: [{ cells: 2 }] }],
            strayRows: [],
        });
    });

    it.each([
        ['a fenced block', `\`\`\`text\n${TABLE}\n\`\`\``],
        ['a longer fence around a shorter one', `\`\`\`\`md\n\`\`\`\n${TABLE}\n\`\`\`\n\`\`\`\``],
        ['a fence around one with a language', `\`\`\`\n\`\`\`js\n${TABLE}\n\`\`\``],
        ['a fence in a block quote', '> ```\n> | 1 | 2 |\n> ```'],
        ['a fence in a list item', '- ```\n  | 1 | 2 |\n  ```'],
        ['a fence with Windows line endings', `\`\`\`text\n${TABLE}\n\`\`\``.replace(/\n/g, '\r\n')],
        ['a code span that names the tag', 'Use `<table>` here'],
        ['a comment', `<!--\n${TABLE}\n-->`],
        ['an indented code block', TABLE.replace(/^/gm, '    ')],
        ['an indented code block after a list', `- item\n\ntext\n\n${TABLE.replace(/^/gm, '     ')}`],
        ['a setext heading', 'Title\n---\n'],
        ['a pre element', `<pre>\n${TABLE}\n\n| 3 | 4 |\n</pre>`],
        ['a pre element in a block quote', '> <pre>\n> | 1 | 2 |\n> </pre>'],
        ['a pre element in a list item', '- <pre>\n  | 1 | 2 |\n  </pre>'],
        ['a pre element in a numbered list item', '1. <pre>\n   | 1 | 2 |\n   </pre>'],
        ['a pre element with attributes, after another one', '<pre>x</pre>\n\n<pre lang="text">\n| 1 | 2 |\n</pre>'],
        ['a paragraph of math', '$$\n|A| + |B|\n$$'],
        ['a second paragraph of math', '$$x$$\n\n$$\n|A| + |B|\n$$'],
        ['math that starts on its first line', '$$ x =\n|A| + |B|\n$$'],
        ['math in a block quote', '> $$\n> |A| + |B|\n> $$'],
    ])('finds no table in %s', (_, text) => {
        expect(sourceTables(text)).toEqual({ tables: [], strayRows: [] });
    });

    it.each(['', '# Next', '***', '---', '_ _ _', '- item', '1. item', '<p>x</p>'])(
        'ends a table at %j, and gives each row its line',
        (next) => {
            const { tables } = sourceTables(`intro\n\n${TABLE}\n| 3 | 4 |\n${next}\n`);

            expect(tables).toMatchObject([{ line: 3, rows: [{ line: 5 }, { line: 6 }] }]);
        },
    );

    it.each([
        ['after a blank line', `${TABLE}\n\n| 3 | 4 |\n`, [5]],
        ['around a broken separator', '| a | b |\n|-- -|---|\n| 1 | 2 |', [1, 2, 3]],
        ['in a list item', '- | a | b |', [1]],
        ['when it is a separator without a header', '\n|---|---|\n', [2]],
        ['between dollar signs in separate paragraphs', '$$\n\n| 1 | 2 |\n\n$$', [3]],
        ['but not one with an escaped last pipe, or a lone pair', '| a \\|\n\n||', []],
    ])('finds a row that no table holds %s', (_, text, strayRows) => {
        expect(sourceTables(text).strayRows).toEqual(strayRows);
    });
});

describe('sourceTables in math', () => {
    it('finds a table between dollar signs, since GitHub renders it and shows no math', () => {
        expect(sourceTables(`$$\n${TABLE}\n$$`)).toMatchObject({
            tables: [{ line: 2, rows: [{ cells: 2 }, { cells: 1 }] }],
            strayRows: [],
        });
    });
});

describe('sourceTables in a block quote', () => {
    it('ends the table where the quote ends', () => {
        expect(sourceTables(`${TABLE.replace(/^/gm, '> ')}\n| 3 | 4 |\n`)).toMatchObject({
            tables: [{ rows: [{ line: 3 }] }],
            strayRows: [4],
        });
    });
});

describe('checkTables', () => {
    const check = (text: string, rendered: string) => checkTables(sourceTables(text).tables, rendered);

    it('passes tables that render with the same rows, HTML ones left alone', () => {
        const text = `${TABLE}\n\n<table><tr><td>raw</td></tr></table>\n\n${TABLE}\n| 3 | 4 |\n`;

        expect(check(text, html(2, 7, 3))).toEqual([]);
    });

    it('counts a rendered table that keeps attributes such as align', () => {
        const text = `<table align="center"><tr><td>raw</td></tr></table>\n\n${TABLE}`;

        expect(check(text, html(1, 2).replace('<table', '<table align="center"'))).toEqual([]);
    });

    it.each([
        [
            'more',
            '| 1 | `x|y` |',
            '3 cells and its header 2: GitHub drops the rest (write a pipe inside a cell as \\|)',
        ],
        ['fewer', '| 1 |', '1 cells and its header 2: GitHub leaves the missing ones empty'],
    ])('fails a row with %s cells than its header', (_, row, message) => {
        expect(check(`| a | b |\n|---|---|\n${row}`, html(2))).toEqual([
            { line: 3, message: `table row has ${message}` },
        ]);
    });

    it.each([
        ['| a | b | c |', '3 cells and its separator row 2 (write a pipe inside a cell as \\|)'],
        ['| a |', '1 cells and its separator row 2'],
    ])('fails a table whose separator row does not match its header %j', (header, message) => {
        expect(check(`${header}\n|---|---|\n| 1 | 2 |`, '<p>no table</p>')).toEqual([
            {
                line: 1,
                message: `table does not render: its header has ${message}`,
            },
        ]);
    });

    it('fails when GitHub renders another number of tables or rows', () => {
        expect(check(`\n${TABLE}`, html())).toMatchObject([
            {
                line: 2,
                message: expect.stringContaining('renders 0 tables') as string,
                unchecked: true,
            },
        ]);
        expect(check(TABLE, html(4))).toMatchObject([
            { line: 1, message: expect.stringContaining('renders 4 rows') as string },
        ]);
        expect(check(TABLE, html(2, 2))).toMatchObject([
            { line: 1, message: expect.stringContaining('renders 2 tables') as string },
        ]);
    });
});

describe('slugify', () => {
    it.each([
        ['Hello World', 'hello-world'],
        ['8. Clean up', '8-clean-up'],
        ['Run <code class="notranslate">git switch -c</code>, <em>then</em> push', 'run-git-switch--c-then-push'],
        ['The <code class="notranslate">snake_case</code>', 'the-snake_case'],
        ['The <code class="notranslate">[text](a.md)</code> form', 'the-textamd-form'],
        ['See <a href="https://example.com" rel="nofollow">the docs</a>', 'see-the-docs'],
        ['A &amp; B &lt;c&gt; &quot;d&quot; &#39;e&#39;', 'a--b-c-d-e'],
        ['Logo <img src="logo.png" alt="Logo">', 'logo-'],
        ['Größe', 'größe'],
        ['हिन्दी', 'हिन्दी'],
    ])('slugs %j as GitHub does', (heading, slug) => {
        expect(slugify(heading)).toBe(slug);
    });
});

describe('anchors', () => {
    it('numbers repeated headings, and reads the ids and names the HTML sets', () => {
        const rendered =
            '<h1 dir="auto">One</h1>\n<ul>\n<li>\n<h2>One</h2>\n</li>\n</ul>\n' +
            '<a id="user-content-custom"></a>\n<a name="user-content-a&amp;b"></a>\n<p id="other">text</p>';

        expect([...anchors(rendered)]).toEqual(['one', 'one-1', 'custom', 'a&b']);
    });
});

describe('renderInput', () => {
    it('blanks the frontmatter and keeps the lines', () => {
        expect(
            renderInput('---\nname: demo\n---\n# Real\n\n---\n')
                .split('\n')
                .map((line) => line.trim()),
        ).toEqual(['', '', '', '# Real', '', '---', '']);
    });

    it('splits emoji shortcodes, and leaves separator rows and times alone', () => {
        expect(renderInput('# :heart: :+1: :a\\_b:\n|:--:|:-:|\n10:30')).toBe(
            '# :\u200Bheart: :\u200B+1: :\u200Ba\\_b:\n|:--:|:-:|\n10:30',
        );
    });
});

describe('relativeLinks', () => {
    it('finds inline links, images, definitions, and HTML links, with their lines', () => {
        const text =
            '[a](a.md "A")\n![b](<b c.png>)\n\n[ref]: ../c.md#d\n<a href="e.md">e</a>\n[f](f_(g).md)\n[g](#g)\n' +
            `<img alt="h" src="h.png">\n<a href='i j.md'>i</a>\n<a class=x href=k.md>k</a>\n[l](\nl.md)`;

        expect(relativeLinks(text)).toEqual([
            { line: 1, target: 'a.md' },
            { line: 2, target: 'b c.png' },
            { line: 4, target: '../c.md#d' },
            { line: 5, target: 'e.md' },
            { line: 6, target: 'f_(g).md' },
            { line: 7, target: '#g' },
            { line: 8, target: 'h.png' },
            { line: 9, target: 'i j.md' },
            { line: 10, target: 'k.md' },
            { line: 12, target: 'l.md' },
        ]);
    });

    it('skips external links, code, and footnotes', () => {
        const text =
            '[a](https://x.y) [b](mailto:a@b.c) [c](//x.y) `[d](d.md)`\n\n```\n[e](e.md)\n```\n\n[^1]: note [f](<>)';

        expect(relativeLinks(text)).toEqual([]);
    });
});

describe('checkLink', () => {
    let root: string;
    const headings = (path: string) => (path.endsWith('README.md') ? '<h1>Read me</h1>' : '<h1>Guide</h1>');

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'check-markdown-'));
        mkdirSync(join(root, 'docs'));
        mkdirSync(join(root, 'folder.md'));
        writeFileSync(join(root, 'README.md'), '# Read me\n');
        writeFileSync(join(root, 'docs/guide one.md'), '# Guide\n');
        writeFileSync(join(root, 'docs/data.json'), '{}');
    });

    afterEach(() => {
        rmSync(root, { recursive: true });
    });

    it.each([
        '../README.md#read-me',
        '/README.md',
        'guide%20one.md#guide',
        '#guide',
        '../docs/',
        'data.json#L1',
        '#top',
        '../../../issues',
        '../folder.md#anchor',
        '../README.md?plain=1#L1',
        '../README.md?raw=true&plain=1#L1-L2',
    ])('resolves %s from a file in a folder', (target) => {
        expect(checkLink(root, 'docs/guide one.md', target, headings)).toBeUndefined();
    });

    it.each([
        ['README.md', 'points at a file that does not exist'],
        ['/gone.md', 'points at a file that does not exist'],
        ['../README.md#gone', 'points at a heading that does not exist'],
        ['#gone', 'points at a heading that does not exist'],
        ['%E0%A4%A', 'is not a valid URL'],
        ['../../other/README.md', 'points outside the repository'],
        ['../README.md?plain=1#gone', 'points at a heading that does not exist'],
        ['../README.md#L1', 'points at a heading that does not exist'],
    ])('fails %s', (target, reason) => {
        expect(checkLink(root, 'docs/guide one.md', target, headings)).toBe(`link ${target} ${reason}`);
    });

    it('fails a link that differs in case, which only some file systems resolve', () => {
        expect(checkLink(root, 'docs/guide one.md', '../readme.md', headings)).toMatch(
            /differs in case|does not exist/,
        );
    });
});

/**
 * A module that answers for gh in a Node.js started under that name, and leaves any other alone. Node.js makes the first
 * argument a path, as it does for a script to run, so the log takes its last part.
 */
const GH_STUB = `
import { appendFileSync, readFileSync, writeSync } from 'node:fs';
import { basename } from 'node:path';

if (process.argv0 === 'gh') {
    const { STUB_HTML, STUB_LOG } = process.env;
    const [, command, ...args] = process.argv;

    appendFileSync(STUB_LOG, [basename(command), ...args].join(' ') + '\\n');
    appendFileSync(STUB_LOG + '.in', readFileSync(0));

    if (!STUB_HTML) {
        process.exit(1);
    }
    writeSync(1, STUB_HTML);
    process.exit(0);
}
`;

describe('the script, run through a symlink with a stub gh', () => {
    let root: string;

    /** Runs the script in the root, with a gh that logs its arguments and input, and prints the given HTML, or fails without any. */
    const run = (rendered: string | undefined, ...args: string[]) => {
        const { status, stdout, stderr } = spawnSync(
            process.execPath,
            [join(root, 'skill/check-markdown.ts'), ...args],
            {
                cwd: root,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    NODE_OPTIONS: `--import=${pathToFileURL(join(root, 'gh-stub.mjs')).href}`,
                    // Only the stub's folder, so a stub that does not start fails the test rather than reach the real gh.
                    PATH: join(root, 'bin'),
                    STUB_HTML: rendered,
                    STUB_LOG: join(root, 'gh.log'),
                },
            },
        );
        return { status, stdout, stderr };
    };
    const requests = () => readFileSync(join(root, 'gh.log'), 'utf8').trim().split('\n');

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'check-markdown-'));
        mkdirSync(join(root, 'bin'));
        writeFileSync(join(root, 'gh-stub.mjs'), GH_STUB);
        // On Windows, execFileSync starts an executable but no script, so the stub runs in a Node.js named gh.
        symlinkSync(process.execPath, join(root, 'bin', process.platform === 'win32' ? 'gh.exe' : 'gh'));
        symlinkSync(join(import.meta.dirname, '../skills/review'), join(root, 'skill'));
        writeFileSync(join(root, 'table.md'), `${TABLE}\n\n[table](table.md#table) :tada:\n`);
        writeFileSync(join(root, 'broken.md'), '[a](gone.md)\n\n| 1 | 2 |\n\n[b](lost.md)\n');
    });

    afterEach(() => {
        rmSync(root, { recursive: true });
    });

    it('exits 0 without problems, and counts what it checked', () => {
        expect(run(`<h1>Table</h1>${html(2)}`, '--repo', 'o/r', 'table.md')).toEqual({
            status: 0,
            stdout: 'Checked 1 files, 1 tables, 1 relative links. Problems found: 0. Files to check by hand: 0.\n',
            stderr: '',
        });
        // One request serves the table and the anchor, which sit in the same file.
        expect(readFileSync(join(root, 'gh.log.in'), 'utf8')).toBe(
            renderInput(readFileSync(join(root, 'table.md'), 'utf8')),
        );
        expect(requests()).toEqual([expect.stringMatching(/^api markdown -f mode=gfm -f context=o\/r -F text=@-$/)]);
    });

    it('exits 1 with a line per problem, by line, and passes the host on', () => {
        const args = ['--repo', 'o/r', '--root', root, '--hostname', 'git.example.com', '--', 'broken.md', 'table.md'];

        expect(run(`<h1>Table</h1>${html(3)}`, ...args)).toEqual({
            status: 1,
            stdout: [
                'broken.md:1: link gone.md points at a file that does not exist',
                'broken.md:3: row belongs to no table: look for a blank line or a broken separator above it',
                'broken.md:5: link lost.md points at a file that does not exist',
                'table.md:1: GitHub renders 3 rows of this table and the source holds 2, the header included',
                'Checked 2 files, 1 tables, 3 relative links. Problems found: 4. Files to check by hand: 0.\n',
            ].join('\n'),
            stderr: '',
        });
        expect(requests()).toEqual([expect.stringContaining('--hostname git.example.com')]);
    });

    it('renders without a repository to name', () => {
        expect(run(`<h1>Table</h1>${html(2)}`, 'table.md')).toMatchObject({ status: 0 });
        expect(requests()).toEqual(['api markdown -f mode=gfm -F text=@-']);
    });

    it('exits 2 without files, or with an option it does not know', () => {
        const usage = expect.stringMatching(/^Usage/) as string;

        expect(run(html(2), '--repo', 'o/r')).toEqual({ status: 2, stdout: '', stderr: usage });
        expect(run(html(2), '--repo', 'o/r', '--rot', '.', 'table.md')).toMatchObject({
            status: 2,
            stderr: expect.stringContaining("'--rot'") as string,
        });
    });

    it('exits 2 when it could not check a file, and still checks the others', () => {
        const { status, stdout } = run(html(2), '--repo', 'o/r', 'deleted.md', 'broken.md');

        expect(status).toBe(2);
        expect(stdout).toMatch(/^deleted\.md:1: check stopped: ENOENT/);
        expect(stdout).toContain('broken.md:1: link gone.md');
        expect(stdout).toContain('Problems found: 3. Files to check by hand: 1.');
    });

    it.each([
        ['the render fails', undefined, 'check stopped: Command failed: gh api markdown'],
        ['GitHub renders another number of tables', '<h1>Table</h1>', 'compare them by hand'],
    ])('exits 2 when %s', (_, rendered, message) => {
        const { status, stdout } = run(rendered, '--repo', 'o/r', 'table.md');

        expect(status).toBe(2);
        expect(stdout).toContain(
            `table.md:1: ${rendered === undefined ? '' : 'GitHub renders 0 tables and the source holds 1: '}${message}`,
        );
        expect(stdout).toContain('Problems found: 0. Files to check by hand: 1.');
        expect(requests()).toHaveLength(1);
    });
});
