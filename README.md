# skills

Agent skills for Claude Code and other coding agents. Each skill is a folder under `skills/` with a `SKILL.md` that tells the agent when to use it and what to do.

## Skills

| Skill                                                  | What it does                                                                                                |
|:-------------------------------------------------------|:------------------------------------------------------------------------------------------------------------|
| [`address-comments`](skills/address-comments/SKILL.md) | Triages the open review feedback on your pull request, then fixes and replies to what you approve           |
| [`clean-up`](skills/clean-up/SKILL.md)                 | Removes a merged pull request's worktree and branch, updates the main checkout, and runs post-merge steps   |
| [`implement`](skills/implement/SKILL.md)               | Implements an issue or a change you describe up to an open pull request, applying review lessons            |
| [`improve-skills`](skills/improve-skills/SKILL.md)     | Records where a session's skills fell short in an inbox, and turns the inbox into pull requests             |
| [`record-lessons`](skills/record-lessons/SKILL.md)     | Records a lesson you describe, and holds the lesson rules that the other skills follow                      |
| [`review`](skills/review/SKILL.md)                     | Reviews a pull request, or your local changes when you name none, and drafts a verdict with inline comments |
| [`unattended`](skills/unattended/SKILL.md)             | Checks the config for runs that ask you nothing, and holds the rules such a run follows                     |
| [`update-branch`](skills/update-branch/SKILL.md)       | Merges a pull request's latest base branch into its head, resolves conflicts, and pushes                    |

Each skill runs when you call it by name: `/<skill>` with skills.sh, or `/nonamer777-skills:<skill>` with the plugin. Two also run on their own: `record-lessons`, when another skill loads it, and `unattended`, when `review`, `update-branch`, or `clean-up` loads it or you ask about its config. `record-lessons` takes the lesson to record, and `unattended` takes a repository, or the current one without an argument. The others take an optional number, URL, or `<owner>/<repo>#<number>`. `implement` also takes a description of the change in place of an issue; given neither, it works from the conversation, and asks you to describe the change when the conversation holds none. `improve-skills` takes `apply` to apply its inbox in place of recording to it. The rest take a pull request; without one, `review` reviews your local changes and the others take the current branch's pull request. `review` also takes `--unattended` beside a pull request: it then asks nothing, and posts only what your [config](skills/unattended/SKILL.md#the-config) allows for the repository. `update-branch` and `clean-up` take the flag too, and then push, remove, and edit only what that config allows. [Unattended runs](#unattended-runs) gives the command that starts one from a script.

## Install

Install the skills as a Claude Code plugin, which updates itself:

```bash
claude plugin marketplace add NoNamer777/skills
claude plugin install nonamer777-skills@nonamer777
```

Or copy them into any agent that reads skills with [skills.sh](https://skills.sh), and update them by hand:

```bash
npx skills add NoNamer777/skills
```

Pick one per agent, because installing both loads every skill twice.

## Unattended runs

With `--unattended`, `review`, `update-branch`, and `clean-up` ask you nothing, so a script can run them through Claude Code's print mode, `claude -p`. Set this up first:

1. Write `~/.agents/skills-config.json`, which says what a run may do in each repository, as [The config](skills/unattended/SKILL.md#the-config) describes. A repository it does not cover is blocked. Start with `comment` as the only verdict: with `approve`, a run approves without anyone reading its review, and that can be the approval a pull request needs to merge. List in `trustedAuthors` only people whose code may run on your device.
2. Sign the `account` from that file in to `gh`, beside your own, then make your own active again with `gh auth switch --user <your login>`. GitHub lets nobody approve their own pull request, so an Approve on yours needs a second account.
3. Install Node.js 22.18 or later and Git 2.36 or later, which the config script needs. Then call the `unattended` skill to check the config.

Then start the run from your checkout of the repository, here for pull request 12:

```bash
CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=3600000 claude -p "/review 12 --unattended" --permission-mode auto
```

With the plugin, the prompt is `/nonamer777-skills:review 12 --unattended`. In Git Bash, put `MSYS_NO_PATHCONV=1` before the command, since Git Bash otherwise turns `/review` into a Windows path.

- **Updating a branch:** `/update-branch 12 --unattended` merges the pull request's base into it and pushes, when `update-branch.actions` holds `push`. Start with that action alone: a run then pushes only a merge without conflicts that breaks no check that can run there, and only when that costs no approval. [The actions](skills/update-branch/references/unattended.md#the-actions) lists the others. It never updates a pull request with code of someone who is not in `trustedAuthors`. The account in `update-branch.account` pushes, which takes Git 2.46 or later. Sign it in to `gh` as in step 2 when it is not yet. Without that setting, the credentials of your Git remote decide who pushes, and your active `gh` account edits the description. The commit keeps the name and signing key of your Git config.
- **Cleaning up after a merge:** `/clean-up 12 --unattended` removes the merged pull request's worktrees and local branch, and updates the main checkout, when `clean-up.actions` holds `remove`. Start with that action alone, from the main checkout. [The actions](skills/clean-up/references/unattended.md#the-actions) lists the others. Uncommitted changes, unmerged commits, and ignored files that may be unique stay, with their worktree, and the report names them. It installs nothing when `trustedAuthors` misses an author of what the update brings in, such as `renovate[bot]`. The account in `clean-up.account` makes the writes on GitHub, and needs Git 2.46 or later to delete a branch there.
- **Background limit:** a review hands work to sub agents, which can run in the background, and so can the CI watch of `update-branch`, which takes up to 30 minutes. By default, `claude -p` [stops background work](https://code.claude.com/docs/en/headless#background-tasks-at-exit) 10 minutes after Claude's last turn, and discards its partial results. `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` sets that limit in milliseconds, here to one hour. `0` removes it, but a sub agent or a watch that hangs then keeps the run open.
- **Permissions:** nobody can answer a permission prompt in print mode. In [auto mode](https://code.claude.com/docs/en/permission-modes), a classifier checks the actions instead. It can still refuse one, such as an Approve on a pull request that Claude wrote: the run then keeps its draft and reports it. Do not use `bypassPermissions`, which skips that check: a review reads text that others wrote, and that text can try to steer it. The config and the permission mode are separate: the config says what the run may do on GitHub and whose code it may run, and the permission mode which tool calls Claude Code allows.
- **Result:** the last message is the report, which ends with `Status: done`, `Status: partial`, or `Status: blocked`. [The report](skills/unattended/SKILL.md#the-report) says what each one means.

## Layout

| Path                              | Purpose                                                                   |
|:----------------------------------|:--------------------------------------------------------------------------|
| `skills/<name>/SKILL.md`          | One skill: its trigger and its instructions, beside any script it runs    |
| `unreleased/<name>/SKILL.md`      | A skill held back from release, which no install reaches                  |
| `.claude-plugin/plugin.json`      | Claude Code plugin manifest                                               |
| `.claude-plugin/marketplace.json` | Marketplace that lists the plugin for `claude`                            |
| `scripts/`                        | The repository's checks, which [Checks](CONTRIBUTING.md#checks) describes |
| `.github/`                        | The CI workflow that runs those checks                                    |

`plugin.json` lists every skill and carries the plugin's version. Installed copies stay on that version until it changes.

## License

[MIT](LICENSE)
