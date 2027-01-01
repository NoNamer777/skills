---
name: unattended
description: "Unattended runs: the config that says what a skill may do in a repository without asking. Use when another skill runs with `--unattended`, or when the user asks to write or check that config."
argument-hint: "[[<host>/]<owner>/<repo>]"
---

An **unattended run** is a skill run that asks the user nothing. The **config** is the user's approval for it, given beforehand: it says, per repository, what the run may do. A run that the config does not cover is **blocked**: it changes nothing, and reports the reason.

## Reading the config

Run the script beside this file, which needs Node.js 22.18 or later:

```bash
node <skill folder>/config.ts --repo [<host>/]<owner>/<repo>
```

`<owner>/<repo>` is the repository the run acts on, such as the one a pull request targets. Put `<host>/` before it when the repository is on another host than `github.com`, since the script otherwise takes the entry of the `github.com` repository with that name.

On exit code 0, it prints the settings that apply: the key of the `entry` they come from, and each setting below, with an empty list for each one the entry leaves out. Take the settings from this output only, and never from the config file, whose other entries do not apply. On any other exit code, the run is blocked, and the error output says why. Exit code 0 without printed settings blocks the run too: the script did not start its work.

## The config

The config is `~/.agents/skills-config.json`. Only the user decides what it allows: write or change it only when they ask, and show them the result first.

```json
{
    "$schema": "https://raw.githubusercontent.com/NoNamer777/skills/main/skills/unattended/config.schema.json",
    "repositories": {
        "octo-org/*": {
            "account": "octo-reviewer",
            "trustedAuthors": ["octocat"],
            "review": {
                "verdicts": ["approve", "comment", "request-changes"],
                "actions": ["resolve-thread", "rerun-checks", "create-issue"]
            }
        }
    }
}
```

Each key under `repositories` is `[<host>/]<owner>/<repo>`, or `[<host>/]<owner>/*` for every repository of that owner, in any letter case, and without the `.git` of a clone URL. Without a host, it means `github.com`. A repository's own entry replaces the one of its owner as a whole, so it takes over none of its settings. Two keys that name the same repositories in different spellings, such as `octo-org/*` and `github.com/Octo-Org/*`, block every run, and so does a key repeated in the same object.

| Setting           | What it holds                                                               | When left out         |
|:------------------|:----------------------------------------------------------------------------|:----------------------|
| `account`         | The account that posts                                                      | The config is invalid |
| `trustedAuthors`  | The authors whose code a run may execute. An app's login ends in `[bot]`.   | Trusts nobody         |
| `review.verdicts` | The verdicts `review` may post: `approve`, `comment`, and `request-changes` | Allows none           |
| `review.actions`  | What else `review` may do: `resolve-thread`, `rerun-checks`, `create-issue` | Allows none           |

[`config.schema.json`](config.schema.json) holds the exact rules. An unknown field or value anywhere in the file blocks every run, so a typo never passes for a setting that was left out.

## Checking the config directly

When the user calls this skill, take the repository from the argument, or else the current one: its host and name from the URL that `gh repo view --json url --jq .url` prints. When that command fails, report its error and ask for the repository. Run the script, then report which entry applies and what it allows, or why a run there is blocked. No skill takes `--unattended` yet, so say that the config has no effect until one does.
