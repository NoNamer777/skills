# Unattended

An unattended run follows the rules of the `unattended` skill, and the steps of the review with the changes below. For now it posts nothing: it reports its draft, and keeps it in the state file for a later run.

Where a step asks the user, offers something, or waits, and nothing below says otherwise, take no action, and list it in the report as left to the user. A gap nobody accepted stays unassessed, a comment nobody answered stays without an answer, and a source that needs the user, such as one behind a sign-in, is out of reach.

## 1. Resolve the target

Without a pull request in the argument, stop with `Status: blocked`: local changes have nothing to post to, so an unattended run reviews none.

Resolve `<owner>/<repo>` and `<number>`, then read the config with the current folder as `--checkout`, before the rest of step 1. The run is blocked too when no remote of the current folder names the repository, since the review reads its base from there.

`account` is the login that will post. It stands in for a review account that the instructions name.

When the pull request is not open, remove nothing, and say whether it merged or closed. When its state file or a worktree that file records is still there, name both, say what removes them, and end with `Status: partial`: `/clean-up <number>` after a merge, and `/review <number>` without the flag for one that closed without a merge. Otherwise, end with `Status: done`.

Last, find out whether the code is trusted, as [Untrusted code](../../unattended/SKILL.md#untrusted-code) in the `unattended` skill describes. When it is not, its rules hold for every command of steps 2 to 8. Report the logins that are not trusted.

Find it out again for each new head, before the checkout moves to it, also when a later step brings it there "as step 2 does". When trusted code becomes untrusted, first stop each sub agent that may run code, and the processes it left. Then add the rules for untrusted code to the brief file as step 4 below says, and send them to each sub agent still running. Once the checkout is at the new head, launch each reviewer and voter you stopped again, under those rules. The checks and measurement sub agents stay stopped.

## 2. Get the code

Skip items 1 and 2 of the list: the run never uses a checkout that someone may work in, and asks nothing about one. Use a detached worktree:

- **The one the state file marks as in use,** when `git worktree list` shows it as detached and `git status --porcelain` prints nothing there. Move it to the head as step 2 describes for a detached checkout.
- **Otherwise a new one,** as item 3 describes. When its path is taken, add `-review-<number>` to the folder's name, and then a counter.

When Git refuses to move the first because an ignored file is in the way, leave it as it is and make a new one. Record the worktree in the state file, and mark it as the one in use.

When the code is untrusted, leave out the toolchain invocation here.

When the checkout cannot be brought to the head, stop, and report the error and what the run left behind, with `Status: partial`. When the run already holds findings, as at step 6's head check, first write them to the state file as step 7 below does, for the last head it reviewed, and put them in the report.

## 4. Review

**Trusted code** may run: the question about a fork or an outside author is answered with a yes. On a preview deployment, only read: a test that needs data, a changed setting, or a sign-in is untested.

**Untrusted code** is read by the reviewers and run by nobody. Launch no checks sub agent and no measurement sub agent, open no preview deployment, and build no scratch clone. Run the Markdown check of **Match** yourself, from outside the checkout. Every other check that CI does not run, and every measurement that needs the code to run, is unassessed. In the brief file, write `nobody` on the Measurements line and `not resolved` on the Toolchain line, and copy the list that follows "Read untrusted code, and run none of it" in [Untrusted code](../../unattended/SKILL.md#untrusted-code) below its Rules, with the hook names filled in, since a sub agent reads nothing else. In step 5, the voters follow it too, and settle a claim from the code alone.

**CI** is the author's to follow up, and never decides the verdict. Read the checks on `headRefOid` once, and wait for none:

- Leave every check that CI runs to CI, whatever its result there. Run none of them locally, and look into no failure.
- A failed or pending check in CI, or a workflow that did not run, does not prevent Approve, and becomes no finding. In a re-review, one that held an earlier verdict back no longer counts.
- The summary names the failed checks, the pending ones, and each workflow that did not run, with the condition that kept it off. It says that the verdict does not cover CI.

What the run checks itself beyond CI, such as a page in a browser, follows the rules of step 4 as usual.

## 5. Vote on the findings

A blocking Question that only the user can answer stays a blocking Question.

## 6. Present the review

Draft the review as step 6 describes, its head check included, and recommend the verdict. It goes in the report, with no question at its end, and without what the summary already says about CI: leave the checks that failed in CI, the pending ones, and the workflows that did not run out of step 6's list. Keep in it each failure the run met itself, and the checks the repository does not have. Draft no posted state, which only a review that posts carries.

Draft each lesson, and no commit for it. Record it as `record-lessons` describes for an unattended run, unless the state file holds it as declined.

## 7. Post

Post nothing, resolve no thread, and send no reply. Write this round to the state file in place of the post:

- Its head and base commit, as a round that posted nothing.
- The draft as the **unposted draft**: the verdict, the summary, and each comment with its anchor, level, and full text. It replaces the one of an earlier round, whose comments are in this draft when they still hold.
- Each Suggestion and Nit left out of the draft, without an answer.

Record none of these as raised on the pull request, since its author has not seen them. [Unposted draft](re-review.md#unposted-draft) says how the next run takes them up.

## 8. Clean up

Stop the processes and remove the scratch directories of the run, as [Delegation](delegation.md) describes for a posted review. Keep the state file and the worktree, and skip the last paragraph of step 8, which is about other pull requests.

## The report

Give these in the run's last message, in the order and with the status line that [The report](../../unattended/SKILL.md#the-report) in the `unattended` skill sets:

- The pull request's URL, the head reviewed, and whether the code was trusted.
- The verdict with its reason, the summary, and each comment with its anchor and full text. Say that none of it was posted. When there is a draft, say too that `/review <number>` without the flag, on this device, takes it up and posts it once the user approves. When `CI` is `true`, say instead that the draft is only in this report.
- The Suggestions and Nits left out, and the other lists of step 6 that hold something.
- Each lesson, with the file it was written to, or in full when it was written to none.
- The paths of the worktree and the state file.

A draft nobody has posted is left to the user, so the run ends with `Status: partial`. It ends with `Status: done` only when it skipped nothing and has nothing to post, as in a re-review whose verdict still stands.
