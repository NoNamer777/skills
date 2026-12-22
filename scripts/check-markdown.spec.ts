import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    anchors,
    checkLink,
    checkTables,
    countCells,
    relativeLinks,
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
    ])('finds a table %s', (_, text) => {
        expect(sourceTables(text)).toMatchObject([{ header: 2, separator: 2, rows: [{ cells: 2 }] }]);
    });

    it.each([
        ['a fenced block', `\`\`\`text\n${TABLE}\n\`\`\``],
        ['a longer fence around a shorter one', `\`\`\`\`md\n\`\`\`\n${TABLE}\n\`\`\`\n\`\`\`\``],
        ['a comment', `<!--\n${TABLE}\n-->`],
        ['an indented code block', TABLE.replace(/^/gm, '    ')],
        ['a setext heading', 'Title\n---\n'],
    ])('finds no table in %s', (_, text) => {
        expect(sourceTables(text)).toEqual([]);
    });

    it('ends a table at a blank line or another block, and gives each row its line', () => {
        const [table] = sourceTables(`intro\n\n${TABLE}\n| 3 | 4 |\n# Next\n`);

        expect(table).toMatchObject({ line: 3, rows: [{ line: 5 }, { line: 6 }] });
    });
});

describe('sourceTables in a block quote', () => {
    it('ends the table where the quote ends', () => {
        expect(sourceTables(`${TABLE.replace(/^/gm, '> ')}\n| 3 | 4 |\n`)).toMatchObject([{ rows: [{ line: 3 }] }]);
    });
});

describe('checkTables', () => {
    it('passes tables that render with the same rows, HTML ones left alone', () => {
        const text = `${TABLE}\n\n<table><tr><td>raw</td></tr></table>\n\n${TABLE}\n| 3 | 4 |\n`;

        expect(checkTables(text, html(2, 7, 3))).toEqual([]);
    });

    it('fails a row with a pipe that is not escaped', () => {
        expect(checkTables('| a | b |\n|---|---|\n| 1 | `x|y` |', html(2))).toEqual([
            { line: 3, message: expect.stringContaining('has 3 cells and its header 2') as string },
        ]);
    });

    it('fails a table whose separator row does not match its header', () => {
        expect(checkTables('| a | b | c |\n|---|---|\n| 1 | 2 |', '<p>| a | b | c |</p>')).toEqual([
            { line: 1, message: 'table does not render: its header has 3 cells and its separator row 2' },
        ]);
    });

    it('fails when GitHub renders another number of tables or rows', () => {
        expect(checkTables(`\n${TABLE}`, html())).toMatchObject([
            { line: 2, message: expect.stringContaining('renders 0 tables') as string },
        ]);
        expect(checkTables(TABLE, html(4))).toMatchObject([
            { line: 1, message: expect.stringContaining('renders 4 rows') as string },
        ]);
    });
});

describe('slugify', () => {
    it.each([
        ['Hello World', 'hello-world'],
        ['8. Clean up', '8-clean-up'],
        ['Return shapes (measurement)', 'return-shapes-measurement'],
        ['Run `git switch -c`, *then* push', 'run-git-switch--c-then-push'],
        ['The `snake_case` and _emphasis_', 'the-snake_case-and-emphasis'],
        ['See [the docs](https://example.com)', 'see-the-docs'],
        ['A & B', 'a--b'],
        ['Größe', 'größe'],
    ])('slugs %j as GitHub does', (heading, slug) => {
        expect(slugify(heading)).toBe(slug);
    });
});

describe('anchors', () => {
    it('numbers repeated headings, and reads setext headings and HTML ids', () => {
        const text = '# One\n\n## One\n\nTwo\n===\n\n<a id="custom"></a>\n';

        expect([...anchors(text)]).toEqual(['one', 'one-1', 'two', 'custom']);
    });

    it('skips the frontmatter and code blocks', () => {
        expect([...anchors('---\nname: demo\n---\n\n```sh\n# comment\n```\n\n# Real ##\n')]).toEqual(['real']);
    });
});

describe('relativeLinks', () => {
    it('finds inline links, images, definitions, and HTML links, with their lines', () => {
        const text = '[a](a.md "A")\n![b](<b c.png>)\n\n[ref]: ../c.md#d\n<a href="e.md">e</a>\n[f](f_(g).md)';

        expect(relativeLinks(text)).toEqual([
            { line: 1, target: 'a.md' },
            { line: 2, target: 'b c.png' },
            { line: 4, target: '../c.md#d' },
            { line: 5, target: 'e.md' },
            { line: 6, target: 'f_(g).md' },
        ]);
    });

    it('skips external links, code, and footnotes', () => {
        const text = '[a](https://x.y) [b](mailto:a@b.c) [c](//x.y) `[d](d.md)`\n\n```\n[e](e.md)\n```\n\n[^1]: note';

        expect(relativeLinks(text)).toEqual([]);
    });
});

describe('checkLink', () => {
    let root: string;

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'check-markdown-'));
        mkdirSync(join(root, 'docs'));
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
    ])('resolves %s from a file in a folder', (target) => {
        expect(checkLink(root, 'docs/guide one.md', target)).toBeUndefined();
    });

    it.each([
        ['README.md', 'points at a file that does not exist'],
        ['../README.md#gone', 'points at a heading that does not exist'],
        ['#gone', 'points at a heading that does not exist'],
        ['%E0%A4%A', 'is not a valid URL'],
    ])('fails %s', (target, reason) => {
        expect(checkLink(root, 'docs/guide one.md', target)).toBe(`link ${target} ${reason}`);
    });

    it('fails a link that differs in case, which only some file systems resolve', () => {
        expect(checkLink(root, 'docs/guide one.md', '../readme.md')).toMatch(/differs in case|does not exist/);
    });
});
