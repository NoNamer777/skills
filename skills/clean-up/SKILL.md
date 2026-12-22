---
name: clean-up
description: "Clean up after a GitHub pull request merges: remove its worktree and branch, and bring the main checkout up to date."
argument-hint: "[<number> | <url> | <owner>/<repo>#<number>]..."
disable-model-invocation: true
---

Clean up the local work of a merged pull request: its worktree, its branch, and the main checkout. Cleanup removes only what the merge made redundant; work that exists nowhere else stays, and the user decides about it.

The rules below are defaults. Where the agent instructions in effect (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` in the repository or a workspace above it, and the guides they point to) say how to remove worktrees or what to run after a merge, follow them rather than these steps.

## 1. Confirm the merge

Read `<owner>`, `<repo>`, and `<number>` from the argument: a number belongs to the current repository (`gh repo view --json owner,name`), and a URL or `<owner>/<repo>#<number>` names its own. With no argument, take the pull request of the current branch from `gh pr view --json number,url`. The argument may name several pull requests. Each counts as picked: run steps 1 to 3 for each, walking a stack they share once, step 4 once after the last, step 5 for each, step 6 once per distinct linked issue, except its test plan and notes checks, which run for each, linked issue or not, and steps 7 and 8 once. When one is open, or closed without a merge, report it as below and go on with the rest. When they belong to more than one repository, clean up only those of the current one, and name the rest for a run in their own repository's checkout, since steps 2 to 4 and 7 work in this checkout.

```bash
gh pr view <number> -R <owner>/<repo> --json author,state,mergedAt,url,body,baseRefName,headRefName,headRefOid,closingIssuesReferences
```

Go on when `state` is `MERGED`. When it is `OPEN`, stop and say so. When it is `CLOSED` without a merge, the branch may hold work that exists nowhere else: say so, and remove nothing until the user confirms. When the pull request belongs to a stack, clean up the stack as [Stacks](#stacks) describes.

## 2. Find the worktree and the branch

Find the worktree that holds `headRefName` in `git worktree list --porcelain`, and the local branch in `git branch --list <headRefName>`. Either may be missing; skip what is.

Also find what the `review` skill left behind for the pull request: its state file, `review-<repo>-<number>.md`, in the folder the agent instructions name for notes or else in the git common dir (`git rev-parse --git-common-dir`), and its worktree. That worktree is detached, so it does not show under `headRefName`: take the path the state file records, else a worktree the porcelain list shows `detached` at `headRefOid`. Check and remove it like the head branch's worktree below; its tip is part of what merged when it equals `headRefOid` or is an ancestor of it.

Check that the worktree holds nothing the merge left behind: `git -C <path> status --porcelain` prints nothing, and the branch's tip is part of what merged. That holds when `git merge-base --is-ancestor <headRefName> <remote>/<default branch>` succeeds after a `git fetch --prune <remote>`, or when `git rev-parse <headRefName>` equals `headRefOid`, as after a squash or rebase merge. A branch or review worktree with a clean tree also counts as merged when `git cherry <remote>/<default branch> <tip>` prints no `+` line and `git rev-list --merges <remote>/<default branch>..<tip>` prints nothing, as after its remote was rebased before the merge. `git cherry` skips merge commits, so a merge beyond the default branch, such as an unpushed merge of the base, may hold work that exists nowhere else. Check against the default branch (`gh repo view <owner>/<repo> --json defaultBranchRef --jq .defaultBranchRef.name`) rather than `baseRefName`, since a stacked base branch is often deleted once it merges, and the check errors without it. When `baseRefName` is not the default branch and the first check fails, the pull request merged into `<baseRefName>` only: report that its work has not reached the default branch yet. When `<baseRefName>` is gone from the remote too, that work may exist nowhere else: ask before going on. When the tree is not clean or the tip is not part of what merged, list what would be lost, the changed files or `git log --oneline <headRefOid>..<headRefName>`, and ask before going on.

Then check that nothing else uses the worktree: `git worktree list` still lists it, and `pgrep -fl <path>` finds no process in it, another session's included. Where `pgrep` is missing, as in Git Bash on Windows, run `powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object CommandLine -like '*<parent>?<folder>*' | Select-Object ProcessId, CommandLine"`, with the path's last two folders. The `?` matches either slash, since a process started from Git Bash can hold the path with forward slashes. Ignore the lines for the check itself and the shell that runs it. When a process runs there, name it and leave the worktree, unless it is a `git worktree remove` of that path or a loop that removes it, such as another session's clean-up of the same stack: wait for it to end, then check again what is left. When the only processes left are a task runner's daemon that serves that worktree alone, such as the Nx daemon, and the workers it started, they hold no work: stop the daemon with the tool's own command in that worktree (`npx nx daemon --stop`), through the invocation that resolves the repository's pinned versions, such as `mise exec --`. Say so, run the process check again, and go on once it finds none.

When `git -C <path> status --porcelain` lists only deletions, a removal may still be running there, from this session or another. Check for a process in the worktree as above, wait a few seconds, and check the status again rather than ask. Also list the ignored files (`git -C <path> status --ignored --porcelain`) and name each ignored folder other than a dependency folder, such as downloaded browser binaries or a local `.env`, since removing the worktree deletes them. Ask before going on when one may hold something that exists nowhere else.

## 3. Remove the worktree and the branch

From the main checkout, since a worktree cannot remove the folder you stand in:

```bash
git worktree remove <path>
```

Run it in the background and wait for it to finish, since a worktree with its own dependency folder, such as `node_modules`, can take minutes to remove. Remove only a clean worktree: when git refuses because of uncommitted or untracked files, report it and leave the worktree, rather than pass `--force`.

When the session's working directory is a worktree to remove, move the session to the main checkout first where the host allows it, then remove the worktree and delete its branch as this step describes. The Claude desktop app's `change_directory` tool moves the session only when the turn ends, so end the turn right after it by asking the user to go on, and remove the worktree in the next one. Where the host cannot move the session, or the user declines the move, leave the worktree and its branch, and tell the user to run `git worktree remove <path>` and `git branch -d <headRefName>` (`-D` after a squash or rebase merge) from the main checkout once the session ends.

Before deleting the branch, update the main checkout as step 4 describes. `git branch -d` checks the branch against the checked-out branch, so against a stale default branch it refuses even after an ordinary merge. The `--prune` of step 2's fetch has already dropped the branch's remote-tracking ref, which `-d` would otherwise warn about. Then:

```bash
git branch -d <headRefName>
```

When `git branch -d` still refuses a branch step 2 found merged, delete it with `git branch -D <headRefName>` and say why: it refuses after a squash or rebase merge, after a rebase of its remote, or while the main checkout is busy. Run `git worktree prune` when the worktree folder was already gone.

Before you remove the review's state file, report from it what the review leaves open, as the review's step 8 does: each Suggestion and Nit never offered, each follow-up never offered, and the commits pushed after the last reviewed head. The **reviewed commit** is the latest review's commit (`commit.oid` in `gh pr view --json reviews`), or the head the state file's latest round records when that head descends from it, since a round that posts nothing records the head it checked.

The state file's head for the posted round can be a copy of `commit.oid` on another base. When the two differ, fetch `commit.oid`. When neither descends from the other, compare their patches:

```bash
git fetch <remote> <commit.oid>
git rev-list --count <base>..<state file head>
git range-diff <base>..<state file head> <commit.oid>~<n>..<commit.oid>
```

`<base>` is the base commit the state file records for that round, and `<n>` is the count the second command prints. The two are copies when `git range-diff` marks every commit `=` and `git rev-list --merges` prints nothing for either range, since `git range-diff` skips merges. The state file's head then takes the place of `commit.oid`, also when you check whether the latest round's head descends from it: say so. Otherwise, or when a command fails, take `commit.oid`, with the base it sits on.

List the commits after the reviewed commit (`git log --oneline --first-parent <reviewed commit>..<headRefOid>`), and name each merge of the base among them as a base update. When the reviewed commit is no ancestor of `headRefOid` (`git merge-base --is-ancestor <reviewed commit> <headRefOid>` fails), the head was rewritten after the review: say so, and compare the two as `review`'s re-review "After a rebase" describes. Read the replies on the threads the posting login opened. Check each claimed fix against the merged code, and report each declined point with its reason. A thread with no reply counts as open: check its point against the merged code too, and report whether it still holds. Offer to resolve the settled threads, and to file one follow-up issue for the unanswered points that still hold and the claimed fixes that do not, in the tracker the agent instructions name, since the pull request can no longer take them. When a point was declined or applied differently for a reason that holds beyond this pull request, propose it through `record-lessons`, which picks its file. Word it as a rule for the change when it fits one, such as what a description may claim, and otherwise as what to check before raising that kind of point. Then remove the state file once its worktree is gone or there was none, and the observations file beside it (`review-<repo>-<number>-observations.md`) once you have named each observation never filed, and say so.

Done when the worktree and the branch are gone, or the reason each stays is reported.

## 4. Update the main checkout

Skip what step 3 already ran. When the main checkout is on the default branch with a clean tree, fast-forward it (`git pull --ff-only`). Then install from the lockfile in frozen mode (`pnpm install --frozen-lockfile`, `npm ci`) when the lockfile is newer than the install's own record (`node_modules/.pnpm/lock.yaml` for pnpm, `node_modules/.package-lock.json` for npm) or the record is missing, whoever pulled, since another session may have pulled first.

When it is on another branch or has uncommitted changes, it is busy: leave it as it is, and tell the user what to run once it is free. When an install changes the lockfile, report the drift and what would settle it, and leave the stash to the user.

## 5. Run the post-merge steps

Run the steps the agent instructions, and the guides they point to for merges and for issues, name for after a merge, such as tagging a release or unassigning a closed issue, in the order they give. Ask before any step that writes outside the local checkout, such as pushing a tag or publishing a release, unless the instructions already make it part of every merge.

## 6. Check the linked issues, test plan, and notes

Read the issues the pull request ships: `closingIssuesReferences`, the `Refs:` lines of its description and commits, and the tracker key in its title or branch name. A key or number the description cites only as background, such as an earlier issue or a test case's ID, is no linked issue. A merge closes only a GitHub issue the pull request closes with a keyword, so a Jira issue, or a GitHub issue the pull request only refers to, stays open. Read each closed issue's parent too, and include it when every sub-issue of it is closed.

Report each one's state and its acceptance criteria not yet met: the unticked boxes, or, when the criteria are plain bullets, each one checked against the default branch where the code can show it, as met, not met, or not checkable from the code. For each one, open or closed, that is the user's own (assigned to the user or opened by them), offer to tick each unticked box whose criterion the default branch now meets, or the same update through the tracker's tools; on anyone else's, report the met criteria and leave the ticks to its assignee. Read each one's description too, for claims the merge makes stale, such as a pull request named as a draft, a stack order, or a merge still to come. On the user's own issues, draft that edit in the same offer as the ticks; on anyone else's, report it. When one is still open and its criteria are all met, offer to close it only when it is the user's own; otherwise report it and leave it to its assignee. When its unmet criteria can only be checked after a later event, such as the next release, say so per criterion. On the user's own issues, offer two options: the transition its workflow gives work awaiting testing, which leaves the issue open, or a drafted comment that names each such criterion and the event that checks it, and closing the issue once that comment posts. Before you offer to close or transition an issue, list the open pull requests that still cite it. For a GitHub issue, read its cross-references, since a search for its number also matches other numbers that hold those digits: `gh api repos/<owner>/<repo>/issues/<number>/timeline --paginate --jq '.[] | select(.event == "cross-referenced") | .source.issue | select(.pull_request and .state == "open") | .html_url'`. For a tracker key, search every repository of the owner, since a companion pull request in another one may cite it: `gh search prs <key> --owner <owner> --state open`. Report each, naming first any that cites no other open issue, so it can move before the issue closes. For a tracker issue, read its available transitions through the tracker's tools, and offer the one its workflow gives a merged change, which closes it only when the workflow ends there.

Read the merged pull request's own test plan too. Check each unticked item the merge makes checkable, such as a workflow that runs only from the default branch, by reading what already ran, such as that workflow's runs there. Ask before any run that writes outside the local checkout, such as dispatching that workflow. When the user opened the pull request (`author.login` equals `gh api user --jq .login`), offer its tick with what showed it, naming what the check could not cover; on anyone else's, report it. Report each item left unticked with the reason.

Search the notes folder the agent instructions name for the pull request's `#<number>`, its branch, and its linked issues (`#<number>` or the tracker key), leaving out the review's state and observations files (`review-<repo>-*.md`), which step 3 already handled. Report each note that still describes the work as open, and offer to update it. When such a passage names other pull requests or issues, read their state too, and make the one update cover each that has since merged or closed. Each offer in this step waits for the user's yes.

## 7. Offer a sweep

List the repository's other worktrees (`git worktree list --porcelain`) and local branches, and find each one's pull request. A branch's comes from `gh pr list -R <owner>/<repo> --state all --head <branch> --json number,state`. A detached worktree's comes from the review state file that records its path. Without one, search for its commit (`gh pr list -R <owner>/<repo> --state all --search <sha> --json number,state,headRefOid`), and take a match only when its `headRefOid` equals the worktree's HEAD. Then search for a head branch named after the folder: `gh pr list -R <owner>/<repo> --state all --limit 1000 --json number,state,headRefName --jq '.[] | select(.headRefName == "<folder>" or (.headRefName | endswith("/<folder>")))'`.

Run step 2's tree check (`git -C <path> status --porcelain`) on each worktree before you offer it or its branch. Leave out each one with changes, and name it with its changed files as work that exists nowhere else.

Offer to clean up each one whose pull request merged or closed, each branch with no pull request and no commits beyond the default branch (`git log --oneline <remote>/<default branch>..<branch>` prints nothing), and each detached worktree that no state file records and whose HEAD is on the default branch (`git merge-base --is-ancestor HEAD <remote>/<default branch>`). Name each other detached worktree as a review checkout of an open pull request, which the review's step 8 removes. Offer too the review state and observations files whose pull request merged or closed and that no worktree uses, and say that observations hold findings never filed. Leave out the repository's check map (`review-<repo>-checks.md`), which every review shares. List the offers by number, and say that each may belong to a session of its own. Clean up each one the user picks as steps 2 and 3 describe, and leave the rest. Leave out the main checkout and every worktree that runs a process step 2 does not stop.

## 8. Report

Report what was removed and what stays, with the reason each stays; each daemon stopped; the session's move to the main checkout; the main checkout's state; each linked issue's state, with the boxes ticked, the edits and comments made, and the open pull requests that still cite it; the test plan items ticked, and each left unticked with the reason; the follow-up issue filed; the notes updated; and the post-merge steps run or left to the user.

## Stacks

A pull request belongs to a **stack** when its base is not the default branch, or when another pull request is based on its head (`gh pr list -R <owner>/<repo> --state all --base <headRefName> --json number,state,headRefName`). Once a stacked base merges and its branch is deleted, GitHub retargets each open pull request above it, so also look for local branches built on the merged head: `git branch --contains <headRefOid>`. After a squash merge, such a branch still carries the squashed commits.

Walk down through the pull request of each base branch and up through each pull request based on a head, to both ends of the stack. A pull request above a merged head may already be retargeted to the default branch, so also find the open pull requests that contain that head: `gh pr list -R <owner>/<repo> --state open --search <headRefOid>`, or the remote branches `git branch -r --contains <headRefOid>` lists after the fetch. Clean up the named pull request as steps 2 and 3 describe. List the stack's other merged pull requests with what each left, and clean up only those the user picks, since each may belong to a session of its own. Run step 4 once, after the last. Leave each open pull request's worktree and branch in place: name it with its current base, say whether GitHub retargeted it, and suggest `/update-branch <number>`, which merges its new base into it. Name each local branch built on a merged head that has no open pull request, with its commits beyond the default branch, and leave it to the user.
