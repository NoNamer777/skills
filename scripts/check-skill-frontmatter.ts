/**
 * Checks the frontmatter of every SKILL.md under skills/ and unreleased/: it must parse as YAML, its `name` must match
 * the skill's folder, and its `description` must not be empty. Each problem prints as a GitHub Actions annotation.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument } from 'yaml';

export interface Problem {
    line: number;
    message: string;
}

export interface Skill {
    /** The name of the skill's folder, which its `name` must match. */
    folder: string;
    /** The path of its SKILL.md, relative to the root of the repository. */
    path: string;
}

const PARENTS = ['skills', 'unreleased'];
const DELIMITER = /^---\s*$/;

/** Returns the problems in the frontmatter of a SKILL.md with the given text, in the folder of the given name. */
export function checkSkill(text: string, folder: string): Problem[] {
    const lines = text.split(/\r?\n/);
    const end = DELIMITER.test(lines[0] ?? '')
        ? lines.findIndex((line, index) => index > 0 && DELIMITER.test(line))
        : -1;

    if (end === -1) {
        return [{ line: 1, message: 'SKILL.md has no frontmatter between two --- lines' }];
    }
    const document = parseDocument(lines.slice(1, end).join('\n'));
    const [error] = document.errors;

    if (error) {
        // The frontmatter starts on the line after the opening ---. The annotation carries the line, so the message drops
        // the position that the parser appends.
        const line = (error.linePos?.[0].line ?? 0) + 1;
        const [reason = error.message] = error.message.split(' at line ');
        return [{ line, message: `frontmatter is not valid YAML: ${reason}` }];
    }
    const data: unknown = document.toJS();

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        return [{ line: 1, message: 'frontmatter is not a YAML mapping' }];
    }
    const { name, description } = data as Record<string, unknown>;
    const problems: Problem[] = [];

    if (name !== folder) {
        problems.push({ line: 1, message: `name ${JSON.stringify(name)} differs from the folder name "${folder}"` });
    }
    if (typeof description !== 'string' || description.trim() === '') {
        problems.push({ line: 1, message: 'description is missing or empty' });
    }
    return problems;
}

/** Lists each folder under skills/ and unreleased/ of the given root that holds a SKILL.md. */
export function findSkills(root: string): Skill[] {
    return PARENTS.flatMap((parent) =>
        readdirSync(join(root, parent), { withFileTypes: true })
            .filter((entry) => entry.isDirectory() && existsSync(join(root, parent, entry.name, 'SKILL.md')))
            .map((entry) => ({ folder: entry.name, path: `${parent}/${entry.name}/SKILL.md` })),
    ).sort((a, b) => a.path.localeCompare(b.path));
}

function main(root: string): number {
    const skills = findSkills(root);
    let problems = 0;

    if (skills.length === 0) {
        console.log('::error::Found no SKILL.md under skills/ or unreleased/');
        return 1;
    }
    for (const { folder, path } of skills) {
        for (const { line, message } of checkSkill(readFileSync(join(root, path), 'utf8'), folder)) {
            console.log(`::error file=${path},line=${String(line)}::${message}`);
            problems += 1;
        }
    }
    console.log(`Checked ${String(skills.length)} SKILL.md files. Problems found: ${String(problems)}.`);
    return problems === 0 ? 0 : 1;
}

if (import.meta.main) {
    process.exitCode = main(process.cwd());
}
