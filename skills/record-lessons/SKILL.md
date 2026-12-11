---
name: record-lessons
description: "Lessons: rules that review feedback taught, kept per repository so the same feedback does not come back. Use when another skill reads or proposes lessons, or when the user asks to record one."
argument-hint: "[<lesson>]"
---

A **lesson** is a rule that review feedback, or a correction from the user, taught on one pull request, kept so later pull requests follow it. This skill says where lessons live, how they read, and where a new one goes. Other skills load it to read and propose lessons; the user calls it to record one directly.

## Where lessons live

Read every one of these that exists:

- `docs/agents/lessons.md` in the repository: committed lessons for that repository.
- `docs/agents/lessons.local.md` in the repository: personal lessons, kept out of commits. Read and write it in the main checkout, the first entry of `git worktree list`, since a worktree has no copy of an ignored file.
- `~/.agents/lessons/<owner>/<repo>.md`: lessons for a repository that accepts neither file.

## Format

Group lessons under area headings, such as Tests, Stories, Styles, or Docs. Write each as one bullet: an imperative rule, a short reason, and its sources, the pull requests whose review taught it. In an existing file, write sources the way its lessons already do, such as after a `Sources:` label or in code spans, which keep GitHub from cross-referencing each pull request. In a new file, write each source bare, as `<owner>/<repo>#<number>` outside a code span, and open the file with the title and intro below. When a lesson comes back, add the new source to its bullet.

```markdown
# Lessons

Rules that review feedback taught on earlier pull requests, for every change to this repository. A reviewer cites one as a Suggestion.

## Tests

- Cover the empty state of every list. Reviewers keep finding it untested. NoNamer777/skills#41, NoNamer777/skills#44
```

## Proposing a lesson

A correction teaches a lesson only when no written rule covers it yet. One that restates a rule of the agent instructions in effect, or of the guides they point to, is a **missed rule**: name that rule instead. One that corrects a rule a skill states, such as when to open a pull request as a draft, is friction of that skill: name it for `/improve-skills`.

Before proposing, read the lessons: a rule a lesson already holds adds a source to that bullet rather than a new one. Propose each lesson as a draft, with its area heading and the file it goes in, the first that fits. Run each option's check before you name its file.

1. `docs/agents/lessons.md`, when it is a rule a change to the repository must follow, and the repository has that file or the user approves adding it. The repository has it only when its default branch tracks it (`git cat-file -e "<remote>/<default branch>:docs/agents/lessons.md"`). An untracked copy holds personal lessons: offer to move them to the personal file. An approved lesson gets its own `docs:` commit on the pull request's branch. Word it like the repository's earlier lesson commits (`git log --format=%s -- docs/agents/lessons.md`), such as `docs: cite another source of the lesson on <topic>` for an added source.
2. `docs/agents/lessons.local.md`, when it is a personal preference or a lesson about how the agent works, such as how to test, review, or reach an environment, and `git check-ignore -q docs/agents/lessons.local.md` succeeds.
3. `~/.agents/lessons/<owner>/<repo>.md` otherwise.

When the repository has no `docs/agents/lessons.md`, its owner decides which file to propose for a rule a change to it must follow: `docs/agents/lessons.md` when `<owner>` is the user's own GitHub login (`gh api user --jq .login`), and a personal file when it is another user or an organization. Name the other file as the option, and ask the user to confirm which one to create. When one personal file already holds the repository's lessons, propose a personal lesson there rather than start the other.

When a source you add brings a lesson to five sources or more, suggest moving it into `AGENTS.md` or `CONTRIBUTING.md` in mandatory wording, as [Citing a lesson](#citing-a-lesson) describes, in a change of its own.

Write a lesson only once the user approves it. Done when each approved lesson is committed or written to its file.

## Recording a lesson directly

When the user calls this skill, take the rule from the argument, or ask for it, and ask for the pull request that taught it when they name none. Propose it as [Proposing a lesson](#proposing-a-lesson) describes. For a repository lesson, ask which branch takes its commit: the open pull request it belongs to, or a new `docs/<slug>` branch and pull request of its own.

## Citing a lesson

A lesson is a Suggestion when a reviewer cites it, and the review comment quotes the lesson and names its sources. It becomes Blocking only by moving into `AGENTS.md` or `CONTRIBUTING.md` in mandatory wording.
