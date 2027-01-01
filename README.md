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

Each skill runs when you call it by name: `/<skill>` with skills.sh, or `/nonamer777-skills:<skill>` with the plugin. Two also run on their own: `record-lessons`, when another skill loads it, and `unattended`, when `review` loads it or you ask about its config. `record-lessons` takes the lesson to record, and `unattended` takes a repository, or the current one without an argument. The others take an optional number, URL, or `<owner>/<repo>#<number>`. `implement` also takes a description of the change in place of an issue; given neither, it works from the conversation, and asks you to describe the change when the conversation holds none. `improve-skills` takes `apply` to apply its inbox in place of recording to it. The rest take a pull request; without one, `review` reviews your local changes and the others take the current branch's pull request. `review` also takes `--unattended` beside a pull request: it then asks nothing, and reports its draft without posting it. That needs a [config](skills/unattended/SKILL.md#the-config) that covers the repository.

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
