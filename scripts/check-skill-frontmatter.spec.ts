import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkSkill, findSkills } from './check-skill-frontmatter.ts';

const skill = (frontmatter: string) => `---\n${frontmatter}\n---\n\nThe body.\n`;

describe('checkSkill', () => {
    it('passes a skill whose name matches its folder and that has a description', () => {
        expect(checkSkill(skill('name: demo\ndescription: Do the thing.'), 'demo')).toEqual([]);
    });

    it('fails frontmatter that does not parse, on the line of the error', () => {
        const text = skill('name: demo\ndescription: Clean up after a pull request merges: remove its branch.');

        expect(checkSkill(text, 'demo')).toEqual([
            { line: 3, message: 'frontmatter is not valid YAML: Nested mappings are not allowed in compact mappings' },
        ]);
    });

    it('fails a name that differs from the folder', () => {
        expect(checkSkill(skill('name: other\ndescription: Do the thing.'), 'demo')).toEqual([
            { line: 1, message: 'name "other" differs from the folder name "demo"' },
        ]);
    });

    it.each(['name: demo', 'name: demo\ndescription: "  "'])(
        'fails a missing or blank description: %j',
        (frontmatter) => {
            expect(checkSkill(skill(frontmatter), 'demo')).toEqual([
                { line: 1, message: 'description is missing or empty' },
            ]);
        },
    );

    it('fails a SKILL.md without frontmatter', () => {
        expect(checkSkill('# Demo\n', 'demo')).toEqual([
            { line: 1, message: 'SKILL.md has no frontmatter between two --- lines' },
        ]);
    });
});

describe('findSkills', () => {
    let root: string;

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'skills-'));
    });

    afterEach(() => {
        rmSync(root, { recursive: true });
    });

    it('lists the SKILL.md of each skill folder under skills/ and unreleased/, and skips folders without one', () => {
        for (const folder of ['skills/b', 'skills/a', 'skills/empty', 'unreleased/c']) {
            mkdirSync(join(root, folder), { recursive: true });
        }
        for (const path of ['skills/a/SKILL.md', 'skills/b/SKILL.md', 'unreleased/c/SKILL.md', 'unreleased/.gitkeep']) {
            writeFileSync(join(root, path), '');
        }
        expect(findSkills(root)).toEqual([
            { folder: 'a', path: 'skills/a/SKILL.md' },
            { folder: 'b', path: 'skills/b/SKILL.md' },
            { folder: 'c', path: 'unreleased/c/SKILL.md' },
        ]);
    });
});
