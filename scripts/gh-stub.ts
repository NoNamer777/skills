import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * A module that answers for gh in a Node.js started under that name, and leaves any other alone. Node.js makes the first
 * argument a path, as it does for a script to run, so the log takes its last part.
 */
const GH_STUB = `
import { appendFileSync, readFileSync, writeSync } from 'node:fs';
import { basename } from 'node:path';

if (process.argv0 === 'gh') {
    const { STUB_OUTPUT, STUB_LOG, STUB_ERROR = '', CLICOLOR_FORCE, GH_FORCE_TTY } = process.env;
    const [, command, ...args] = process.argv;

    appendFileSync(STUB_LOG, [basename(command), ...args].join(' ') + '\\n');
    appendFileSync(STUB_LOG + '.in', readFileSync(0));

    if (!STUB_OUTPUT) {
        writeSync(2, STUB_ERROR);
        process.exit(1);
    }
    // The real gh colors its JSON when either one is set.
    writeSync(1, (CLICOLOR_FORCE || GH_FORCE_TTY ? '\\x1b[1;37m' : '') + STUB_OUTPUT);
    process.exit(0);
}
`;

/** Puts a stub gh in the folder. */
export function installGh(folder: string): void {
    mkdirSync(join(folder, 'bin'));
    writeFileSync(join(folder, 'gh-stub.mjs'), GH_STUB);
    // On Windows, execFileSync starts an executable but no script, so the stub runs in a Node.js named gh.
    symlinkSync(process.execPath, join(folder, 'bin', process.platform === 'win32' ? 'gh.exe' : 'gh'));
}

/** The environment in which gh is the folder's stub, which prints the given output, or fails without any, with STUB_ERROR as its message. */
export function ghEnv(folder: string, output: string | undefined): NodeJS.ProcessEnv {
    return {
        ...process.env,
        NODE_OPTIONS: `--import=${pathToFileURL(join(folder, 'gh-stub.mjs')).href}`,
        // Only the stub's folder, so a stub that does not start fails the test rather than reach the real gh.
        PATH: join(folder, 'bin'),
        STUB_OUTPUT: output,
        STUB_LOG: join(folder, 'gh.log'),
    };
}

/** The arguments the stub was called with, one text for all calls. */
export const ghLog = (folder: string): string => readFileSync(join(folder, 'gh.log'), 'utf8').trim();
