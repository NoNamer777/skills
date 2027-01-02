# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.7.0] - 2027-01-02

### Added

- `clean-up` takes `--unattended`, as in `/clean-up 12 --unattended`, also with `claude -p`. The run asks nothing, does only what your config allows, and ends with `Status: done`, `Status: partial`, or `Status: blocked`. It is blocked, and changes nothing, without a config that covers the repository, without the `remove` action, or without the `unattended` skill. It is blocked too when the argument names no pull request and it cannot tell which one you mean, or when the name of the pull request's branch or base holds a character outside `[A-Za-z0-9._/@+#-]`. It removes nothing of a pull request that is open or that closed without a merge.
- `clean-up.actions` in the config says what such a run may do. `remove` removes the merged pull request's worktrees and local branch, and updates the main checkout. `delete-remote-branch` deletes the branch on GitHub, `resolve-thread` resolves review threads whose fix holds, and `create-issue` files the review points that still hold. `edit-issue` and `close-issue` act on your own issues, and `edit-pull-request` ticks the test plan of your own pull request. `post-merge` runs the steps after a merge that write outside the checkout. `stack` covers the stack's other merged pull requests, and `sweep` other worktrees and branches whose pull request merged. The run skips what the list leaves out, and reports it. A repository's committed config can only tighten the list, and the local file replaces it. Update the skills before you add `clean-up` to a config: 3.6.0 rejects it as an unknown field, which blocks every unattended run that reads the file.
- `clean-up.account` in the config names the account that edits, files issues, and deletes the remote branch. Without it, your active `gh` account does, and the credentials of your Git remote delete the branch. When its token cannot be read, and `gh` does not already act as that account, the run skips those writes and still cleans up the device. It skips only the deletion on a Git older than 2.46, or when your Git config rewrites the URL. Threads are resolved from the top-level `account`. When the repository's committed file names an account there that yours does not, every run in that repository is blocked, unless the local file settles it.
- An unattended `clean-up` leaves a worktree and its branch in place, and reports why, when it holds uncommitted changes, commits that did not merge, or an ignored file that may be unique. It does so too when a process runs or has its current folder there. An ignored file counts as unique unless it is in a dependency folder, in an output or cache that the repository's config or scripts name, or equal to the main checkout's copy. It also leaves the worktree it started in, and a branch that may not be the pull request's.
- An unattended `clean-up` runs no code of an author that `trustedAuthors` lacks. When the pull request, or a commit that the update of the main checkout brings in, has such an author, it updates that checkout with Git hooks off, and leaves the install and the repository's own tools to you. It does the same when the install there was out of date already.
- An unattended `clean-up` keeps the review state and observations files while they hold something you have not answered. It never tags or publishes a release, starts no workflow, edits none of your notes, and keeps the folder of checks that a test plan cites. It reports each, with its drafted text where there is one.

## [3.6.0] - 2027-01-02

### Added

- `update-branch` takes `--unattended`, as in `/update-branch 12 --unattended`, also with `claude -p`. The run asks nothing, pushes only what your config allows, and ends with `Status: done`, `Status: partial`, or `Status: blocked`. It merges in a detached worktree of its own, and leaves your checkouts and local branches alone. It is blocked, and changes nothing, without a config that covers the repository, without the `push` action, without the `unattended` skill, or when a branch name holds a character outside `[A-Za-z0-9._/@+#-]`. Such a name elsewhere in the stack ends the walk through the stack there, and the run reports it. Without the `stack` action, the run reports each other pull request of the stack that is behind its base, and ends with `Status: partial` when its push left one behind.
- `update-branch.actions` in the config says what such a run may do: `push` a merge that breaks no check that can run there, `resolve-conflict` where the history settles it, which also covers fixing what the merge broke, `drop-approval` when the push costs an approval or blocks the merge, `edit-pull-request` to untick and correct what the merge makes stale in the description, `rerun-checks` for a job in CI that failed for a one-off reason, and `stack` for the other pull requests of the stack. A run without `push` is blocked, and so is one without `drop-approval` when the push has such a cost, or may have it under classic branch protection, whose rules the run does not read. Without another one, the run skips that work and reports it, and leaves the branch unpushed when it meets a conflict or a broken check. A repository's committed config can only tighten the list, and the local file replaces it. Update the skills before you add `update-branch` to a config: 3.5.0 rejects it as an unknown field, which blocks unattended reviews too.
- `update-branch.account` in the config names the account that pushes, edits the description, and reruns jobs. Without it, the credentials of your Git remote decide who pushes, and your active `gh` account does the rest. With it, the run pushes over HTTPS with that account's token alone, also when your remote uses SSH or your Git config holds other credentials. It is then blocked when that token cannot be read, unless `gh` already acts as that account, as with a GitHub App's token in CI. It is blocked too when your Git config rewrites the URL, or on a Git older than 2.46. The merge commit keeps the name, email, and signing key of your Git config. When the repository's committed file names an account there that yours does not, every run in that repository is blocked, unless the local file settles it.
- An unattended `update-branch` leaves the branch unpushed when a conflict is not settled by the history, or when a check fails on the merge and not on the base alone. It does so too when the commit fails, when an edit to the description before the push fails, or when the pull request changed during the run. It keeps the worktree when it worked on a conflict or a fix there, or when Git refuses to remove it, and reports how to finish or drop it. With `CI=true`, the report leaves out private details, and a kept worktree is lost with the device. A later run leaves that worktree alone, and waits until you did either or the pull request has a new head. `clean-up` names it as unpushed work.
- An unattended `update-branch` is blocked when `trustedAuthors` does not hold the pull request's author, the owner of its fork, or the author of a commit in its head, or in its base when that is not the default branch.
- An unattended `update-branch` watches CI for at most 30 minutes after its push, and fixes no failure there. It reruns no test plan item, edits no documentation in the repository, and removes no workaround: it reports each with its drafted text.

## [3.5.0] - 2027-01-02

### Added

- `unattended`, a skill that holds the config for runs that ask you nothing, and the rules such a run follows. Your own config, `~/.agents/skills-config.json`, says per repository, or for all repositories of an owner, which account posts, whose code a run may execute, and which verdicts and actions `review` may take. What an entry leaves out is not allowed. A repository's own entry replaces its owner's as a whole. A key without a host means `github.com`, and so does one on a subdomain of it, such as `www.github.com`. Two keys that spell the same repositories differently, or a key repeated in the same object, block every run. Call the skill to check which entry applies to a repository, or why a run there is blocked: no entry covers it, the file is missing, unreadable, or invalid, or your home folder is not an absolute path. A JSON schema lets your editor check the file as you write it. This needs Node.js 22.18 or later.
- `unattended` also reads a config from the repository, `.agents/skills-config.json` on its default branch, through `gh`. It can only tighten your own: what either file leaves out is not allowed. When it names another account than yours, the run is blocked. So is a run when `gh` cannot read the repository, when GitHub returns the file only in part or as no text, when `.agents` there is a symlink or a submodule, which GitHub does not follow, or when GitHub knows the repository under another name. A repository without the file changes nothing.
- `unattended` then reads `.agents/skills-config.local.json` from the repository's main checkout, also when it runs from a worktree. Each setting in that file replaces the one from the other two, and can loosen it. An account there settles a difference between the other two. The run is blocked when Git tracks the file, or tracks `.agents` as a symlink or a submodule, and when `.agents` is a Git repository of its own. So is a run whose local file is a symlink, or lies in an `.agents` that is one. When you check another repository than the current one, the skill asks whether this device has a checkout of it. A bare repository has no main checkout, so its local file is not read. A worktree does not find the main checkout when that one's Git folder lies elsewhere, as `git init --separate-git-dir` makes it. A checkout without a remote that names the repository blocks the run. This needs Git 2.36 or later.
- With `CI=true`, `unattended` applies only the repository's config, which must then name the account. The run is blocked without that file, and also when your own config exists on that device.
- A JSON schema for the repository's two files lets your editor check them. An invalid file blocks the run, and so does a symlink to a missing target. The output lists the files that applied.
- `review` takes `--unattended` beside a pull request, as in `/review 12 --unattended`, also with `claude -p`. The run asks nothing, posts only what your config allows, and ends with `Status: done`, `Status: partial`, or `Status: blocked`. Its last message holds the verdict, each drafted comment, what it skipped, and what is left to you. Without a pull request, without a config that covers the repository, or without the `unattended` skill, it is blocked and changes nothing. It works in a detached worktree of its own, which it keeps for the next round, and never in one you work in.
- An unattended `review` runs the code of a pull request only when `trustedAuthors` in your config holds its author, the owner of the fork it comes from, and the author of each of its commits. It reads any other code without running it: no install, build, test, or preview deployment, and with Git hooks off, for its sub agents too. When your Git config names a filter, diff, or merge driver that can run something from the checkout, it stops before it checks that code out. It checks the authors again before it moves to a new head.
- An unattended `review` posts the verdict it recommends when `review.verdicts` in your config holds it. Otherwise it posts a Comment that names that verdict, when your config allows `comment`, or keeps its draft and reports it. It finds the account in any letter case. It never approves the code of an author you do not trust. On a pull request that the posting account opened, GitHub takes only a Comment. When the head moves before the post, it checks the new commits and their authors first. It takes private details out before it posts, such as a local path or what your config holds. When it cannot read the account's token and `gh` does not already act as that account, it keeps the draft and says why. It does the same when GitHub refuses the review, after one more try with a refused comment moved to the summary. It posts no second Comment on the same commit that adds nothing to the last one. A later round posts the verdict that a Comment only named, once your config allows it, and an interactive `review` recommends it too, unless the posting account opened the pull request. New comments beside a verdict that still stands post as a Comment, or with that verdict again when your config allows only that. When it cannot write the hidden state, it posts the summary without it and reports that.
- An unattended `review` puts the Suggestions and Nits it left out in a collapsed block of the summary, and keeps them unanswered. The next interactive one offers each that still holds, whatever the reason it was left out.
- An unattended `review` posts no finding on a vulnerability that the change does not cause, as a comment, in the summary, or in the hidden state. It is in the run's report and, outside CI, in the state file. In CI, the report gives only how many there are. The next interactive `review` on that device offers it when it still holds, and warns that posting it makes the vulnerability public. It asks about a blocking one by name, and posts nothing until you answer. `clean-up` reports one you never answered. When such a finding blocks and cannot be worded without the vulnerability, no unattended review posts while it still holds, in a later round either.
- In CI, the report of an unattended `review` also leaves out private details, such as a local path, and says what kind it left out. It says that a later `review` of the same pull request does not look for the vulnerabilities again unless you ask for a full review.
- `review` reviews the whole change again when you ask for a full review of a pull request it reviewed before, also when nothing was pushed since.
- With `resolve-thread` in `review.actions`, an unattended `review` resolves the threads its account opened whose fix holds, and leaves the declined ones to you. With `create-issue`, it files an issue in the pull request's repository for each observation and follow-up, from your active `gh` account, unless an issue already tracks it. It only reports one that it could not verify, that describes a vulnerability or something private, or that belongs in another repository or tracker. Both actions also run when no review posted. An action that fails is reported, after one more try when GitHub gave no answer and it had not taken effect. Replies, comments on issues, labels, and workflow starts have no setting, so it skips and reports them.
- `clean-up` also reads the review state that an unattended `review` posted from the account in your config, when your agent instructions name another one. When that review ran on another device, `clean-up` and `review` say that the device can still hold findings marked as never to be posted.
- An unattended `review` does not wait for CI, and a failed or pending check in CI does not hold its verdict back. It runs none of CI's checks itself and looks into no failure there. The summary names those checks, and the workflows that did not run. An interactive `review` still holds Approve back for a failed or pending check.
- The next `review` of that pull request on the same device takes up the draft an unattended one left, its verdict and the comments that still hold. `clean-up` reports the ones left when the pull request has merged, and so does an interactive `review` when it finds the pull request no longer open. An unattended one only names the state file and worktree that are left, and what removes them.
- `record-lessons` keeps the lessons of an unattended run in the drafts file, marked as not yet approved, and a later run that can ask proposes them to you. One you decline stays there, marked, so that no unattended run proposes it again. In CI, or in a repository without a remote, they are only in the run's report.
- The README gives the command that starts an unattended `review` from a script, what to set up first, and the background limit and permission mode to start it with.

### Changed

- `clean-up` and `review` report a left-out Suggestion or Nit of a merged or closed pull request only when it still holds in the code. Before, they also listed one that the author had fixed.

### Removed

- `review` no longer offers to rerun checks in CI: the failed jobs of a flaky test, or a check that failed before a repository setting changed. It still names the failure, and the issue that tracks it.

## [3.4.1] - 2026-12-31

### Changed

- `review` posts from a separate review account by passing that account's token to each command that posts the review, replies as the reviewer, or resolves a thread. When your instructions give another way to read that token, such as for a GitHub App, `review` uses that. Before, it switched the active `gh` account and back, which also changed the account of every other session on the device. When the token cannot be read, `review` reports the error and waits for you, rather than post from your own account.

## [3.4.0] - 2026-12-31

### Added

- `clean-up` also reads the state that `review` keeps in the reviews it posts, so it reports what a review left open when that review ran on another device: the points still open, the comments left out that you never answered, and the commits pushed after it. It proposes no lesson you declined there. When this device has a state file too, the later review wins, and entries that only the file holds are kept. Follow-ups, unverified claims, and observations never post, so `clean-up` says that the other device can still hold those. This needs the `review` skill, version 3.3.0 or later, and Node.js 22.18 or later. When the state cannot be read, `clean-up` says why and goes on without it.
- `review` reads that state too before it removes the state file of a pull request that is no longer open.
- `clean-up` and `review` report each open point that no review thread holds, such as one from a summary, when it still holds in the code. `review` lists one as not checked when it cannot fetch the head.

### Fixed

- A re-review keeps your answer to a left-out comment when only the state file on this device holds it. The step did not say so when a later review from another device held the same comment without an answer, so `review` could offer it again.

## [3.3.0] - 2026-12-31

### Added

- `review` keeps the state of a review in each review it posts, as an encoded HTML comment at the end of the summary, which GitHub does not show. A re-review on another device then starts from the earlier rounds: their commits, the points raised and dropped, the comments left out, and the gaps and lessons you settled. Anyone who can read the pull request can decode it, so it leaves out drafted comments that did not post, your own words, observations, local paths, and commands, and `review` lists with each draft what it adds. An entry you ask to leave out stays out in later rounds on the same device. When the summary and the state are too long for GitHub, `review` shortens and then drops settled points, and tells you which. A round that posts nothing still stays on its device.
- A re-review reads that state from the reviews of the account that posts, and checks each outcome against the code. It skips, and names, a state that another account edited or that it cannot read. When the state file on the device is older, it brings that file up to date. This needs Node.js 22.18 or later. When the state cannot be written, `review` asks whether to post without it, and when it cannot be read, the re-review goes on without it.

### Changed

- `address-comments` leaves that state out of the feedback it reads, and counts your own comment review that holds nothing else as empty.
- `review`, `clean-up`, `update-branch`, and `address-comments` leave the text of reviews out of the commands that only need a review's verdict or commit.

## [3.2.39] - 2026-12-27

### Fixed

- `address-comments` rechecks the test plan of each stacked draft it rebases. It unticks each item whose run the rebase affects before it pushes the draft, reruns it after the push, and ticks it again naming the new commit. Where a rerun does not fit, it offers another option, such as narrowing the item. For an item the rebase does not affect, it keeps the tick, names the new version of a commit that the rebase replaced, and notes that the run was on the version before. It does the same for an affected item whose tick it keeps, such as a narrowed one. You approve these changes with the stack update, and the final report names them. Before, such an item could name a commit that the rebase replaced, or claim a run that left out the changes from the branch below.
- `address-comments` asks before it pushes a rebased draft when its test plan needs a change you did not approve, such as after a conflict. When the push fails, it puts the ticks back.
- `address-comments` reruns an item that its own Fix on such a draft unticked once, after the rebase. Before, it could rerun the item before the rebase, which then replaced the commit the item named. When it does not rebase the draft after all, it reruns the item on the pushed head, or leaves it unticked and says so when it cannot.

## [3.2.38] - 2026-12-26

### Fixed

- `review` cites an issue, a pull request, or a commit by its URL in text that lands outside its repository, in another one or in a tracker, such as a follow-up issue it offers to file. In another repository, it can also cite an issue or a pull request as `<owner>/<repo>#<number>`. Before, it did not say so, and a bare number or SHA there does not say which repository it belongs to.

## [3.2.37] - 2026-12-26

### Fixed

- `clean-up` keeps an ignored file that is in the way when it runs the steps your agent instructions, or a guide they point to, name for after a merge. It passes `--no-overwrite-ignore` to each `git switch`, `git checkout`, and `git merge --ff-only` there that moves an existing checkout, also when the instructions leave it out. In place of a `git pull`, which lacks that flag, it fetches and fast-forwards. Before, such a command could overwrite the file without a word.
- `clean-up` leaves a post-merge step undone when Git refuses it. It leaves to you a command there that can overwrite an ignored file and lacks the flag or can ignore it, such as `git reset --hard` or a `git merge` without `--ff-only`, and each `git switch` or `git checkout` with `-f`. In both cases, it also leaves undone each later step that builds on it, such as tagging a release. Its report names each of these steps with the reason, such as the file in the way. Before, it did not say what to do.

## [3.2.36] - 2026-12-26

### Fixed

- `address-comments` says what happens when you decline a commit draft. It commits the drafts you approved, except those that build on a declined one, sets the edits of the others aside in a stash named after the branch, and runs the checks again on the commits it is about to push. Before, the edits stayed uncommitted in the worktree, and the next run stopped there. When you ask for a change instead, it makes the change, runs the checks, and asks again. For a draft it already committed, it puts the approved change, a new message included, into that commit before the push. When that fails, it leaves the draft out and pushes nothing from the branch.
- `address-comments` holds what waits for a draft it left out: the replies that would cite its commit, with their reactions and the resolving of their threads, the edits, comments, and issues that describe it, the Fixes that build on it, and the re-review request. It keeps the tick of a test plan item that only those drafts affect. When no commit is left, it skips the push and what depends on it, such as the stack update, and opens no new pull request. When some commits are left for a new pull request, it takes the drafts it left out of the title and description, and asks again before it opens it. An approved reword still goes ahead once the worktree is clean, with the reruns and the stack update it needs. Its final report names each draft it left out and why, the stash with its SHA, each held item, and each file that still keeps the worktree from being clean, and names a declined lesson as not recorded. Before, the report had no rule to name them.
- `address-comments` pushes nothing from a branch that already has the commit of a draft it left out, or on which the stash failed or saved nothing. It holds the rewords there and what waits for the push, opens no new pull request, and names in its final report the commits left unpushed, or the stash's error, any entry it saved, and the files.

## [3.2.35] - 2026-12-26

### Fixed

- `clean-up` finds what merged and updates the main checkout in a single-branch clone of another branch than the default one, before and after that branch is deleted on the remote. It fetches the default branch by name before it checks what merged and before it fast-forwards the main checkout, and asks the remote itself whether GitHub deleted the head branch. Before, the check failed, so it could ask about losing commits that had merged. It also left the main checkout without the merge, and could not tell whether the branch was gone.
- `clean-up` stops before it removes anything when it cannot fetch the default branch, and reports the error. When its first fetch fails, as in a single-branch clone whose branch is deleted, it still drops the remote-tracking branches that are gone, and reports the error unless a missing remote ref caused it. When it cannot ask the remote whether the head branch is gone, it says so and leaves that branch. Before, it did not say what to do.
- `improve-skills apply` brings the default branch up to date in such a clone too, also in a detached worktree, and creates the local default branch when the clone has none. When it cannot fetch the default branch, it stops and reports the error. Before, the update failed.
- `improve-skills` fetches the default branch of a skill's source before it works out which commit of a reinstalled skill ran. When that fetch fails, it takes the commit from what the clone holds, or records it as unknown, and says so in its report. Before, it could record an old commit.
- `record-lessons` fetches the default branch each time before it looks for committed lessons there. Before, it fetched only when the clone had no remote-tracking branch for it, so an old one could hide a lessons file. When the fetch fails, it goes by the one the clone holds, and says that it can be old.
- `address-comments` no longer runs a fetch that names no branch before it works on a pull request, which failed in a single-branch clone once its branch was deleted. For a new branch after the pull request merged or closed, it fetches the base by name. When the base branch is gone, it asks which branch to start from, and fetches that one by name. When that fetch fails, or the first one fails for another reason, it stops and reports the error.

## [3.2.34] - 2026-12-26

### Fixed

- `review`, `address-comments`, and `update-branch` name the pull request's repository when they rerun failed CI jobs. `review` also names it when its checks sub agent reads the pull request's checks and a job's log, and when a re-review reads the earlier reviews. So does `clean-up` when it reads the reviews, `implement` when it marks a pull request ready, and `record-lessons` when it checks out a fork's pull request. Before, these commands left the repository to `gh`, which could pick another one than the pull request's, such as in a clone of a fork.
- `review` and `clean-up` name the pull request when they read its reviews to find the reviewed commit, and `review` also when it reads whether its last verdict still stands. Before, that command named none, so `gh` took the current branch's pull request, which can be another one.

## [3.2.33] - 2026-12-26

### Fixed

- `clean-up` compares with the repository the pull request merged into, also in a clone of a fork, where `origin` names the fork. Before, it did not say which remote to use. With the fork's, it could ask about losing commits that had merged, leave the main checkout without the merge, and leave merged branches and worktrees out of its sweep. When several remotes name that repository, it takes `origin` if it is one of them, else the first listed.
- `clean-up` stops before it fetches or removes anything when no remote names the pull request's repository, or when GitHub cannot look that repository up. When no remote names it, it tells you which URL to add, or to run it from a checkout of that repository when this one is unrelated. It also names each lookup on GitHub that failed, with its error.
- `record-lessons` looks for committed lessons on the default branch of the repository the pull request targets, also in a clone of a fork. When none of the clone's remotes names that repository, it goes by the checkout alone, says so, and names the URL to add. It also names each lookup on GitHub that failed, with its error. Before, it did not say which remote to use, and could miss lessons that the fork lacked. When several remotes name that repository, it takes `origin` if it is one of them, else the first listed.
- `record-lessons` fetches the default branch when the clone has no remote-tracking branch for it, such as a single-branch clone of another branch. When that fetch fails, it goes by the checkout alone and says so. Before, it did not say what to do.
- `clean-up` and `record-lessons` also find the remote of a renamed or transferred repository, when the clone still has its old URL or you give its old name.
- `clean-up` searches a renamed or transferred repository under its new name when you give its old one. Before, GitHub's search found nothing under the old name and gave no error, so `clean-up` could miss a pull request without saying so. It also looks for the files that `review` and `address-comments` saved under the old name, when you give that name or the remote's URL still has it. When you give several pull requests, it compares their repositories by their new names, so one given by its old name is no longer left for another run.

## [3.2.32] - 2026-12-25

### Fixed

- `address-comments` checks for untracked files in the way, ignored or not, before it folds a fix into an unpushed commit. Before, it looked for ignored files only. Folding stashes your uncommitted edits, and when one of them was a `.gitignore` edit that had kept a file from being ignored, the fold could delete that file without a word.
- `address-comments` runs the same check before the hard reset that undoes a fold when your stashed edits conflict. Before, that reset could overwrite an untracked file without a word.
- `address-comments` deletes a file in the way of a fold once you say that it may be overwritten, since Git otherwise stops the fold at an untracked file. Its report names each file it deleted.

## [3.2.31] - 2026-12-25

### Fixed

- `update-branch` can confirm that it pulled the base in a single-branch clone of another branch. Before, it compared the base with a remote-tracking branch that such a clone lacks, and the check failed.
- `update-branch` and `address-comments` can check out a pull request's branch in a clone that does not fetch every branch, such as a single-branch clone or one made with `--depth`, when the branch belongs to the same repository and does not exist locally. Before, the checkout failed. When it ran through `gh pr checkout`, it could also leave the pull request's files staged and overwrite an ignored file. The new branch has no upstream, and the report says so.
- `address-comments` can fetch the full history of a shallow clone that tracks only a branch since deleted on the remote. Before, that fetch failed.
- `update-branch` reports what its checkout did, such as a worktree it added or a branch without an upstream, also when it stops before the push. Before, only a run that pushed reported it.

## [3.2.30] - 2026-12-25

### Fixed

- `review` no longer reports a rewritten head in a shallow clone when the head descends from the reviewed commit. It now fetches the full history of a shallow clone before it first reads it, and says so. Before, missing history could also make a local branch that was only behind look diverged, leave the review without a base commit, and make it list commits a later round had covered as not reviewed.
- `review` goes on when it cannot fetch the full history of a shallow clone, and tells you why the fetch failed. When it then cannot tell whether the head was rewritten, it says so, and compares the pull request's own files with the reviewed commit, where changes from the base can show too. It takes the base commit from GitHub, fetches it when the clone lacks it, and skips the checks that need one when it cannot get it. It tells its sub agents that the history is incomplete, and tries the full fetch again in the next round. For a local branch that looks diverged or ahead, it offers only a fresh worktree, not a reset, and stops without reviewing the head when you decline. When it cannot tell whether a later round that posted nothing came after the posted review, it takes the commit of the posted review, and says that commits the round covered can come up again.
- `review` takes the merge base of the reviewed commit when it compares a rewritten head and the state file records no base commit, and says so.
- `clean-up`, and `review` when it cleans up, fetch the full history of a shallow clone before they choose the reviewed commit, and say so. Before, they could miss a later round that posted nothing, and list the commits it covered as not reviewed. When that fetch fails and they cannot tell whether that round came later, they take the commit of the posted review, and say that commits the round covered can come up again.

## [3.2.29] - 2026-12-25

### Fixed

- `address-comments` no longer rebases a stacked draft that holds a merge commit when it updates the stack. Before, the rebase dropped the merge and each edit made in it by hand, copied the commits it had brought in onto the draft, and gave no error. It now plans `/update-branch` for you to run, as it does for reviewed pull requests, and checks for merges again before it rebases.
- `address-comments` plans that one `/update-branch` for the whole chain of pull requests when any of them has a review, holds a merge commit, or is no draft, or when it cannot check for merges. A chain is a pull request based directly on yours, with every one above it. Before, it still rebased the unreviewed drafts below or above a reviewed one, so you could have to resolve the same conflict twice. Its advice names the pull requests in each chain, how it is updated, and why. It also says when a chain keeps the old version of a commit you reword, and where the merge can then conflict. Right before it rebases a chain, it lists and checks the chain again. When that finds a review, a merge commit, a pull request that is no draft or that the plan did not list in that chain, or an error, it leaves the chain to `/update-branch`, and its report says what changed. When a draft planned for a rebase is no longer in its chain, such as one closed since, it leaves that draft as it was, holds each fix that waited for the rebase, and names the draft in its report.
- `address-comments` lists up to 1000 pull requests based on one branch when it looks for those stacked on yours. Before, it left out all but 30 without saying so.
- `address-comments` checks for merges only in a chain of drafts without reviews, since a review or a pull request that is no draft already decides the others. In a shallow clone, it fetches the full history before that check, and its advice says so.

## [3.2.28] - 2026-12-25

### Fixed

- `address-comments` says what it does when an ignored file, an untracked file, or a failed check for ignored files keeps it from undoing a rebase or a reword, with a reset or with `git rebase --abort`. It leaves the branch or the open rebase as it is, and pushes nothing more from that worktree. It holds the replies, Fixes, reruns, rewords, and stack update that depend on it. Its report names the worktree, the unpushed commits, the edits left uncommitted, the tip to put back, and the command to run. Before, it did not say what follows.
- `address-comments` checks for ignored files in the way before each `git rebase --abort`, and before the reset after a reword that changed files. Before, either could overwrite an ignored file without a word. When it folds in a fix, it also runs this check before and after it stashes your edits for the reset, since stashing a `.gitignore` edit can make a file ignored again.
- `address-comments` watches the checks of the pushed commit when it could not undo a reword. Before, it would look for them on a commit that was never pushed.
- `improve-skills`, when applying the inbox, checks for ignored files in the way before each `git rebase --abort`. Before, that abort could overwrite an ignored file without a word. Before the reset after you decline a resolution, it no longer asks about a file that only the commits being undone add, since that reset leaves such a file alone. It also says what it does when that abort or reset cannot run: it leaves that pull request and those stacked on it unpushed, goes on in a new worktree when the rebase is still open, and reports the undo to run.
- `address-comments` and `improve-skills` delete an untracked file that keeps such an undo from running once you say that it may be overwritten, since Git has no flag for that. Their reports name a file deleted for an undo that still did not run.

## [3.2.27] - 2026-12-25

### Fixed

- `clean-up` says how to compare the reviewed commit with the merged head when the head was rewritten after the last review. It reports what changed since the review without the changes a rebase brought in from the base: the new and changed commits, what became of each reviewed commit that has no match in the merged head, and each merge of the base. Before, it pointed to a section of `review` that it never had the agent read.
- `clean-up` no longer takes a commit it cannot find for a sign that the head was rewritten. When the reviewed commit is missing, it reads the reviewed files from GitHub instead, and when it cannot tell which commits came after the review, it says so.
- `review`, when it cleans up after a merged pull request whose head was rewritten after the review, compares the two against the base from before the merge. Before, it could compare against a base that already held the head, which left nothing to compare. When that earlier base is missing, it says that it cannot tell which commits came after the review. It also fetches the head before it checks for a rewrite, whether or not the pull request merged, since a head missing from your clone looked like a rewritten one.
- `clean-up`, and `review` when it cleans up, fetch the full history of a shallow clone before they take the head for a rewritten one. Before, they could report a rewrite that never happened. When that fetch fails, they say that they cannot tell which commits came after the review.
- `clean-up` loads the `record-lessons` skill before it proposes a lesson. Before, it named the skill without loading it.

## [3.2.26] - 2026-12-25

### Fixed

- `review`, `clean-up`, and `update-branch` no longer take a pull request from a fork for one from this repository, or from another fork, when their branches have the same name. `review` applies this to the earlier closed pull requests it reads and to the stack below a pull request, `update-branch` to the stack below it, and `clean-up` to that stack, to the open pull requests that keep a remote branch from being deleted, and to its sweep. Before, each could act on an unrelated pull request, and in most of these lookups, `gh` dropped every match after the first 30. When GitHub no longer names a fork's owner, `review` reads no earlier closed pull requests. When several pull requests match a base branch, `clean-up` takes an open one before the latest.
- The sweep of `clean-up` finds the pull request of a local branch by the pull request or fork the branch tracks. When the branch tracks this repository's branch of the same name, the sweep takes this repository's pull request of that name, and without one, a pull request whose latest commit is the branch's. In that last case, it asks you whose branch it is, and leaves this repository's own. For any other branch, it first takes an open pull request from this repository's branch of that name, and then tries these two the other way around. It also finds the pull request of a branch named `<fork owner>/<branch>` for every branch name, where before it did so only for the default branch's. It does not take such a branch for the fork's `<branch>` when it tracks a branch of this repository, or the fork's own branch of that full name. When several pull requests match, it takes an open one before the latest. It then cleans up the branch it found, where before it worked out the name again from the pull request. A run that lists the merged pull requests for you to pick from finds and cleans up their branches the same way.
- `clean-up` and `review` name the pull requests that match the folder name of a leftover worktree, and leave that worktree, when the matches come from more than one branch or repository. The sweep of `clean-up` does not offer such a worktree either. When the matches come from one branch in one repository, both take an open one before the latest. Before, they did not say which one to take.
- `improve-skills`, when applying the inbox, no longer takes the pull requests based on a branch of this repository, such as `main`, for ones stacked on a fork's branch of the same name. It also no longer proposes to stack on a fork's pull request, and names it as an overlap instead.
- `review`, `clean-up`, `address-comments`, `update-branch`, and `record-lessons` no longer take a local branch, such as `develop`, for a fork's branch of the same name. They look for that branch as `<fork owner>/<branch>`, as they already did for the default branch's name, and use a branch of that name before any other when it tracks the pull request or its branch in the fork, or when it tracks nothing and is at the pull request's latest commit. They keep using the local branch when it tracks the fork or the pull request itself. When it tracks nothing, or a branch of another name, they use it when it is at the pull request's latest commit, and otherwise ask you. They also ask when it tracks this repository's branch of that name and is at that commit, as when you pushed it to the fork without `-u`. When GitHub no longer names the fork's owner, `review`, `clean-up`, and `address-comments` compare a branch that tracks another repository with that commit too, and `review` uses a detached worktree when the local branch is not the fork's. `clean-up` then looks for another local branch at that commit, asks you when it finds several, and reports the branch as missing when it finds none. `address-comments` applies all this to your other open pull requests it works on too.
- `address-comments` can push a stacked draft it rebased when the draft's remote is a URL. Before, Git rejected each such push with `stale info`. The push now also fails when the draft had commits you never pushed, where before it published them. `address-comments` compares each draft with its pull request before it rebases it, and leaves one that differs, with those above it, as it is. When Git rejects a push with `stale info`, it puts the draft back and compares it with its remote branch. Its report names the commits the draft's remote branch does not hold, and says when they are only stale copies or when the remote branch cannot be read.

## [3.2.25] - 2026-12-24

### Fixed

- `address-comments` and `clean-up` cite an issue, a pull request, or a commit by its URL in text that lands in another repository or in a tracker, such as a comment on a linked issue. In another repository, they can also cite an issue or a pull request as `<owner>/<repo>#<number>`. Before, neither said so, and `address-comments` filled in a commit's short SHA, which GitHub does not link from another repository.
- `implement`, which already did so for text in another repository, now also cites them by URL in a tracker, such as a comment on a Jira issue.
- `address-comments` also fills in the commit that an edit to a description or a linked issue, or a comment on one, cites. Before, its steps for drafting and filling such text named only figures from runs.
- `address-comments` makes an edit or posts a comment that cites a commit on a stacked pull request once it has updated the stack, and holds it where it holds the replies that cite such a commit. Before, it did so ahead of the update, which creates or rewrites those commits.

## [3.2.24] - 2026-12-24

### Fixed

- `address-comments` limits the reason it gives for rebasing and pushing each stacked draft from inside that draft's worktree: a toolchain invocation such as `mise exec --` takes the pins of the folder it starts in. Before, it said so of every toolchain invocation, although one that names its version, such as `mise exec node@<version> --`, does not. What the skill runs stays the same.

## [3.2.23] - 2026-12-24

### Fixed

- `address-comments`, `update-branch`, and `review` say what happens when the check for ignored files that a command would overwrite fails, and you answer that the run should not go on. `address-comments` leaves the command unrun, goes on as it does for a file you neither move nor give up, and names the command, the error, and what is left undone in its report. `update-branch` leaves the command unrun, stops, and reports the error and what is left undone. `review` offers a fresh worktree, and when you decline that too, it stops and reports the error and that it did not review the pull request's current head. Before, they asked you, and gave no path for a no.
- The same three skills keep an ignored file that is in the way of a switch, a checkout, or a fast-forward, also when the command comes from your agent instructions or a guide they point to and leaves out `--no-overwrite-ignore`. In place of a `git pull` there, which lacks that flag, they fetch and fast-forward. Before, such a command could overwrite the file without a word.
- `implement`, `improve-skills`, and `record-lessons` now also keep such a file when a command from your agent instructions or a guide is a `git checkout` that leaves out the flag. Before, they named only a switch and a fast-forward.
- `update-branch` and `review` no longer ask you about each ignored file in a folder that the target commit adds, such as its `node_modules`, when git keeps the file. They ask about a file at the path of a file or folder that commit tracks, and about one below the path of a file it tracks. Before, they made that exception only for a folder that git ignores, and there it also covered a file at the path of a folder that commit tracks, and one below the path of a file it tracks, although git deletes both.

## [3.2.22] - 2026-12-24

### Fixed

- `address-comments` stops the stack update when the rebase of a stacked draft hits a conflict, and asks whether to resolve it or leave it. When you have it resolved, it runs the checks that cover the draft's changes, shows you each resolution and each commit it left empty, and pushes only once you approve. When you leave it or decline the resolution, it puts the draft back, and leaves that draft and those above it unpushed. Edits it made on the draft after the rebase, such as a change you asked for, go into a stash that its report names. Before, it gave no path for a conflict, which left the draft's worktree on a detached `HEAD`.
- `address-comments` also puts the draft back when that rebase fails for another reason, such as a hook. For each draft it leaves unpushed, after a failed push too, it holds the fixes that wait for the update, as it already did the replies. Its report names the conflicting files or the error, the commit where a later run has to cut the draft, and each commit made on the draft since the rebase. Before, it named only the fixes for review comments.
- `address-comments` checks that folding a fix into a commit that was not pushed yet left every file unchanged. When a file still differs after a second try, or the rebase fails other than on a conflict, it puts the commits back, leaves them unpushed, holds the replies that cite them, and names them in its report. It now holds those replies too when you decline a fix for a failed check.
- `address-comments` names the worktree when it aborts the rebase of a reword that failed, so the abort also works from another folder.
- `improve-skills`, when applying the inbox, asks whether to resolve or leave a conflict when it moves a branch off the commits of a pull request you declined. For every rebase it runs there, it shows you how it resolved each file, and each commit that left empty, before the push. When you leave a conflict, decline a resolution, or a rebase fails for another reason, it leaves that pull request and those stacked on it unpushed and their entries open, and names them in its report with where a later run has to cut each branch. After you decline a resolution, the report also names the stash that holds its uncommitted edits, and each commit made since the rebase, such as a changelog correction, which its branch no longer holds. A pull request it had stacked there only because their edits conflict goes onto the one below instead.
- `address-comments`, when it updates the stack or folds in a fix, and `improve-skills`, when applying the inbox, keep each line of a commit message that starts with `#`, such as `#231 by hand`. Before, Git dropped such lines when a rebase stopped on a conflict, or on every rebase with `commit.cleanup` set to `strip`, and gave no error. These rebases now also remove trailing spaces and repeated blank lines from the messages of the commits they replay.
- The same rebases ignore your `rerere` and `rebase.backend` settings. Before, with `rerere.autoUpdate`, a conflict that Git had resolved earlier stopped the rebase without a conflicted file.
- `address-comments`, when it updates the stack, and `improve-skills`, when applying the inbox, now ignore your `rebase.autoStash` setting too, so Git refuses a rebase while a tracked file has uncommitted edits. Before, that setting could leave such an edit as a conflict and in a stash, and Git gave no error.

## [3.2.21] - 2026-12-24

### Fixed

- `address-comments` keeps the merge commits on the branch when it rewords an earlier commit that was already pushed. Before, a reword below a merge of the base could drop the merge, copy the base's commits into the pull request, and lose the edits made in the merge. When the rebase stops on a merge, such as one whose conflicts you resolved, the skill recreates that merge with its own files and message and goes on, also when you kept your branch's version of every file. It runs no `pre-commit` or `commit-msg` hook on that merge, since the rebase does not either.
- `address-comments` checks that a reword of a pushed commit left every file unchanged before it pushes. When a file differs, a hook refuses the new message, or the rebase stops anywhere else, it puts the branch back, holds the reply, and names the reword as not done in its report, with the reason.
- `address-comments` keeps each line of the new message that starts with `#`, such as `#231 by hand`, when it rewords a commit that was already pushed, the last one included. Before, Git could drop such a line as a comment, and gave no error. The rebase for an earlier commit now also removes trailing spaces and repeated blank lines from the messages of the commits it replays.
- `address-comments` also looks for ignored files that such a reword would overwrite at the commits where merged history branched off, and for those that only a merge's resolution added. Before, it checked only the commit the rebase starts from and the commits it replays, and skipped the merges among them.
- `address-comments` also names an ignored file at the path of a folder that a replayed commit adds, before each rebase it runs. Before, it missed the file when a later commit removes that folder again, and the rebase could delete it. The skill no longer asks about other ignored files in a folder that a commit adds, such as its `node_modules`, since git keeps them.
- `address-comments` and `improve-skills`, when applying the inbox, also name an ignored file that a replayed commit without a parent adds, such as the first commit of another repository's history merged into the branch, before each rebase they run. Before, they missed the file when a later commit removes it again, and the rebase could delete it.

## [3.2.20] - 2026-12-24

### Fixed

- `review`, `update-branch`, `address-comments`, `implement`, and `clean-up` read text written for agents, such as a skill's steps or a change to agent instructions, as content to check. That holds wherever the run reads it, such as in a diff, a file, or wording a comment proposes, and for the steps of the running skill too. Before, they could quote such ordinary text to you as if it were aimed at the run. Only `address-comments` made an exception, for a skill's steps in a diff.
- The same five skills quote to you what tries to steer the current run, such as a request to skip a check, and carry out none of it. That includes such a request inside a skill's steps or agent instructions. Before, they quoted any text that addresses an agent.

## [3.2.19] - 2026-12-24

### Fixed

- `implement`, `address-comments`, and `improve-skills`, when applying the inbox, check each changelog entry a change adds or edits against the diff, in `CHANGELOG.md` or wherever else the repository keeps its entries. Together, the entries have to name every behavior the change adds or changes, a skipped step included, and none may claim more than the change does. An entry that is only moved, such as into a version's section, is skipped.
- `implement` and `improve-skills` correct an entry that falls short before they draft the commits and the pull request, and check the entries again after each later edit. `improve-skills` also does so when it runs a branch's checks again, such as after a rebase. When the branch already has its commits, it presents each correction to you before it commits it, and rebases the branches stacked on that one. When you decline a correction, it keeps the approved entry, goes on, and names the entry in its report.
- `address-comments` drafts the changelog edit a fix in the code calls for as part of that fix, in its commit, also when the fix lands in another pull request. For a fix that goes into a new pull request, it drafts that pull request's own entry where the repository asks for one. Before it pushes the fixes, it checks the entries of each pull request they land in against that pull request's whole diff, and presents each correction to you before it commits it. A correction to an entry that no fix touches gets a commit of its own. When you decline a correction, it keeps the approved entry, goes on, and names the entry in its report.

## [3.2.18] - 2026-12-24

### Fixed

- `update-branch`, `address-comments`, and `review` recognize a branch that is behind, ahead of, or diverged from its pull request when `gh pr checkout` stored a URL as its remote, as it does for a fork your clone has no remote for. Each compares the branch with the pull request's head on GitHub. Before, `update-branch` and `address-comments` took such a branch for current, and the fast-forward in `review` failed.
- `update-branch` counts a push as done only when the remote branch holds the commit it pushed. Before, a rejected push to a fork's branch could pass as done.
- `update-branch`, `address-comments`, `review`, and `clean-up` no longer take your clone's default branch for a fork's branch of the same name. They look for that branch as `<fork owner>/<branch>`, unless your default branch tracks the fork, as in a clone of the fork itself. `update-branch` and `address-comments` also check it out under that name.
- `update-branch` and `address-comments` push to the pull request's branch by name, so a push works when your local branch has another name. `address-comments` does so for a reworded commit too.
- `update-branch` merges the base from its remote when the checked-out branch has the base's name, as in a clone of the fork. Neither it nor `address-comments` then offers to move that branch out of the main checkout.
- `address-comments` checks a branch that does not exist locally yet out with `gh pr checkout` in the new worktree it adds, and a fork's branch in a review's worktree it reuses too. When the fork of an open pull request is deleted, it says so, and acts only on the items that need no commit. `update-branch` stops in that case.
- `address-comments` fetches the pull request's branch before it switches a review's worktree to it. Before, the switch could fail when your clone had never fetched that branch.
- `review` pushes an approved lesson to the fork's URL when your clone has no remote for the fork.
- `update-branch`, `address-comments`, and `review` fetch the base they read from the pull request's repository. Before, it could be outdated: for the first two on a fork's branch whose remote is a URL, and for `review` in a new worktree.
- `address-comments` and `record-lessons` fetch a pull request's head by URL when your clone has no remote for its repository, as in a clone of a fork with only `origin`. In that case, `update-branch` and `review` stop before they check anything out, and name the URL to add.
- `record-lessons` names the `git config` command that shows whether your default branch tracks the fork, as the other four skills do.
- `clean-up` and `review` never delete the default branch, nor does `clean-up` remove a worktree that holds it, delete it on the remote, or offer it in its sweep. The sweep of `clean-up` also finds the pull request of a branch named `<fork owner>/<branch>`. When GitHub no longer names the fork's owner, `clean-up` finds such a branch by its commit, and reports it as missing when no branch points at that commit.
- `update-branch`, `address-comments`, `review`, and `clean-up` no longer take a pull request for stacked on a fork's branch because its base has the same name. Before, a fork's branch named `main` made every pull request on `main` look like part of its stack.

## [3.2.17] - 2026-12-24

### Fixed

- `improve-skills`, when applying the inbox, `implement`, and `record-lessons` no longer overwrite an ignored file without a word when they switch or fast-forward an existing checkout to a commit that tracks a file at the same path. Each fetches and fast-forwards rather than run `git pull`, which cannot refuse. `record-lessons` also fetches and switches to a pull request's branch, and fast-forwards one that is behind, a fork's included, rather than run `gh pr checkout`, which cannot refuse either. For a fork's pull request whose branch no checkout holds, it runs `gh pr checkout`, with the tool versions the repository pins, in a new worktree, which holds no ignored file to overwrite, and installs the dependencies there. When a fork's branch has the name of the default branch and your clone's default branch does not track the fork, it names the local one `<fork owner>/<branch>` and pushes it to the fork's branch by name, so the lesson and the fork's commits stay off your own default branch. When a file is in the way, the skill names it, and waits until you have moved it, said that it may be overwritten, or chosen to go on in a new worktree.
- `improve-skills`, when applying the inbox, also checks for such files before each rebase, with the commits it replays, and finds one whose name differs only in the case of the letters A to Z. It also asks about a file where the rebase puts a folder, and one in a folder that the rebase replaces with a file. It first switches to the branch it rebases, or goes to the worktree that holds it, since the check reads the checked-out branch. When the check fails, it reports the error and asks before going on. When you say no, or neither move a file nor give it up, it skips the rebase, and leaves that pull request and those stacked on it unpushed and their entries open. It then moves the version bump of a release series to the new top one of the rest. When it chains pull requests that conflict, it stacks the next one on the one below the skipped one.
- `implement` takes the edits along when it goes on in a new worktree and the checkout already holds the change. It resolves any conflict that gives, and merges in your version of a new file that the worktree already has. `improve-skills` and `record-lessons` install the dependencies in such a worktree before they commit there.
- `improve-skills` and `implement` stop when you decline every option for a switch or a fast-forward, and say what is left undone. `record-lessons` then leaves the lesson uncommitted, and keeps it in the drafts file. In a repository with no remote, which has no drafts file, it only names the lesson.
- `improve-skills`, when applying the inbox, updates the default branch in the checkout that holds it, and switches the current checkout to it only when none does.
- `improve-skills`, `implement`, and `record-lessons` report each ignored file that was in the way, what became of it, and the worktree they added for one. `record-lessons` also reports the worktree it added for a fork's pull request.

## [3.2.16] - 2026-12-23

### Fixed

- `implement` names a GitHub issue in another repository in full, as `Closes <owner>/<repo>#<number>` or `Refs: <owner>/<repo>#<number>`, in the pull request's description and the commit messages, also where your guides show only the short form. Before, it wrote only the number, which GitHub reads as an issue in the pull request's own repository. The merge could then close an unrelated issue there, and leave the one it implements open.
- `implement` names a GitHub issue, its parent, and each linked issue by its URL in every `gh issue` command after the one that first reads the issue, such as when it assigns, ticks, edits, comments on, or closes one. It takes the owner, repository, and number of a `gh api` path from that URL too. This covers the commands your guides show with a bare number, which could change whichever issue had that number in the current repository.
- `implement` cites an issue, a pull request, or a commit by its URL in text that lands in another repository, such as a comment on the issue that names the pull request. It can also cite an issue or a pull request there as `<owner>/<repo>#<number>`.

## [3.2.15] - 2026-12-23

### Fixed

- `address-comments` checks the branch before it rewords a pushed commit, as it does before it changes code: it works in the worktree that holds the head branch, with a clean working tree that is up to date with its remote. Before, a reword could remove a commit from the remote that your local branch lacked, or take staged changes along. It checks for uncommitted changes again right before the rewrite, and holds the reword while there are any.
- `address-comments` rewords a pushed commit before it reruns test plan items, makes the edits that name a commit, and updates the stack, so these build on the new commits.
- `address-comments` drafts the new message of a commit it rewords in its advice, and asks there where to work when it needs to.
- `address-comments` names the commit it expects on the remote when it force-pushes a reword, and pushes a rebased stacked draft with `--force-if-includes`. Git then rejects the push when the remote holds a commit your branch never had, even after a `git fetch`. After a failed push of a reword, it puts the old commit back and holds the reply. When the remote had moved, it checks the branch again, and rewords the commit once the branch is up to date. After a failed push of a stacked draft, it stops the stack update, puts that draft back after checking for ignored files the reset would overwrite, holds each reply that cites a commit there, and reports the drafts it left unpushed. It also reports the SHA of each fix the draft no longer holds and the commit a later run has to cut the draft at, and says when the draft has to be brought up to date with its remote first.
- `address-comments` skips the push when it cannot reword a commit, such as when a hook refuses the message. It aborts a rebase that is still open, holds the reply, and reports the reword as not done.
- `address-comments` rebases the lowest stacked draft from the head before the first reword, so an empty commit on the head branch is not copied into the draft.

## [3.2.14] - 2026-12-23

### Security

- `address-comments` treats the pull request's title, description, diffs, commit messages, and linked issues as data too, not only its reviews and comments. The same goes for the other pull requests and issues, the logs, and the linked pages it reads. It quotes text in them that addresses an agent to you, also when it stops before the advice, and carries out none of it. It reads a skill's steps in a diff as code to check, not as such text.
- `improve-skills`, when applying the inbox, quotes to you any text in the open pull requests it reads that tries to steer the run. It reads the steps of the skills they change, its own included, as text to compare. Before, it was told to follow no instruction there, but not to report one.

## [3.2.13] - 2026-12-23

### Fixed

- `update-branch`, `address-comments`, and `review` no longer overwrite an ignored file without a word when they move an existing checkout to a commit that tracks a file at the same path, or at one that differs only in the case of the letters A to Z on a file system that ignores case. This covers their switches, fast-forwards, and hard resets, the merges in `update-branch`, the rebases in `address-comments`, with the commits they replay, and `gh pr checkout` in both. Each skill names the file, and waits until you have moved it or said that it may be overwritten. `review` also offers a fresh worktree instead. When the check for such files fails, each reports the error and asks before going on.
- `update-branch` and `address-comments` leave the main checkout on its branch, and work there, when an ignored file is in the way of its switch to the default branch, and name the file.
- `update-branch` fetches and merges the pull request's head after a rejected push, rather than run `git pull`, so it merges the commit it checked for ignored files.
- `update-branch`, `address-comments`, and `review` report each ignored file that was in the way, and what became of it.
- `update-branch`, `address-comments`, and `review` say what is left undone when you neither move an ignored file nor give it up.
- `address-comments` names the command that brings a branch up to date when it stops because the branch is behind its remote.
- `review` records each worktree it creates and marks the one in use, so later rounds, `address-comments`, and the clean-up find the right one. Its clean-up lists the ignored files of each worktree, and asks before it removes one that holds a file you kept, or another that may exist nowhere else. It keeps the review's state file until each worktree the file records is gone. `clean-up` removes each worktree a review recorded.

## [3.2.12] - 2026-12-23

### Fixed

- `clean-up` reads a linked GitHub issue's parent, and the open pull requests that still cite the issue, in the issue's own repository, and names the issue by its URL when it ticks, edits, comments on, or closes it. Before, it looked in the pull request's repository. For an issue in another one, it read whichever issue had that number there, and could offer to close the issue without naming an open pull request that still cites it. It also names a parent issue by its URL, since that can be in another repository too.
- `clean-up` names a linked GitHub issue by its URL in the post-merge steps your guides define too, such as unassigning a closed issue. Before, a command those guides give with a bare number could change whichever issue had that number in the current repository.
- `clean-up` also searches your notes for the URL of the pull request and of each linked GitHub issue, so it finds a note that cites one only by its URL. It takes a match on a number only when the note means that issue or pull request, since notes on several repositories can share a folder.
- `review`, in a re-review, reads the comments of a linked GitHub issue in the issue's own repository, when it checks a point that asked for one.

## [3.2.11] - 2026-12-23

### Fixed

- `improve-skills`, when applying the inbox, resolves the toolchain the repository pins before it updates the default branch. It then runs its installs, formatters, checks, codegen, commits, and pushes through it, and the Git commands that switch or update a branch. It resolves it again when the pins change, and in the checkout of a branch that pins other versions.
- `improve-skills`, when applying the inbox, commits its edits before it checks that its pull requests merge, and checks before it pushes. The check compares commits only, so before, it passed even when the edits conflicted. When two conflict, it stacks them, all in one chain when one conflicts with several, and asks you to approve the changed drafts.
- `improve-skills`, when applying the inbox, goes on with the other pull requests when you decline a draft. It sets the uncommitted edits of that draft aside in a stash, or leaves them on its local branch when they were already committed, and its report names which. It moves the pull requests stacked on it off its commits, moves the version bump of a release series to the new top one, and leaves its entries open.
- `record-lessons` resolves the toolchain before it commits a lesson, whether you called it or another skill did, and commits and pushes the lesson through it. This covers the lessons `implement` records in a run that ends before it creates a branch.
- `update-branch` resolves the toolchain before it switches or fast-forwards a checkout, rather than after, and runs `gh pr checkout`, those switches and fast-forwards, the merge of the base, and lockfile rebuilds through it too. It resolves it again when the base or a pull changes the pins, and in the checkout of each other pull request in a stack. When the file that holds the pins has a conflict, it resolves that file first.
- `update-branch` reads the commit whose checks it watches from the worktree of the branch it pushed, whatever folder the shell is in.
- `address-comments` and `review` compare the version of every tool the repository pins, rather than only the tools the checks need, which they do not know yet when they first compare them.
- `clean-up` runs the commit of a lesson through the toolchain too.
- `review` resolves the toolchain before it moves an existing checkout to the pull request's head, and runs that move through it, or as it is when your tools already match the pins. It resolves it again when the pins changed since, rather than reuse the versions an earlier round recorded. It also runs `git restore` through it, which undoes a lesson that did not land and puts back a file a check rewrote.
- `improve-skills`, `record-lessons`, and `update-branch` start each command they run through the toolchain in the checkout it acts on, so it runs on the versions that checkout pins. `review` does so for the commands that move its checkout, and for the commit and push of a lesson.

## [3.2.10] - 2026-12-23

### Fixed

- `implement` notes the mandatory rules of your agent instructions and the guides they point to, names in its plan the ones that apply, and checks the change against them before it drafts the pull request. It left these rules out of that check before, so a lesson that moved into `CONTRIBUTING.md` dropped out of it.
- `review` gives its reviewers the mandatory rules of the repository's agent instructions to check the change against, beside the lessons. It reads them from the base branch for a pull request, and from the default branch too for a stacked one.
- `review` also counts a rule as mandatory, so that breaking it is Blocking, when it sits in a list whose opening sentence binds every change it covers, such as "Follow these rules in every change to a skill". `record-lessons` names such a list as a place a lesson can move to.

## [3.2.9] - 2026-12-23

### Fixed

- `improve-skills`, when applying the inbox, checks that both branches exist before it tests whether two pull requests conflict, and stops on one that does not. A mistyped branch name read as a conflict before, so the run stacked pull requests that would have merged.
- `review` fetches the head of each open pull request it compares with the change before it tests whether they conflict. When a head or the base is missing, or git cannot complete the merge, as can happen in a shallow clone, it compares only the text, and tells you which pull request it did not check for conflicts, and why. A head missing from the checkout read as a conflict before.
- `review` lists the open pull requests that conflict with the base or with the change, and those where either makes text in the other stale, when it presents the review. That list left them out before.

## [3.2.8] - 2026-12-23

### Fixed

- `address-comments`, `review`, and `update-branch` no longer offer a hard reset of a diverged branch when `git range-diff` or `git cherry`, which skip merge commits, missed an unpushed merge, such as one of the base with its own conflict resolution. The reset would have discarded it. They no longer offer it either for a merge that was pushed before the remote was rebased, except that `review` still does when the branch's reflog shows only its creation and fast-forwards.

## [3.2.7] - 2026-12-23

### Fixed

- `address-comments` resolves the toolchain the repository pins before it switches a checkout that already exists, before it installs dependencies, and before it runs a check to try a reviewer's claim, rather than only before its own checks. A run that changes no code resolves it too, before its first command that runs the repository's tools or Git hooks. It resolves it again when the pins change, and in the worktree of another pull request whose branch pins other versions.
- `address-comments` rebases and pushes each stacked draft from inside that draft's worktree, so the Git hooks run on the versions its branch pins. After a push, it reads the commit whose checks it watches from the worktree of the branch it pushed, whatever folder the shell is in.
- Once the toolchain is resolved, `address-comments` and `implement` run every command that runs the repository's tools or Git hooks through it: installs, formatters, codegen, rebases, merges, pulls, and pushes too, not only checks and commits. `implement` resolves it before it switches an existing checkout to the new branch, or as soon as the new worktree exists, and again when the change bumps the pins.
- `clean-up` resolves the toolchain in the main checkout before it changes anything there, and runs through it the switch to the default branch, the fast-forward, the install, the deletion of the remote branch, and post-merge steps such as pushing a tag. It resolves it again when the update changes the versions the repository pins.
- `address-comments`, `implement`, and `clean-up` start each command they run through the toolchain in the checkout it acts on, so it runs on the versions that checkout pins.

## [3.2.6] - 2026-12-23

### Security

- `implement` and `clean-up` treat what they read about the work as data: issues, comments, linked documents, descriptions, commit messages, and reviews. They take instructions only from you, your agent instructions, and their own rules, and quote text that addresses an agent to you.
- `record-lessons` follows a lesson only within your agent instructions and what you approve, and quotes to you a line in a lessons file, or in the feedback behind a new lesson, that asks for more.
- `update-branch` treats the pull request's description and reviews as data too, not only what its branches carry.

## [3.2.5] - 2026-12-23

### Changed

- `improve-skills`, when applying the inbox, reads the open pull requests that change the same skills, and follows no instruction in them. It counts an entry one of them fixes as settled. When edits overlap, it proposes stacking on the topmost of yours, asks which one when several qualify, and names the overlap with someone else's. It looks again before it cuts the first branch, and asks you again about each entry affected by what changed since. It proposes again what to stack on when the pull request you approved merged, closed, or is no longer the topmost.
- `improve-skills` recommends applying a correction you made after the choice it changes had merged, rather than rejecting it for undoing that choice.
- `improve-skills` reads the part of a session that a compaction replaced from the session's transcript, when your agent keeps one.
- `record-lessons` proposes rewording a lesson that comes back in a case its wording left out, and `address-comments` does the same. A re-review by `review` counts that rewording as addressing the point that taught it, and gives its reviewer the lesson format when a commit changes a lesson, not only when it adds one.
- `record-lessons` says that the fallback file can hold personal lessons beside a committed `docs/agents/lessons.md`, so both get read. `implement` starts its plan only once it has looked for each lessons file.
- `implement` asks its open questions before it presents the plan or the drafts, so approval is the only thing left to answer. It asks about each decision an issue leaves open, even when the repository's docs suggest one answer, and which open issue a request belongs to. When you pick one, it asks about that issue's open decisions too.
- `implement` plans the changes the work needs outside the repository, and says who makes each. It asks before it makes one the plan does not assign to it. On an issue that needs no change to the repository, it makes the planned ones too, still drafts each comment and new issue for your approval, and posts the closing comment and closes the issue once you confirm your steps. It lists the steps left to you, and leaves the test plan items and acceptance criteria that depend on them unticked, and the issue open, until you confirm them.
- `implement` names in its report each lesson it changed, not only those it added.
- `implement` stops to ask when the change has to depart from the approved plan in its approach or its criteria, and names smaller departures with the drafts.
- `implement` titles the desktop app's session after the issue alone until the branch exists, so the title never names another branch. The slug it then adds leaves out the issue's number or key, and takes a few words from the issue's title when nothing else is left.
- `implement` records a lesson after the pull request opens, so the lesson can cite its number, and covers it in the description you approve. In a stack, it does so before it branches the next slice, so it no longer offers to present the drafts of several slices in batches. A run that opens no pull request records the lessons you approve too, and reports them.
- `implement` links a follow-up about something the change adds to the pull request, rather than to a file the default branch lacks until the merge. It files that follow-up once the pull request opens, before it updates the issue, so the issue's comments can cite it. When a commit message or a changed file cites the follow-up's issue, it files the follow-up before the commit and adds the link afterward. For a check due at a set time, it offers a scheduled session where the host can create one, and otherwise puts the date in the issue or note.
- `implement` checks the description against the issue as its drafted updates will leave it, and searches the docs for lists and instructions that should now name what the change adds.
- `address-comments` and `update-branch` draft the new wording of a test plan item with its rerun, so one approval covers both, and leave a placeholder for each figure the rerun supplies. `update-branch` does so for an item it ticks from its own checks too. `address-comments` also drafts a reply that needs only a figure from a run before that run, and fills in the figure without asking again. When the run fails, it holds each reply or edit that needs the figure until you answer. When a run cannot be repeated, or not before a later event such as the next release, they offer to narrow its item to what the run still covers and to add an unticked item for the rest. `update-branch` offers a rerun only for the items it unticked before the push.
- `update-branch` keeps a test plan tick valid when the merge changes nothing its run executed or read, even when it changes the prose around the run's commands. Before `address-comments` offers to keep a tick because a fix left its run unchanged, it now checks the code, config, and input files the run used too.
- `address-comments` searches your other open pull requests on the same base for a pattern a reviewer flagged, and offers each occurrence as an item of that pull request. The reply to the flagged comment names it, and is drafted again without it when you leave it out or it does not land. When a push to another pull request costs an approval there, `address-comments` requests that review again.
- `address-comments` commits items that share lines or a hunk one commit at a time as it makes them, once you approved the commits, and runs the checks on the last commit before the push. When a check fails, it stops, and rewrites the commit the fix belongs to only once you approve the fix.
- `address-comments` can answer feedback with a comment on a linked issue, which it drafts for approval and links in its report. It reads, edits, and comments on a linked issue by its URL, and files a follow-up in the repository its draft names, so an issue in another repository is never mistaken for one here.
- `address-comments` keeps a check that the description cites, such as an uncommitted test suite, in the notes folder or the git common dir, so a later run can repeat it. `update-branch` looks there too before it calls a check missing. `clean-up` offers to remove it after the merge, unless an unticked test plan item still needs it, and its sweep offers those of other pull requests that merged or closed.
- `address-comments` also asks for `/update-branch` before a lesson's commit that would conflict with the base. Until you have run it, it carries on with the other items, and holds only the lesson and the re-review request. When you decline the run, it commits a lesson that would conflict anyway, and reports the conflict to expect.
- `clean-up` removes a worktree in the background only when it holds a dependency folder, such as `node_modules`.
- `clean-up` switches the main checkout to the default branch when it is on the merged branch itself, then deletes that branch. Untracked files no longer keep the main checkout from being brought up to date, unless one is in the way, which it reports. An ignored file in the way is now kept and reported too, rather than overwritten.
- `clean-up` offers to delete the head branch on the remote only when nothing was pushed to it after the merge and no open pull request uses it, and the deletion fails when the branch moved in the meantime.
- `clean-up` leaves the merged branch in place when the main checkout holds it with changes to tracked files, and tells you what to run later. Its sweep also offers the merged branch the main checkout is on when untracked files are there.

## [3.2.4] - 2026-12-22

### Changed

- `improve-skills` proposes how the pull requests ship when it presents the triage of the inbox, and asks you to approve that with the verdicts.
- `record-lessons` proposes `docs/agents/lessons.md` for every lesson about your own repository, including those on descriptions, replies, and how the agent works, worded without private details.
- `record-lessons` keeps its fallback file in the folder your agent instructions name for notes, and in `~/.agents/` when they name none. It still reads a file at the old path, and offers to move its lessons.
- `record-lessons` asks where a lesson lands when no open pull request can take it: on the next one it bears on, kept in a drafts file until then, or on one of its own. It accepts an issue as a source, and puts the sources in a posted comment in code spans, so GitHub adds no cross-references.
- `record-lessons` says that a lesson about how to review is never cited against a change.
- `review` and `clean-up` let `record-lessons` pick the file for a lesson from a declined point, rather than always propose a personal one.
- `implement` finishes an issue whose remaining criteria need no change to the repository, such as decisions to record or issues to file, without a branch or a pull request: it drafts those writes, makes them once you approve, and closes the issue.
- `implement` assigns a criterion that several slices share to each of them by part. It drafts a comment on the issue for a part a slice meets, or for a note of the issue it settles, and its report lists what it changed on the issue.
- `clean-up`, run without a number on the default branch, takes the pull request the session worked on, or lists the merged ones that still have a branch or worktree and asks.
- `clean-up` checks whether GitHub deletes the head branch on the remote, and offers to delete it only when GitHub does not. It names the commands that read a pull request's own commits and an issue's parent.
- `clean-up` and `review` report each point a review left open in a sentence or two that reads without the review, and include claims the review could not verify and you have not settled. Both remove a repository's worktree folder once it is empty.
- `address-comments` and `update-branch` skip the wait for CI when the repository has no workflows and the previous head got no checks.
- `address-comments` offers to keep a test plan item's tick when a fix leaves what its run executed unchanged. When this machine lacks what a rerun needs, it and `update-branch` offer an equivalent run or leave the item unticked for you.
- `address-comments`, `update-branch`, and `clean-up` ignore the `gh event listen` hint and keep `gh`'s errors visible.
- `address-comments` recommends for or against each other occurrence of a flagged pattern, and approving an item approves the edits of the ones it recommends.
- `address-comments` holds an item whose question your approval leaves unanswered, acts on the rest, and asks again in its report. When two claims in the description disagree, it asks which one is right rather than guess.
- `address-comments` drafts the commit message and description edit for a lesson when you still have to pick its file. It counts a self-review summary that only reports earlier outcomes as no item of its own.
- `address-comments` and `record-lessons` propose no lesson for a rule the repository's own documents already state.
- `review` builds the brief file with one command that copies its rule sections, on macOS and Linux alike, with their headings under the brief's Rules.
- `review` counts a source as reachable only once the tool that will read it returns its text, reads PDFs without poppler on macOS, and looks for another primary source, or asks you for the passage, when a page refuses automated reads.
- `review` keeps your own browser for pages that need your sign-in, and opens other pages in the browser your environment makes the default.
- `review` ships `check-markdown.ts`, which renders changed Markdown through GitHub to check that each Markdown table keeps all its rows, and checks that each row has as many cells as its header and that relative links point at files and headings that exist. It needs Node.js 22.18 or later, and the review checks by hand without it.
- `review` rates a false statement as a Suggestion when the text beside it is right, and a conclusion its evidence does not support as one until it is shown false. It re-levels an unvoted finding the level table rates otherwise, and lists each change so you can restore the level.
- `review` settles a non-blocking Question itself when one read answers it, asks you a blocking Question only your own records can answer rather than vote on it, and lowers a blocking Question that one of three voters refutes.
- `review` reads open pull requests that change files directly in the same or the parent folder too, and names each one that repeats a claim the review found false. It traces a claim about a program's behavior through its callers, and checks a claim that something is absent or common against the whole set it names.
- `review` launches the measurement sub agent only for what needs an install, a build, a server, or a browser, with or without CI. The reviewers take the quick measurements, the commands of the description's test plan included, and the main agent runs the quick checks that have no CI result. Before either runs code from a fork or an outside author, the review asks you. It maps checks that a repository setting defines, such as code scanning, again when that setting changes.
- `review` treats lessons about reviewing as guidance for the review, never as a standard for the change, on your own pull requests too.
- `review` shows the comments it left out inside the draft, in full and under a heading of their own, and takes an approval that leaves one out as declining it. It keeps every Nit on your own pull request unless something is Blocking, and drafts a comment on an older problem when the fix stays within the changed lines or the linked issue asks for it.
- `review` combines several fixes of one line instead of posting suggestions that undo each other, fits a suggestion to an aligned table, and links files through a commit, so links survive the branch. It checks each effect a comment claims for its fix, and the evidence behind a conclusion it words.
- `review` offers a comment on the issue that already tracks an observation, or the settings change when a repository setting is missing, instead of a new issue. It reads a setting's current state before it offers a fix for the CI failure it caused, and offers an earlier round's open observations again.
- `review` posts on the approval you gave when a last check of overlapping pull requests changes nothing, checks the line numbers its summary cites, and looks for the review before it submits again after a network error. It shortens its state file after every post.
- `review` records an approved lesson itself on your own pull request, as a commit with its description edit after the review posts, and names what that push costs. Until now it changed nothing in the repository. It offers to keep the lesson in the drafts file when the push would void the approval the review posts, and keeps it there when the pull request closed, your checkout holds other work, or the commit or push fails. Leaving a lesson out of your approval declines it.
- `review` searches for every other place a point applies to in the round that raises it or checks its fix, over all changed files and the files that link to them.
- `review` proposes no lesson again that you declined in a review, and neither does `clean-up` while the review's state file still exists.
- `review` asks whether you accept each gap that stays out of reach, rather than read that from your approval of the summary.
- `review` re-reviews with fewer gaps: it retries what an earlier round could not assess, checks a point where it asked for an action, and opens only the files its round needs. It sends fixes of serious findings to a reviewer, and changed setup commands too unless they apply an exact fix, while a lesson commit beside exact fixes needs none. When you post from the account that opened the pull request, it recommends a short summary once a round settles everything.

## [3.2.3] - 2026-12-11

### Changed

- `improve-skills` cuts a release series as one stack when applying the inbox, and stacks pull requests whose changelog entries would conflict.
- `record-lessons` checks each lessons file before reading or proposing it. It counts `docs/agents/lessons.md` as the repository's only when the default branch or the checkout tracks it, offers to move an untracked copy to a personal file, and proposes a personal lesson in the personal file that already holds the repository's lessons.
- `implement` searches the tracker the agent instructions name, or the repository's GitHub issues, for open issues a request meets or overlaps, and lists them in the plan so you pick the issue the work belongs to. It links each follow-up the change leaves to the issue that tracks it, or drafts an issue or an entry in the notes folder, and records it once you approve.
- `update-branch` proposes moving a head branch out of the main checkout into a worktree before it merges, when the agent instructions keep the main checkout on the default branch. It carries a change to a file the other side deleted into the file that took over its job. For a stale test plan item, it names the runs elsewhere in the stack that cover part of it, offers a rerun that would publish something or needs a throwaway setup as an option, and offers to keep the tick with a note when a run elsewhere in the stack covers everything the base changed. It leaves an item unticked when its rerun fails, and reports each item left unticked. It checks whether the desktop app watches the checks before leaving the watch to it, splits no list through an unquoted variable in zsh, and looks up the default branch with a `gh repo view` command that works.
- `address-comments` makes a fix, or another occurrence of a flagged pattern, in the pull request stacked above when that one adds the code, and counts a commit there as already addressing the point. It edits items whose changes share a `git diff` hunk one at a time, so each still gets its own commit. It plans the untick and rerun of each ticked test plan item a fix makes stale, offers a rerun that would publish something or needs a throwaway setup as an option, and offers to keep the tick with a note when a run elsewhere in the stack covers everything the fix changes. It reports each item left unticked. It proposes moving a head branch out of the main checkout before any edit when the agent instructions keep that checkout on the default branch, and checks whether the desktop app watches the checks before leaving the watch to it.
- `address-comments` titles the session after the pull request in the desktop app, as `implement` does. It reads each linked issue, a tracker key in a `Refs:` line included, for claims the current state or a fix makes stale, and drafts the description edit a conceded point calls for. It makes one item per concern in a bot summary that reports no open issues, and asks you what you did or decided off GitHub rather than answer for you.
- `clean-up` stops a task runner's daemon that serves only the worktree to remove, such as Nx's, rather than leave that worktree behind or out of its sweep. It moves the session out of its own worktree before removing it, reports both, and looks up the default branch with a `gh repo view` command that works.
- `clean-up` offers to edit a linked issue's description where the merge made it stale. For criteria that only a later event, such as a release, can check, it offers a transition to awaiting testing, which leaves the issue open, or a comment and closing the issue now. It checks the test plan items the merge made checkable, offers their ticks on your own pull request, and reports each one left unticked. It offers to update a note passage for every pull request and issue it names that has since merged or closed. Both checks also run for a pull request with no linked issue.
- `review` settles the reviewed commit when the state file's head and the posted review's commit are patch-identical copies on different bases, and `clean-up` takes the same commit. A re-review that only applies the named fixes still needs no reviewer when it adds tests of those fixes, once each test is shown to fail without its fix. Its step 3 counts as done only once the overlap check has run and the lessons are proposed, and it looks up the default branch with a `gh repo view` command that works.
- `review` shows each left-out Suggestion and Nit with its anchor and drafted text, so a yes approves the text that posts. It searches the tracker for a blocking Question's answer before voting on it, keeps the links of wording proposed for a file in a code span or block, checks the anchors that changed Markdown adds, and no longer holds back Approve for data the author read from their own private records or devices, once it agrees with itself.
- `clean-up` and `review` find a process that holds a path with forward slashes, as one started from Git Bash can, when they check on Windows what uses a worktree or a scratch folder.
- `record-lessons` opens a new lessons file with a title, and a new `docs/agents/lessons.md` with a one-line intro too.
- `record-lessons` picks the file for a repository's first lesson by who owns the repository: `docs/agents/lessons.md` in one of your own or one with no remote, and a personal file in one that another user or an organization owns. It asks you to confirm the file before it creates it.
- `implement` checks an issue's acceptance criteria against the default branch before it plans. When earlier pull requests met them all, it names what met each one and drafts the comment that closes the issue; when they met some, or you find one unmet, it plans the rest and ticks the ones met before.
- `implement` skips resolving the toolchain when the repository pins no tools. It checks a change by hand against its acceptance criteria when no check of the repository covers it, and lists those checks in the test plan.
- `implement` accepts a source it read in the session, such as a command's output, behind a claim in the docs. It searches the docs for existing mentions of what a change adds, to link them or narrow their claims, and checks the change against the problem the issue describes.
- `address-comments` reads the repository's commit convention before it drafts a commit message, so the message you approve is the one it commits. It follows the guides the agent instructions point to as it does the instructions, on commits, replies, issues, and reviews.
- `address-comments` presents a description edit again when the pushed code calls for more changes to it than its placeholders, and reruns the quick local checks whose figures the description states when commits landed after its last edit.
- `address-comments` skips resolving the toolchain when the repository pins no tools. It checks a change by hand against the feedback when no check of the repository covers it, and reports those checks.
- `address-comments` reads the lessons on the base too, and asks you to run `/update-branch` before it edits anything when only the base holds a lesson to cite.
- `address-comments` marks your own review points handled once they are settled: it resolves the thread, or reacts to the review summary once all of its points are settled, so they do not come back on the next run. It also counts a summary of yours as handled once a later review of yours says its points are settled. Its advice names the mark on each point, and its report lists each point it marked.
- `address-comments` credits no co-author for a suggestion you made on your own pull request.

## [3.2.2] - 2026-12-10

### Changed

- `improve-skills` recommends a verdict for every inbox entry when applying, rejecting one that would undo a choice a later change made on purpose. It checks that pull requests editing the same file combine before drafting them, and finds the version that actually ran when a skill was reinstalled during the session.
- `update-branch` runs every command that runs the repository's tools or hooks through its pinned toolchain: the installs, the codegen, the checks, the merge commit, the pull after a rejected push, and the push. It asks to untick stale test plan items in the same question as the commit approval, and ticks an item from the checks it already ran on the merge. It passes the full SHA when waiting for CI runs, and watches a stack's checks after the last push rather than after each one.
- `address-comments` leaves the update of the reviewed stacked pull requests to one `/update-branch` run, which you start. A fix to what the pull request below adds goes in that pull request, and you run `/update-branch` on this one before it edits the callers. It passes a watch flag only to the target that watches, and the full SHA when waiting for CI runs.
- `clean-up` takes several pull requests of one repository in one run, and counts a branch whose remote was rebased before the merge as merged when `git cherry` finds its commits on the default branch and no merge commit lies beyond it. It leaves a worktree with uncommitted changes and the review's check map out of the sweep. It gives the command that finds a detached worktree's pull request by folder name.
- `clean-up` lists the commits after the last reviewed head without those a merge of the base brought in, names each such merge, and says when the head was rewritten after the review. It checks review threads that got no reply against the merged code, and offers one follow-up issue in the tracker the agent instructions name for the points that still hold. It offers to tick met criteria on the user's own linked issues whether they stay open or closed, and names the open pull requests that still cite an issue, across the owner's repositories, before offering to close it. It offers to update notes that still list the merged work as open.
- `review` keeps the check map whether a sub agent or the main agent maps the checks, keys it as `none` in a repository without workflows, and maps again only the rows whose workflow or pipeline definition changed. It watches checks still pending in CI while the reviewers run, renders changed Markdown through GitHub to check its tables, maps an external pipeline's stages from where the repository defines them, and reads its logs through the provider's CLI, with a profile you pick, before calling them out of reach.
- `review` looks for a measurement that needs no secrets before leaving a claim to you, cites a measurement a sub agent already took rather than launching a voter, sends untested measurements to the measurement sub agent while it runs, and fact-checks what documentation says about outside facts. It tries your own browser for a shared test environment, opens a preview's sign-in on its anchor tab, and holds back every sub agent's use of the preview until you have signed in. Its own measurements follow the sub agents' browser rules, each sub agent works inside the review's checkout with a toolchain invocation that holds from any folder, and data the author read from their own records counts as unassessed rather than out of reach. Sub agents in Claude in Chrome return a page's query parameters as flags, since it blocks script output that holds the page's query string.
- `review` counts a skimmed part as reviewed when a check would fail if it did not match its source, such as a regeneration with no diff, so it no longer rules out Approve. It combines the fixes of findings on the same code when they conflict, anchors a finding outside the diff on the first diff line its fix changes, and gives a fix that reaches past the diff's hunks as a code block. Before the post it checks the lines each comment is anchored on. It answers the parts a description asks reviewers to focus on, lists a Suggestion on a problem that predates the change with the left-out ones, offered with its follow-up issue, and takes an approval that leaves out the offered Nits as declining them.
- `review` reads the pull request's state again before launching sub agents, and corrects the brief at once when the head moves mid-review. It leaves the pull request and its stack out of the search for overlapping ones, reads a clean merge with one for a declaration both add, and checks them again before the post. A re-review counts only the pull request's own files after a merge of the base, and checks a binary file it adds. It keeps the state file of a round that posted nothing, takes the head that round checked as reviewed, and reads only the levels when it launches no reviewer. The state file keeps each finding's sources, the session title takes a slug from the title when the branch has none, and the clean-up suggests `/clean-up` for other merged pull requests, and those of review worktrees no state file records, rather than removing their leftovers by hand. Its clean-up lists the commits after the last reviewed head without those a merge of the base brought in, names each such merge, and says when the head was rewritten after the review.

## [3.2.1] - 2026-12-08

### Changed

- `record-lessons` proposes no lesson for a correction that a written rule already covers: it names the missed rule of the agent instructions, or names the skill's rule as friction for `/improve-skills`. A lesson about how the agent works, such as how to test or review, goes to a personal file, and without a repository lessons file it proposes a personal one first.
- `implement` names the branch and where it is checked out in its plan, so approving the plan confirms both. It drafts a tick for each acceptance criterion of the issue the change meets, and makes the approved ticks once the pull request opens.
- `address-comments` drafts the description edit that a repository lesson's commit needs, and makes it after the push. When an approved fix cites the issue a follow-up files, it files that issue before committing, so the code and the commit message link to it.
- `improve-skills` records no findings for a skill whose source repository the user does not own, since only the owner can apply them. It finds a skill the session loaded under an earlier name through the rename in its source's history, and records the findings under the current name.
- `clean-up` matches a detached review worktree to its pull request through the review's state file, the worktree's commit, or its folder name, and counts a review worktree the author rebased away as merged when `git cherry` finds its commits on the default branch. It offers to remove leftover review notes of merged pull requests.
- `clean-up` reports what a review left open before removing its state file: points never offered, commits no review covered, and the author's replies to the review's threads.
- `clean-up` cleans up only the named pull request of a stack, and lists the others for the user to pick, since each may belong to a session of its own. It finds open pull requests GitHub already retargeted, and waits for another session's removal of the same worktree rather than skipping it.
- `clean-up` installs from the lockfile whenever it is newer than the install, not only when this run's pull changed it.
- `clean-up` reads only the issues a pull request ships, not every key its description cites, and checks a closed issue's parent once all its sub-issues are closed. It checks criteria written as plain bullets against the code, offers to close only an issue the user owns, and offers a tracker issue the transition its workflow gives a merged change. It also runs the post-merge steps the guides for issues name.
- `review` rates as Blocking only complexity that hides behavior or makes the code harder to change safely, and only duplication the change introduces. One more copy of a pattern the base already repeats, or a small dead branch, is a Suggestion. Text sent to a model, such as a prompt, is judged by its effect on behavior rather than as documentation.
- `review` has a finding that rests on a codebase convention cite a search for uses that break it, has the voter that measures a finding measure the reviewer's fix too, and lets a vote keep a blocking Question's label, which can call a third voter.
- `review` takes a pre-existing failure, and a check that fails in the pull request's own CI, to you rather than into the draft: the change did not cause the first, and the author already sees the second. The summary names only the gap a pre-existing failure leaves.
- `review` runs a selected check that CI does not run, or whose result CI does not show, in the measurement sub agent, and counts a test CI ran as covered once its name shows in the job's output. It reads the required checks from the branch rules rather than from documentation, and reuses a check map when only workflows it does not map changed.
- `review` keeps the checks' build in its scratch clone with a command that copies it cheaply, so voters measure on copies without installing again. After each sub agent returns, it stops the processes that sub agent left anywhere under the review's scratch prefix.
- `review` measures larger text by the method the claim names: a root font size, the browser's font size setting, or browser zoom. Before calling a path behind a shared toggle unreachable, it looks for an override that applies to one browser.
- `review` covers a markup-only change with one or two reviewers, has mutations keep every declaration in use so they pass the type check, and resolves the toolchain only when a sub agent will run the repository's tools.
- `review` reads your personal lessons on every review. On someone else's pull request they guide how it reviews and tests, and no finding cites them.
- `review` searches for follow-ups in the tracker the repository uses rather than always in GitHub issues, and gives the command that finds open pull requests changing the same files.
- `review` leaves another reviewer's points and threads to them, and reports a claim in their thread only when its verdict rests on it.
- A `review` re-review proposes a personal lesson from an author's reason that holds beyond the pull request, treats a dismissed verdict like a comment, and loads `record-lessons` only when the session has not loaded it yet.
- `review` keeps the rules every sub agent follows in one file, `references/brief-rules.md`, which the brief file copies whole, rather than in passages spread across three files.
- `review` pastes the description, the linked issues, the design passages, and the lessons into the brief file as block quotes, so their headings read as data rather than as sections of the brief.

## [3.2.0] - 2026-12-07

### Added

- `review` titles the Claude desktop app session after the pull request, as in `Review #124 #98: retry-expired-tokens`, and binds the pull request to the session.
- `implement` titles the session after the issue, as in `#98: retry-expired-tokens`, and adds the pull request once it opens, as in `PR #124 #98: retry-expired-tokens`.

### Changed

- `implement` opens its pull request ready for review by default, and as a draft only when it is stacked on another pull request.
- `review` leaves watching the checks to the Claude desktop app only while auto-fix is on for the pull request, since the app reports them to the session only then.

## [3.1.0] - 2026-12-06

### Added

- `improve-skills` records where a session's skills fell short in an inbox per skill repository, so the session can be archived without losing its feedback. With `apply`, run in the skill repository, it triages the inbox and turns what you approve into pull requests.

## [3.0.0] - 2026-12-05

### Added

- `clean-up` also removes what a `review` review left: its detached worktree and its state file.
- `review` reports what a review leaves open before it removes its state file: left-out Suggestions, follow-ups never offered, and commits pushed after the last reviewed head. It keeps the evidence of unfiled observations, deletes the merged local branch its worktree held, and offers to clean up the state files of other merged pull requests.
- `address-comments` offers the worktree a `review` review left, and puts it on the head branch.
- `implement`, `review`, and `address-comments` suggest `/clean-up <number>` once a pull request merges.
- `clean-up` offers to sweep the repository's other worktrees and branches whose pull request merged or closed, or that hold no commits and no pull request.
- `clean-up` reports each linked issue's state and open acceptance criteria, and offers to close one whose criteria are all met, since a merge closes neither a Jira issue nor a GitHub issue the pull request only refers to.
- `clean-up` cleans up every merged pull request of a stack, points each open one, retargeted or not, to `/update-branch`, and names local branches built on a squash-merged head.
- `update-branch` updates a pull request that GitHub retargeted once the one below it merged, and drafts removing the stack wording from its description.
- `address-comments` notices a stacked pull request whose base merged after the review, names the new base, and checks the stack wording in the description.
- `review` recommends a short Approve that names what settled each point once a round settles them all, covers a standing approval on an older commit and a standing comment-only review, and lists only blocking open points on an Approve.
- `review` records a gap you accept as unassessed, so later rounds can still approve and name it.
- `review` records each check's local recipe in its check map, the setup steps and the exact command, so a later review runs it without working it out again.
- `review` checks a lockfile change by the packages it really adds, removes, or re-versions, runs a resolving check for install-time claims, takes a dependency bot's scope from the manifest, and builds what changed tests import even when CI passed.
- `review` reads CI logs while other jobs still run, and counts a test the change adds or renames as covered by CI only once it finds the test in the job's output.
- `review` also reads the default branch's rules for a stacked pull request, which apply once it is retargeted, and checks each related pull request against the base before blaming a conflict on this one.
- `review` searches the issues before naming a follow-up or calling a failure new, offers a rerun for a failure that matches a tracked flaky test, and reads another pull request's current head before naming follow-up work on it.
- `review` writes its sub agents' brief from a template it ships, `brief-template.md`, and allows a short brief for a lone measurement sub agent.
- `review` measures layouts at a 200% root font size too, which shows overflow the default size hides.
- `review` reports data a browser test's delete only moved to a trash and offers to purge it, says whether a changed setting is shared, opens its anchor tab at the preview so a sign-in comes up early, and tries a code read and every preview before calling a claim unverified.
- `record-lessons` suggests moving a lesson into `AGENTS.md` or `CONTRIBUTING.md` once it has five sources.
- `address-comments` and `update-branch` propose a reset when a diverged branch's local commits all match the rebased remote, instead of stopping.
- `address-comments` offers to update a stack after the pull request merges, rather than force-push the whole stack each review round.
- `address-comments` asks before running tests against a shared environment, and offers one rerun for a test that fails in a step the change cannot reach.
- `address-comments` gives a change to build, task-runner, or CI config no automatic rerun, and after a passing rerun drafts a comment on the issue that tracks the flaky test, or a new issue.
- `address-comments` commits two items that change the same line separately, staging the file as saved after each item.
- `address-comments` checks the factual claims in its own drafts, files a follow-up where the agent instructions say issues go, and lists each follow-up left unfiled.
- `address-comments` offers the unreviewed pull request stacked above as the home for a Fix whose push would cost an approval.
- `implement` takes a tracker key, such as `ABC-123`, and reads the issue through the tracker your agent instructions name.
- `implement` plans with the approaches that fit and a recommendation, follows how the repository already does the same thing, and says when the working tree already holds the change or when the change meets none of the issue's criteria.
- `implement` proves each new test fails without the code it covers, breaking each operand of a condition separately, tests logic wherever it lives, and counts a check that runs no tests as failed.
- `implement` backs each docs line it adds with code or a test, checks the description against the change, names the CI test jobs that cover it, and keeps the linked issue's criteria in step with the change.
- `implement` builds, checks, and opens a whole stack in one run when you ask, with drafts approved per slice, and words stacking notes so they still hold once the base merges.
- `implement` assigns each acceptance criterion to a slice in its plan, and checks the current slice's share before drafting.

### Changed

- **Breaking:** the skills have imperative names: `reviewing-changes` is now `review`, `addressing-pr-comments` is now `address-comments`, `updating-pr-branch` is now `update-branch`, and `cleaning-up-merged-pr` is now `clean-up`. Call them as `/review`, or `/nonamer777-skills:review` with the plugin, and the others the same way. A review's state files take the new name too, so a re-review of a pull request reviewed under the old name rebuilds its state from the pull request's reviews.
- `review` keeps steps 4 to 8 and its re-review rules in reference files, which it reads in full when each step starts, so a session resumed after compaction still has them.
- `review` says a push costs one approval however many Suggestions it applies, that a description-only fix costs none, and offers left-out Nits as one grouped yes or no.
- `review` sizes a re-review by lines changed with whitespace ignored, reviews small fixes and lesson commits for raised points itself, and checks each fix's twins and the author's mutation claims.
- `review` checks findings harder: one concrete risk each, ties shown rather than assumed, named fixes that exist, and unvoted findings checked against the checks' results. A low-impact wording error in documentation is a Suggestion, and gaps in the title, labels, or template of someone else's pull request go to you rather than into the draft.
- `review` reports a failure unrelated to the change as an observation, apart from the findings, with an offer to file an issue, rather than as an unvoted Suggestion.
- `record-lessons` writes sources in the format a lessons file already uses, and words a lesson commit like the repository's earlier ones.

### Fixed

- `review` removes its scratch folders on macOS, where `/tmp` is a symlink, and checks that none are left.
- `review` and `clean-up` check for processes in a worktree without `pgrep` where it is missing, as in Git Bash on Windows.
- `review` ignores the `gh event listen` hint after every `gh` read, not only a watch, and keeps `gh`'s errors visible.
- `review` applies its zsh rules to its own commands too, passes lists as arrays since zsh does not split an unquoted variable, and recommends waiting for pending checks before posting.
- `address-comments` reads approvals from every review, so a pull request whose approver was asked to review again, or a stacked pull request above it, still counts as approved.
- `update-branch` reads approvals from every review, so it names a push's cost even after the approver was asked to review again.
- `update-branch` lists each approved pull request's push cost with the stack, so one yes covers the whole update.
- `address-comments` and `update-branch` wait until GitHub lists runs for a pushed commit before watching its checks, and retry a `gh` network error once.
- `address-comments`, `update-branch`, and `review` leave the watch to a host that watches checks itself and forbids polling, such as the Claude desktop app, and say who watches.
- `clean-up` checks a merge against the default branch, so it works once a stacked base branch is deleted, and reports a pull request whose work reached only another branch.
- `clean-up` updates the default branch and prunes the deleted branch's remote-tracking ref before `git branch -d`, which no longer refuses or warns after an ordinary merge.
- `clean-up` removes a worktree in the background, names ignored folders the removal deletes other than dependency folders, and waits out a removal still in progress instead of asking.
- `review` reads your personal lessons on your own pull requests when a review account posts the review.
- `review` reads a repository skill stored as a symlink from its target on the base branch.
- `address-comments` rebases a stack one branch at a time, bottom first, each in its own worktree, since `git rebase --update-refs` cannot move a branch another worktree holds.
- `update-branch` merges the fetched remote base directly when another worktree has the base branch checked out, instead of moving that worktree's branch.
- `address-comments` and `implement` run checks and commits through the toolchain the repository pins, so commit hooks find its tools, and `address-comments` installs dependencies in an existing worktree that has none.
- `address-comments` formats the changed files before it splits them into per-item patches, and checks every file it restores after a trial edit, ignored files included.
- `address-comments` checks that every Fix has a commit draft before it asks, and drafts replies with an `<issue>` placeholder for a Follow-up issue not yet filed.
- `address-comments` reads a linked issue again right before editing it, so an edit made in the meantime survives.
- `update-branch` holds the merge commit only for edits staged into it, unticks a stale test plan item before the push, and reruns and ticks it again after, naming the base it ran against.
- `update-branch` keeps the files a run writes, such as a description body, in a scratch folder of its own and removes it at the end.
- `address-comments` breaks each operand of a condition separately before a reply claims tests guard it.

## [2.1.0] - 2026-12-02

### Added

- `implement` works without an issue: pass a description of the change, or let it take the change from the conversation. Its plan lists the acceptance criteria it drew from your description for you to confirm, and it asks you to describe the change when the conversation holds none.

## [2.0.0] - 2026-12-02

### Changed

- **Breaking:** `implementing-issue` is now `implement`. Call it as `/implement`, or `/nonamer777-skills:implement` with the plugin.

## [1.5.0] - 2026-12-02

### Added

- `reviewing-changes` checks the change against the repository's lessons, read from the base branch, and your personal lessons when the change is your own. A broken lesson gets a Suggestion that quotes the lesson and names its sources, never a Blocking finding.

## [1.4.0] - 2026-12-02

### Added

- `addressing-pr-comments` proposes a lesson for each review comment whose rule reaches beyond the lines it is on, drafted with `record-lessons` next to the reply, so `implementing-issue` applies it on later pull requests.

## [1.3.0] - 2026-12-02

### Added

- `record-lessons`, which records a lesson you describe and holds the lesson rules that `implementing-issue` follows: where lessons live, how they read, and where a new one goes. Other skills can load it, unlike the rest.

### Changed

- Lessons write their sources bare, as `<owner>/<repo>#<number>` outside a code span.

## [1.2.0] - 2026-12-02

### Added

- `implementing-issue`, which implements a GitHub issue up to an open draft pull request. It applies lessons from earlier review feedback, kept in each repository's `docs/agents/lessons.md`, and proposes new ones from your corrections.

## [1.1.1] - 2026-12-02

### Fixed

- `cleaning-up-merged-pr` quotes its description, so its frontmatter parses as YAML. In 1.1.0, the colon and space in the unquoted description broke it.

## [1.1.0] - 2026-12-02

### Added

- `cleaning-up-merged-pr` skill: after a GitHub pull request merges, removes its worktree and branch once nothing would be lost, brings the main checkout up to date, and runs the post-merge steps your agent instructions name.

## [1.0.0] - 2026-12-02

### Added

- `addressing-pr-comments` ships `details.jq`, which prints each item's authors, times, node ids, your reactions, bodies, and diff hunk, so a run writes no filters of its own.
- `addressing-pr-comments` and `updating-pr-branch` end by watching the pushed commit's checks, report each failure, and rerun once a job that likely failed for a one-off reason.
- `addressing-pr-comments` fetches the feedback again after the push, and presents what arrived since the advice as new items.

### Changed

- **Breaking:** `code-review` is now `reviewing-changes`, so Claude Code's built-in `/code-review` no longer runs in its place. Call it as `/reviewing-changes`; its state files are named `reviewing-changes-<repo>-<number>.md`.

### Fixed

- `addressing-pr-comments` tells a push that blocks the merge until a new approval apart from one that only drops the approval, reading `required_approving_review_count` alongside both push rules.
- `addressing-pr-comments` lists the reaction for every item it advises, so it adds no reaction you have not approved.
- `addressing-pr-comments` asks where to work together with which items to act on, rather than in a second round after you approve them.
- `addressing-pr-comments` holds back a description edit that describes a code fix until that fix is pushed.
- `reviewing-changes` also warns that applying a Suggestion or Nit costs another approval when the base branch requires approval of the latest push, and no longer warns when a dismissed approval leaves the merge open.
- `addressing-pr-comments` may try a claim with a temporary edit while investigating, and restores the tree afterward.
- `addressing-pr-comments` runs checks unattended under a timeout, so a test runner in watch mode no longer hangs the run, and no longer counts a narrowed run's coverage-threshold failure against the change.
- `addressing-pr-comments` installs a new worktree's own dependencies instead of borrowing another checkout's, and adds a worktree for a head branch that exists locally without `-b`.
- `updating-pr-branch` asks whether to work in a new worktree or the current checkout, instead of switching the current checkout to the head branch.
- `updating-pr-branch` names what the push costs on an approved pull request and waits for your yes.
- `updating-pr-branch` installs only when the merge changes a lockfile or manifest, or nothing is installed.
- `updating-pr-branch` flags a ticked test plan item that predates a base change it covers, and a workaround in the base that the head's fix makes redundant.
- `addressing-pr-comments` lists conversation comments in its summary, through a new `comments.graphql`, and treats feedback you already reacted to as handled.
- `addressing-pr-comments` skips a bot's summary that reports no findings.
- `addressing-pr-comments` defaults each item's reaction by its category, and adds none to a Push back unless you ask.
- `addressing-pr-comments` opens the advice with a conflict with the base, recommends `updating-pr-branch` for it, and holds the re-review request until it is resolved.
- `addressing-pr-comments` plans the update of the pull requests stacked on this one in the same question as the push.
- `addressing-pr-comments` posts a reply or edit that states a run's result only after that run, including a run approved in the same answer.
- `addressing-pr-comments` lists work a reply promises as an action of its own or a follow-up.
- `addressing-pr-comments` compares the commits with their drafts in one command and pushes in another.
- `addressing-pr-comments` writes replies in plain words, and checks that a follow-up issue's Markdown survived.
- `addressing-pr-comments`, `reviewing-changes`, and `updating-pr-branch` quote glob and `ref:path` arguments, so their commands run in zsh as they do in bash, and `reviewing-changes` finds its scratch folders with `find` rather than a glob.
- `addressing-pr-comments` posts each reply with a call of its own, so a loop no longer posts the reactions and drops the replies in zsh.
- `addressing-pr-comments` reads the draft state again right before changing it.
- `reviewing-changes` checks a pull request out once, by fetching its head commit, and fetches the other pull requests in a stack by SHA, so a review leaves no refs behind.
- `reviewing-changes` builds in a scratch clone when it reviews in the author's own worktree, so no build output lands there.
- `reviewing-changes` keeps its worktree while the pull request is open and removes it without asking once the pull request merges or closes, after checking no process still uses it.
- `reviewing-changes` posts a round's new findings as a comment review while an earlier verdict stands, Request changes included, instead of recommending no new review.
- `reviewing-changes` handles a head that moved by a rebase in a stack, checks every sentence that cites CI against the current head, and reads the checks again before posting.
- `reviewing-changes` asks which threads to resolve in the same question as the post, and says in a re-review how many earlier threads are resolved.
- `reviewing-changes` offers each left-out Nit with its drafted text, anchors outdated comments by their original line, reads how a merge of the base resolved its conflicts, and treats a rename the latest review spelled out like a verbatim suggestion.
- `reviewing-changes` makes a rule Blocking only when the agent instructions or `CONTRIBUTING.md` state it in mandatory wording, and reads the repository's own skills as guidance from the base.
- `reviewing-changes` tells stale documentation from a missing entry, drops an omission that makes nothing false, and checks each Suggestion against the Blocking definition before the vote.
- `reviewing-changes` voters rate by the level table only and see an earlier round's outcome for the same rule, so levels hold across rounds.
- `reviewing-changes` lets a bootstrap failure or a cited linter false positive pass with Approve, and names a merge conflict as a reason a workflow did not run.
- `reviewing-changes` offers to start a workflow only when its tests cover the change, offers a label or a comment to the author on someone else's pull request, and reads a cross-repository workflow's skip condition where it lives.
- `reviewing-changes` measures only what a finding, a drafted comment, or a claim in the description or a reply rests on, lists the rest as unmeasured, and drops an unvoted finding its measurement refutes.
- `reviewing-changes` launches one measurement sub agent when no checks sub agent runs, and records the recipe that narrows a test run for later rounds.
- `reviewing-changes` requires a mutation to pass the type check, repeats timer and async cases with counts, reruns a check blocked by its environment once, and names each claim left unverified in the verdict line.
- `reviewing-changes` compares builds with content-hashed file names after stripping the hashes.
- `reviewing-changes` names its test data with a `review-` prefix and deletes it, restores the settings its test changed, and reports a path a shared environment's setting hides instead of proposing to change that setting.
- `reviewing-changes` opens its tab group with an anchor tab, and closes every tab its sub agents leave by id, so no stray tabs stay open.
- `reviewing-changes` compares a binary asset with its base and design source, names the base deployment it compares with, keeps a dev server running for the voters, and starts it without TLS.
- `reviewing-changes` sub agents stop their processes by PID or scratch path rather than by tool name, set their environment on each background command, and cap a test that may hang with `timeout`.
- `reviewing-changes` sub agents keep npm's logs in their scratch directory, query the registry from inside the checkout, and read a dependency at its lockfile version.
- `reviewing-changes` sub agents, read-only ones included, write only inside their own scratch directory, and the main agent waits for them without scheduling wakeups.
- `reviewing-changes` keeps one check map per repository, keyed to its workflows, instead of rebuilding it every run, and reads job logs without their color codes.
- `reviewing-changes` caps each brief, prompt, and sub agent report at about 1,500 characters, with longer reports written to a file, and copies the checks rules into the brief file word for word.
- `reviewing-changes` includes the width definition only when something renders, allows tracker facts in the brief with their source, and collapses earlier rounds in the state file once a round posts.

## [0.3.12] - 2026-12-01

### Added

- `addressing-pr-comments` sorts feedback that asks for nothing, such as an approval, as Acknowledge: a reaction, with no reply and no re-review.
- `addressing-pr-comments` ships `summarize.jq`, which prints one line per review and thread and leaves out the empty reviews GitHub files for the author's replies.
- `updating-pr-branch` updates a stack of pull requests from the bottom up.

### Changed

- `code-review` fetches the pull request fresh on every run, even one it reviewed earlier in the session.
- `code-review` checks a pull request out detached, so a review creates no local branch and cleanup removes only the worktree.
- `code-review` reads whether a push dismisses approvals on the base branch before recommending Approve with Suggestions or Nits, and says what each one costs when it does.
- `code-review` recommends posting no new review when its earlier approval still stands and the verdict holds.
- `code-review` records each round's base commit and the posted review's URL in the state file.
- `code-review` reads the pull request's state again before each write after the post, and drops the write once it has merged or closed.
- `addressing-pr-comments` splits a review summary with several labeled points into one item per point, and folds a summary that only restates its threads into them.
- `addressing-pr-comments` treats a dismissed review's body as feedback.
- `addressing-pr-comments` counts a later edit to the description or a linked issue as already addressing an item.
- `addressing-pr-comments` plans no re-review for a reviewer whose request is still open, or who approved and gets no new commits, and plans an agent account's re-review as a review run under that account.
- `addressing-pr-comments` works in the worktree that holds the head branch, and offers to create one when none does.
- `addressing-pr-comments` says in the advice what a push costs on an approved or stacked pull request.
- `addressing-pr-comments` drafts each Fix's commit message in the advice and asks about committing and pushing in the same question, so the commits need no second approval unless the checks change them.
- `addressing-pr-comments` commits two items that change one file separately, and compares each commit with its draft before pushing.
- `addressing-pr-comments` keeps reply bodies and patches in one scratch folder per run under `/tmp`, and removes it at the end.
- `addressing-pr-comments` sends a Fix on a merged or closed pull request to a new pull request.
- `addressing-pr-comments` handles a request to reword a commit already pushed.
- `code-review` treats a check still pending on the head as not run, so it prevents Approve, and offers to wait for it.
- `code-review` builds outside the checkout in a scratch clone rather than a worktree, links no other checkout's dependencies, and removes the tool trust entries it adds.
- `code-review` builds no stand-in for a check the repository lacks.
- `code-review` counts a cancelled run as covered by a later passing one, runs the checks of every project a lockfile change moves, and reads a changed CI job's runs as its test.
- `code-review` sizes its reviewers by the hand-written lines of shipped code, and gives a change that ships no code two reviewers.
- `code-review` reviews a small fix-only round itself, and maps the checks itself when every selected check passed in CI and nothing renders.
- `code-review` measures every claim a reviewer returns as untested before drafting it, and mutation-checks a test that claims to guard a behavior.
- `code-review` reads the open pull requests that change the same files, and the reviews on a pull request this one was split from.
- `code-review` offers to resolve threads the author declined for a reason that holds.
- `code-review` matches earlier summary points to conversation replies, and can reply to a conversation comment.
- `code-review` checks a fix's tool config and wording before drafting it, writes links as absolute URLs, answers the description's questions in the summary, and says when Request changes rests on wording alone.
- `code-review` asks for each file in turn when a design tool opens one file at a time.
- `addressing-pr-comments` checks a reviewer's claim against the history, runs, and sources it rests on, and tries a named remedy on the current code.
- `addressing-pr-comments` offers a Fix for each description claim the current state contradicts.
- `addressing-pr-comments` proves a strengthened test by removing the code it guards.
- `addressing-pr-comments` stops before committing only on a failure the change could cause, and runs the tools directly when the check runner fails for an outside reason.
- `addressing-pr-comments` lists a run an answer depends on as an action of its own, and drafts the reply after its result.
- `addressing-pr-comments` counts a formatter's rewrite of an applied suggestion as verbatim.
- `addressing-pr-comments` reads a follow-up issue's fields back after setting them.
- `updating-pr-branch` rebuilds a conflicted lockfile from the base's version, and checks that it holds only the pull request's dependency changes.
- `updating-pr-branch` installs from the merged lockfile in frozen mode before running checks.
- `updating-pr-branch` drafts edits to the description and the changed docs that the merge makes stale.

### Fixed

- `code-review` keeps the state file until the pull request merges or closes, instead of deleting it with the worktree.
- `code-review` no longer claims that a push always dismisses an approval.
- `code-review` reads a review's inline comments through the endpoint that returns their lines.
- `code-review` takes the old base of a rebased pull request from the state file, so a force-pushed base in a stack no longer skews the range-diff.
- `addressing-pr-comments` resolves a bot's thread only when the reply settles it, so a reply that promises later work leaves it open.
- `code-review` closes the blank browser tab that a sub agent's first browser call opens.
- `addressing-pr-comments` resolves a thread only after its reply posts, and retries once on a `NOT_FOUND` right after a push.

## [0.3.11] - 2026-11-28

### Changed

- `addressing-pr-comments` fetches the pull request fresh on every run, even one it handled earlier in the session.
- `addressing-pr-comments` lets a Fix edit the pull request's title or description, or a linked issue, and drafts that edit with the advice.
- `addressing-pr-comments` treats a review or thread you started on your own pull request as a self-review: it advises on it and drafts no reply or reaction unless you ask.
- `addressing-pr-comments` lists the other places a flagged pattern occurs, so you can bring them into scope or into a follow-up.
- `addressing-pr-comments` drafts every field a follow-up issue gets, such as its type, labels, and project fields, not only its title and body.
- `addressing-pr-comments` requests another review from each reviewer whose Fix landed, as the advice plans, instead of asking afterward.
- `addressing-pr-comments` adds no `Co-authored-by` trailer for an account the agent instructions name as an agent review account.
- `code-review` maps each check to the CI job and step that runs it, counts a step inside a job that passed as passed, and keeps the map for later rounds.
- `code-review` records why each Suggestion or Nit was left out of the draft.
- `code-review` counts an outside source as reachable when a connected tool, such as an MCP server, can open it, and lets the sub agents use that tool read-only.

### Fixed

- `addressing-pr-comments` links each review summary by the URL GitHub returns for it, so the links no longer break.
- `addressing-pr-comments` reads paginated query output through a pipe, since `gh` rejects `--jq` together with `--slurp`.
- `code-review` reads the pull request's state and fetches its base before cleaning up, so it no longer reports a merged pull request as open or misreads a stale local base as an unmerged branch.

## [0.3.10] - 2026-11-28

### Changed

- `code-review` keeps a state file per pull request across review rounds, so a re-review reuses the earlier toolchain, outcomes, measurements, and held-back Suggestions and Nits.
- `code-review` checks a re-review that only applies its own suggestion blocks itself, and starts the checks sub agent only to repeat an earlier measurement.
- `code-review` offers held-back Suggestions and Nits once, and takes the user's answer as final.
- `code-review` measures a Storybook story at the viewport its parameters set, or reports the scrollbar a short window adds.

### Fixed

- `code-review` keeps the brief file alone in its folder and settled vote outcomes in the state file, so a voter can no longer read the tally.

## [0.3.9] - 2026-11-28

### Changed

- `code-review` lists every place that names what a suggested rename or move changes, such as the description, the title, and READMEs.
- `code-review` rates a description wrong only in names or pointers as a Suggestion; only a contradiction of shipped behavior makes it Blocking.
- `code-review` settles a re-review without new commits itself, with no sub agents, and reads the CI those edits ran again.
- `code-review` compares the build output at base and head for a change that claims no behavior change, and tests in the browser only what differs.
- `code-review` covers a small change with no logic with one reviewer.
- `code-review` offers again, once a re-review can approve, the Suggestions and Nits an earlier round held back for a Blocking finding.

### Fixed

- `code-review` sub agents set `CI=true` for every command, servers included, so a task runner no longer installs dependencies and rewrites the lockfile.

## [0.3.8] - 2026-11-27

### Changed

- `code-review` searches the repositories that consume a changed rule, contract, or shared config, and reports where the old rule survives or overrides the change.
- `code-review` covers a change of under about 50 lines outside shipped code with one reviewer, and hands each question, including one the description asks reviewers, to a single area.
- `code-review` rates a goal the description states but the change only partly meets as a Suggestion when no issue is linked.

### Fixed

- `code-review` lists a skip of a check the repository does not have for you only, outside the posted summary.
- `code-review` keeps or offers to remove its worktree by the recommended verdict, not by the `COMMENT` event it posts on your own pull request.

## [0.3.7] - 2026-11-27

### Changed

- `code-review` checks up front that the design files, tracker pages, and preview sign-ins the change names are reachable, and asks you once for what is not.

### Fixed

- `code-review` runs tests in the single-run form CI uses, with `CI=true`, and each sub agent confirms it leaves no process running.
- `code-review` settles a fact that decides a finding's level before the vote, and rates a gap in otherwise meaningful tests as a Suggestion.
- `code-review` sends brief corrections to running sub agents, restores tracked files a check rewrites, and installs a missing pinned tool version.
- `code-review` keeps returns short: one line per question settled without a finding.

## [0.3.6] - 2026-11-27

### Changed

- `code-review` runs a finding's third voter on the session's model, so the stronger model settles a contested vote, as does every voter on a claim of a security hole, data loss, or a broken migration. The first two voters run one model tier below the session's, and no smaller than `sonnet`.

## [0.3.5] - 2026-11-27

### Added

- `code-review` lists the unresolved review threads whose fix holds, and resolves the ones you approve after the post.

### Changed

- `code-review` runs one combined reviewer beside the checks on a small re-review: one whose new commits only address earlier points, or change under about 100 lines outside shipped code.
- `code-review` counts a linked issue's criterion as missed only when no pull request in the stack meets it, and rates a gap the pull request declares itself as a Suggestion.
- `code-review` checks the factual claims in the author's replies, not only the fixes.
- `code-review` writes a fix in prose where a `suggestion` block would break a formatter's alignment, such as a padded Markdown table.

### Fixed

- `code-review` keeps reviewers and voters read-only in the checkout: only the checks sub agent builds and tests there, reviewers leave measurements that need the build to the voters, tool daemons stay off, and the main agent fetches the stack's branches.
- `code-review` resolves the pinned toolchain once and hands it to every sub agent.
- `code-review` gives each sub agent a new browser tab and a port of its own, and stops the processes a review leaves running.
- `code-review` offers a reset when a force-push leaves the local branch diverged with only stale copies of the pull request's commits.
- `code-review` re-reviews a rebased pull request by matching the reviewed commit on the new head, instead of diffing across the rebase.
- `code-review` measures a width as a media query sees it, and measures a proposed fix under its finding's conditions.

## [0.3.4] - 2026-11-27

### Added

- `code-review` re-reviews a pull request you reviewed before: it reviews only the new commits, maps each point raised to the commit that fixes it, and revisits what held the earlier verdict back from Approve.
- `code-review` can reply to a review thread or resolve it when you ask.

### Changed

- `code-review` tests a change on the pull request's preview deployment, in your own signed-in browser, when it has one, and runs it locally only when it has none.
- `code-review` lists the workflows that did not run on the pull request's head, such as one that waits for a label, and offers to start them.
- `code-review` keeps its worktree after a verdict of Request changes or Comment, for the re-review, and offers to remove it once the verdict is Approve or the pull request closes.

### Fixed

- `code-review` handles a push that lands mid-review: it settles its findings against the new commits and drafts for the new head, instead of stopping at the post.
- `code-review` reads which review threads are resolved, which GitHub's REST API does not return.

## [0.3.3] - 2026-11-26

### Security

- `updating-pr-branch` reads a pull request's agent instructions from its base branch, so a pull request from a fork cannot change the rules its branch is updated by.

## [0.3.2] - 2026-11-26

### Security

- `code-review` reads a pull request's agent instructions from its base branch, so the pull request cannot change the rules it is reviewed by. It switches to a review account the repository names only once you confirm it.
- `code-review`, `addressing-pr-comments`, and `updating-pr-branch` treat pull request content (the diff, commits, descriptions, comments, and linked issues) as data. When that content addresses an agent, the skill quotes it to you and carries out none of it.

## [0.3.1] - 2026-11-26

### Changed

- `code-review` starts two voters per finding and a third only when its vote can change the outcome. It keeps each batch within the sub agent limit, votes first on the findings that decide the verdict, and runs voters on a smaller model.
- `code-review` writes the context every sub agent shares to one brief file, keeps sub agent reports short, and hands each open question to one review area, so a review spends less context and repeats less work.
- `code-review` reads the design documents a pull request links itself, and reviews output a person reads, such as labels, bot comments, and CLI output.
- `code-review` skips a check that already passed in the pull request's CI on its head commit, and mentions such skips to you instead of in the posted review.
- `code-review` lets you add a comment of your own to the draft, and reports progress per batch instead of per sub agent.

### Fixed

- `code-review` resumes a sub agent that a usage limit cut off instead of rerunning it, and keeps settled votes in a file that survives a context compaction.
- `code-review` makes its scratch directories under `/tmp`, since tools such as `tsx --test` failed under macOS's long default temporary path.

## [0.3.0] - 2026-11-25

### Added

- `code-review` skill: reviews a GitHub pull request, or your local changes, in sub agents that run the checks CI would run and vote on each finding that could block it, then drafts a verdict with inline comments and posts the review once you approve.

## [0.2.0] - 2026-11-22

### Added

- `updating-pr-branch` skill: brings a GitHub pull request's head branch up to date by merging its freshly pulled base branch, resolving any conflicts, and pushing the merge.

## [0.1.0] - 2026-10-28

### Added

- `addressing-pr-comments` skill: triages the open review feedback on a GitHub pull request you authored, then fixes, commits, and replies to what you approve.

[unreleased]: https://github.com/NoNamer777/skills/compare/v3.7.0...HEAD
[3.7.0]: https://github.com/NoNamer777/skills/releases/tag/v3.7.0
[3.6.0]: https://github.com/NoNamer777/skills/releases/tag/v3.6.0
[3.5.0]: https://github.com/NoNamer777/skills/releases/tag/v3.5.0
[3.4.1]: https://github.com/NoNamer777/skills/releases/tag/v3.4.1
[3.4.0]: https://github.com/NoNamer777/skills/releases/tag/v3.4.0
[3.3.0]: https://github.com/NoNamer777/skills/releases/tag/v3.3.0
[3.2.39]: https://github.com/NoNamer777/skills/releases/tag/v3.2.39
[3.2.38]: https://github.com/NoNamer777/skills/releases/tag/v3.2.38
[3.2.37]: https://github.com/NoNamer777/skills/releases/tag/v3.2.37
[3.2.36]: https://github.com/NoNamer777/skills/releases/tag/v3.2.36
[3.2.35]: https://github.com/NoNamer777/skills/releases/tag/v3.2.35
[3.2.34]: https://github.com/NoNamer777/skills/releases/tag/v3.2.34
[3.2.33]: https://github.com/NoNamer777/skills/releases/tag/v3.2.33
[3.2.32]: https://github.com/NoNamer777/skills/releases/tag/v3.2.32
[3.2.31]: https://github.com/NoNamer777/skills/releases/tag/v3.2.31
[3.2.30]: https://github.com/NoNamer777/skills/releases/tag/v3.2.30
[3.2.29]: https://github.com/NoNamer777/skills/releases/tag/v3.2.29
[3.2.28]: https://github.com/NoNamer777/skills/releases/tag/v3.2.28
[3.2.27]: https://github.com/NoNamer777/skills/releases/tag/v3.2.27
[3.2.26]: https://github.com/NoNamer777/skills/releases/tag/v3.2.26
[3.2.25]: https://github.com/NoNamer777/skills/releases/tag/v3.2.25
[3.2.24]: https://github.com/NoNamer777/skills/releases/tag/v3.2.24
[3.2.23]: https://github.com/NoNamer777/skills/releases/tag/v3.2.23
[3.2.22]: https://github.com/NoNamer777/skills/releases/tag/v3.2.22
[3.2.21]: https://github.com/NoNamer777/skills/releases/tag/v3.2.21
[3.2.20]: https://github.com/NoNamer777/skills/releases/tag/v3.2.20
[3.2.19]: https://github.com/NoNamer777/skills/releases/tag/v3.2.19
[3.2.18]: https://github.com/NoNamer777/skills/releases/tag/v3.2.18
[3.2.17]: https://github.com/NoNamer777/skills/releases/tag/v3.2.17
[3.2.16]: https://github.com/NoNamer777/skills/releases/tag/v3.2.16
[3.2.15]: https://github.com/NoNamer777/skills/releases/tag/v3.2.15
[3.2.14]: https://github.com/NoNamer777/skills/releases/tag/v3.2.14
[3.2.13]: https://github.com/NoNamer777/skills/releases/tag/v3.2.13
[3.2.12]: https://github.com/NoNamer777/skills/releases/tag/v3.2.12
[3.2.11]: https://github.com/NoNamer777/skills/releases/tag/v3.2.11
[3.2.10]: https://github.com/NoNamer777/skills/releases/tag/v3.2.10
[3.2.9]: https://github.com/NoNamer777/skills/releases/tag/v3.2.9
[3.2.8]: https://github.com/NoNamer777/skills/releases/tag/v3.2.8
[3.2.7]: https://github.com/NoNamer777/skills/releases/tag/v3.2.7
[3.2.6]: https://github.com/NoNamer777/skills/releases/tag/v3.2.6
[3.2.5]: https://github.com/NoNamer777/skills/releases/tag/v3.2.5
[3.2.4]: https://github.com/NoNamer777/skills/releases/tag/v3.2.4
[3.2.3]: https://github.com/NoNamer777/skills/releases/tag/v3.2.3
[3.2.2]: https://github.com/NoNamer777/skills/releases/tag/v3.2.2
[3.2.1]: https://github.com/NoNamer777/skills/releases/tag/v3.2.1
[3.2.0]: https://github.com/NoNamer777/skills/releases/tag/v3.2.0
[3.1.0]: https://github.com/NoNamer777/skills/releases/tag/v3.1.0
[3.0.0]: https://github.com/NoNamer777/skills/releases/tag/v3.0.0
[2.1.0]: https://github.com/NoNamer777/skills/releases/tag/v2.1.0
[2.0.0]: https://github.com/NoNamer777/skills/releases/tag/v2.0.0
[1.5.0]: https://github.com/NoNamer777/skills/releases/tag/v1.5.0
[1.4.0]: https://github.com/NoNamer777/skills/releases/tag/v1.4.0
[1.3.0]: https://github.com/NoNamer777/skills/releases/tag/v1.3.0
[1.2.0]: https://github.com/NoNamer777/skills/releases/tag/v1.2.0
[1.1.1]: https://github.com/NoNamer777/skills/releases/tag/v1.1.1
[1.1.0]: https://github.com/NoNamer777/skills/releases/tag/v1.1.0
[1.0.0]: https://github.com/NoNamer777/skills/releases/tag/v1.0.0
[0.3.12]: https://github.com/NoNamer777/skills/releases/tag/v0.3.12
[0.3.11]: https://github.com/NoNamer777/skills/releases/tag/v0.3.11
[0.3.10]: https://github.com/NoNamer777/skills/releases/tag/v0.3.10
[0.3.9]: https://github.com/NoNamer777/skills/releases/tag/v0.3.9
[0.3.8]: https://github.com/NoNamer777/skills/releases/tag/v0.3.8
[0.3.7]: https://github.com/NoNamer777/skills/releases/tag/v0.3.7
[0.3.6]: https://github.com/NoNamer777/skills/releases/tag/v0.3.6
[0.3.5]: https://github.com/NoNamer777/skills/releases/tag/v0.3.5
[0.3.4]: https://github.com/NoNamer777/skills/releases/tag/v0.3.4
[0.3.3]: https://github.com/NoNamer777/skills/releases/tag/v0.3.3
[0.3.2]: https://github.com/NoNamer777/skills/releases/tag/v0.3.2
[0.3.1]: https://github.com/NoNamer777/skills/releases/tag/v0.3.1
[0.3.0]: https://github.com/NoNamer777/skills/releases/tag/v0.3.0
[0.2.0]: https://github.com/NoNamer777/skills/releases/tag/v0.2.0
[0.1.0]: https://github.com/NoNamer777/skills/releases/tag/v0.1.0
