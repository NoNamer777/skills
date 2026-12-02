---
name: implementing-issue
description: "Implement a GitHub issue, from picking it up to an open draft pull request, guided by lessons from earlier review feedback."
argument-hint: "[<number> | <url> | <owner>/<repo>#<number>]"
disable-model-invocation: true
---

Implement one issue, from picking it up to an open draft pull request. Along the way, apply the **lessons**: rules that review feedback on earlier pull requests taught, so the same feedback does not come back.

The rules below are defaults. Where the agent instructions in effect (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` in the repository or a workspace above it, and the guides they point to) say how to pick up an issue, slice work, branch, commit, or open a pull request, follow them rather than these steps.

## Lessons

### Where lessons live

Read every one of these that exists:

- `docs/agents/lessons.md` in the repository: committed lessons for that repository.
- `docs/agents/lessons.local.md` in the repository: personal lessons, kept out of commits. Read and write it in the main checkout, the first entry of `git worktree list`, since a worktree has no copy of an ignored file.
- `~/.agents/lessons/<owner>/<repo>.md`: lessons for a repository that accepts neither file.

### Format

Group lessons under area headings, such as Tests, Stories, Styles, or Docs. Write each as one bullet: an imperative rule, a short reason, and its sources, the pull requests whose review taught it, as `<owner>/<repo>#<number>`. When a lesson comes back, add the new source to its bullet.

### New lessons

Through the run, note each correction the user makes to your plan, your change, or your drafts. In step 6, propose each as a lesson in the format above, with where it goes, the first that fits:

1. `docs/agents/lessons.md`, when it is a rule for the repository rather than a personal preference, and the repository has that file or the user approves adding it. An approved lesson gets its own `docs:` commit on the pull request's branch.
2. `docs/agents/lessons.local.md`, when it is a personal preference and `git check-ignore -q docs/agents/lessons.local.md` succeeds.
3. `~/.agents/lessons/<owner>/<repo>.md` otherwise.

A lesson is a Suggestion when a reviewer cites it. It becomes Blocking only by moving into `AGENTS.md` or `CONTRIBUTING.md` in mandatory wording.

## 1. Pick up the issue

Read `<owner>`, `<repo>`, and `<number>` from the argument: a number belongs to the current repository (`gh repo view --json owner,name`), and a URL or `<owner>/<repo>#<number>` names its own. With no argument, ask which issue.

```bash
gh issue view <number> -R <owner>/<repo> --json state,title,body,assignees,labels,comments,url
```

Stop and say so when the issue is closed. Ask before taking an issue assigned to someone else. Pick it up as the issue process in effect says; by default, assign it to the account that commits the work.

## 2. Read the issue

Read the issue's body and comments, its acceptance criteria, its parent and linked issues, the documents it links, the agent instructions, and the lessons. Then size the work: when it needs more than one pull request, cut a slice plan as the instructions in effect say. This run implements the first slice that has not merged yet; later runs pick up the next.

Done when you can name each acceptance criterion this run meets and each lesson that bears on the change.

## 3. Plan

Present a short plan: the approach, the files to change, the tests to add, and the lessons that apply. For a sliced issue, add the slice plan and the slice this run implements. Make the first edit only once the user approves the plan.

## 4. Make the change

Create the branch or worktree as the instructions in effect say; by default, a `<type>/<slug>` branch off the latest default branch. Make the change, with tests for its new logic, and run the checks the repository's CI runs, through its own scripts.

Done when every check passes, or each failure also fails on the default branch and you can show it.

## 5. Check the change

Before you draft anything, check the diff against each lesson that bears on it, and against three clauses of the Blocking definition in step 4 of the `reviewing-changes` skill: a linked issue the change misses or contradicts, new logic without meaningful tests, and documentation the change makes stale.

Done when each lesson and clause is met, or its gap is written down for the pull request's description.

## 6. Draft

Draft the commits and the pull request as the instructions in effect say, and the proposed lessons from [New lessons](#new-lessons). By default, the description says what changed and why, how it was tested, and ends with `Closes #<number>`, or `Refs: #<number>` for a slice that leaves the issue open.

Present the drafts and wait for approval. Commit what the user approves, the approved repository lessons included, and write each approved local or fallback lesson to its file.

## 7. Open the draft pull request

Push the branch and open the pull request as a draft. In the Claude desktop app, bind it to the session with the `ccd_pr` tools.

Report the pull request's URL, the checks you ran, the lessons you added, and the slices still to come. Suggest reviewing it with `/reviewing-changes`.

A correction after the pull request opens becomes a lesson the same way: propose it, and once approved, push its commit and update the description to cover it.
