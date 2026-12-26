---
name: improve-skills
description: "Record where this session's skills fell short in an inbox per skill repository, or apply that inbox to the repository with `apply`."
argument-hint: "[apply]"
disable-model-invocation: true
---

Turn sessions into improvements to the skills they used, in two runs. Recording runs at the end of a session that used skills: it finds the **friction** each skill caused and writes it to an **inbox**, so the session can be archived without losing it. Applying runs later, in the checkout of the skill repository: it turns the inbox into pull requests. With the argument `apply`, follow [APPLY.md](APPLY.md) instead of the steps below.

The rules below are defaults. Where the agent instructions in effect (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` in the repository or a workspace above it, and the guides they point to) say how to draft or where to keep notes, follow them rather than these steps.

## The inbox

Each skill repository has one inbox, `skill-feedback/<owner>/<repo>.md`, shared by every session and every repository the skills ran in. It lives in the notes folder that the agent instructions in effect give the skill repository's owner, such as `<org>/.notes/` in a workspace with one folder per owner, and in `~/.agents/` when they give none. Each entry is one finding:

```markdown
## implement: plan step skips the slice plan for a request

- Status: open
- Seen: 2026-12-06 in NoNamer777/skills, at 1b9d499, session 5f0c2e8a-41b7-4d3e-9a6f-2c8e1b7d4a90
- Evidence: The user had to ask for the slice plan; step 3 names it only for an issue.
- Change: Name the slice plan for requests in step 3 too.
```

- **Heading**: the skill's name and the finding, in a few words.
- **Status**: `open`, `applied <pull request URL>`, or `rejected: <reason>`.
- **Seen**: the date, the repository the skill ran in, the installed commit or version, and the session: `${CLAUDE_SESSION_ID}`, or the identifier your agent gives the session when that reads as a literal placeholder. Add a `Seen` line each time the finding comes back in another session, so recurring findings stand out.
- **Evidence**: what the skill says, or leaves unsaid, and what happened in the session because of it. Quote the skill's line when one is to blame.
- **Change**: the edit you propose, as a rule the skill could state.

Leave out the names, links, and content of work the session handled: the evidence describes what the skill did, which holds in any repository.

## The span

A run covers the **span**: the part of the session since the last recording run in it, or since its start when none ran. Find that run in the conversation, or, after a compaction, by the inbox entries whose `Seen` lines carry this session. When a compaction falls inside the span, read what it replaced from the session's transcript, when your agent keeps one. Only without a transcript does the summary stand in for it: walk it like the rest, and say in the report which part of the span only a summary covered, since its details are lost.

## 1. Find the skills

List each skill loaded in the span, whether the user typed its name or another skill or the agent invoked it. This skill counts too, when an earlier run of it caused friction in the span. Find where each came from:

- Installed with skills.sh: `~/.agents/.skill-lock.json` gives its `source` (`<owner>/<repo>`), its `skillPath`, and the installed `commit`. When its `updatedAt` falls after the skill ran in the span, the skill was reinstalled since: take as the installed commit the last commit on the default branch to change the skill's folder before it ran, from a clone of the source (`git log --first-parent -1 --format=%H --until=<time> origin/<default branch> -- <the folder of skillPath>`). Before you read it, fetch that branch in the clone (`git fetch origin "+refs/heads/<default branch>:refs/remotes/origin/<default branch>"`), since the clone can be behind. When the fetch fails, take the commit from what the clone holds, and say in the report that it can be an old one, with the error. When the clone has no `origin/<default branch>` either, name the commit as unknown in the `Seen` line. Take the time it ran from the session's transcript, such as the timestamp of the turn that loaded the skill, and ask the user when you find none.
- Installed as a Claude Code plugin: the plugin's repository and the `version` in its installed `.claude-plugin/plugin.json`.
- Installed under an earlier name, which neither lists: find the rename in a clone of each listed source (`git log --diff-filter=R --name-status -- <the folder that holds its skills>`). Record its findings under the current name, and add `installed as <old name>` to the `Seen` line.

Skip a skill with no source repository, such as a built-in or a local one, and one whose source the user does not own: its owner is neither the user's GitHub login (`gh api user --jq .login`) nor an owner the agent instructions in effect name as theirs. Name each skipped skill in the report.

Done when each skill has a source repository and an installed commit or version, or is named as skipped.

## 2. Find the friction

Walk the span, and for each skill, look for friction it caused:

- A correction from the user to something the skill prescribed, or to something it left to the agent.
- A step the agent misread, skipped, or had to work out, where one line in the skill would have settled it.
- A rule that contradicted the agent instructions in effect, another skill, or itself.
- A command, path, or tool the skill names that failed or no longer exists.
- Work the skill made the agent do that the user did not want, or redo.

Attribute each to the skill only when the skill could have prevented it. Friction from the task, the repository, or the tools belongs to them; name it in the report rather than the inbox.

Done when each correction the user made in the span is either a finding or named in the report with the reason it is not the skill's.

## 3. Check against the inbox and the source

Read the inbox of each source repository. A finding an entry already holds adds a `Seen` line to it, unless the entry has one for this session already. A finding that matches a `rejected` entry goes into the report with that entry's reason, and back into the inbox only when the session adds evidence the reason did not weigh.

When the source has moved past the installed commit or version, read the skill as it is on the default branch (`gh api repos/<owner>/<repo>/contents/<skillPath> -H "Accept: application/vnd.github.raw"`). Drop each finding the current skill already settles, and name it in the report.

Done when each finding is a new entry, a `Seen` line, or named in the report with the reason it was dropped.

## 4. Draft and write

Present the new entries and `Seen` lines, grouped by inbox, and wait for approval. A correction to these drafts is friction of this skill: when a line of this file could have prevented it, add an `improve-skills` entry to the next round of drafts. Write what the user approves, creating the inbox and its folders when they do not exist yet.

Report each inbox you wrote, with its open entries counted per skill, the friction you left out of it, and each installed commit that can be an old one or is unknown, with the error of the fetch that failed. Suggest running `/improve-skills apply` in the skill repository's checkout once the open entries are worth a pull request.
