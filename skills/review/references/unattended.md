# Unattended

An unattended run follows the rules of the `unattended` skill, and the steps of the review with the changes below. It posts what the config allows. A draft it cannot post stays in the state file for a later run, and goes in the report.

Where a step asks the user, offers something, or waits, and nothing below says otherwise, take no action, and list it in the report as left to the user. A gap nobody accepted stays unassessed, a comment nobody answered stays without an answer, and a source that needs the user, such as one behind a sign-in, is out of reach.

## 1. Resolve the target

Without a pull request in the argument, stop with `Status: blocked`: local changes have nothing to post to, so an unattended run reviews none.

Resolve `<owner>/<repo>` and `<number>`, then read the config with the current folder as `--checkout`, before the rest of step 1. The run is blocked too when no remote of the current folder names the repository, since the review reads its base from there.

`account` is the login that will post. It stands in for a review account that the instructions name. The config takes it in any letter case, but `gh auth token --user` does not, so use the spelling GitHub gives in every step: `gh api --hostname <host> "users/<account>" --jq .login`. When that command fails, keep the config's spelling, and report the error.

When the pull request is not open, remove nothing, and say whether it merged or closed. When its state file or a worktree that file records is still there, name both, say what removes them, and end with `Status: partial`: `/clean-up <number>` after a merge, and `/review <number>` without the flag for one that closed without a merge. Otherwise, end with `Status: done`.

Last, find out whether the code is trusted, as [Untrusted code](../../unattended/SKILL.md#untrusted-code) in the `unattended` skill describes. When it is not, its rules hold for every command of steps 2 to 8. Report the logins that are not trusted.

Find it out again for each new head, before the checkout moves to it, also when a later step brings it there "as step 2 does". When trusted code becomes untrusted, first stop each sub agent that may run code, and the processes it left. Then add the rules for untrusted code to the brief file as step 4 below says, and send them to each sub agent still running. Once the checkout is at the new head, launch each reviewer and voter you stopped again, under those rules. The checks and measurement sub agents stay stopped.

## 2. Get the code

Skip items 1 and 2 of the list: the run never uses a checkout that someone may work in, and asks nothing about one. Use a detached worktree:

- **The one the state file marks as in use,** when `git worktree list` shows it as detached and `git status --porcelain` prints nothing there. Move it to the head as step 2 describes for a detached checkout.
- **Otherwise a new one,** as item 3 describes. When its path is taken, add `-review-<number>` to the folder's name, and then a counter.

When Git refuses to move the first because an ignored file is in the way, leave it as it is and make a new one. Record the worktree in the state file, and mark it as the one in use.

When the code is untrusted, leave out the toolchain invocation here.

When the checkout cannot be brought to the head, stop, and report the error and what the run left behind, with `Status: partial`. When the run already holds findings, as at step 6's head check, first write them to the state file as step 7 below does, for the last head it reviewed, and put them in the report. Post none of them.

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

Draft the review as step 6 describes, its head check included, and recommend the verdict, with no question at its end. Leave what the summary already says about CI out of step 6's list: the checks that failed in CI, the pending ones, and the workflows that did not run. Keep in that list each failure the run met itself, and the checks the repository does not have.

Draft each lesson, and no commit for it. Record it as `record-lessons` describes for an unattended run, unless the state file holds it as declined.

### Findings held back

Hold back each finding on a vulnerability that the change does not cause, since everyone who can read the pull request would learn of it before it is fixed. Keep it out of every text that posts: the comments, the summary, the collapsed block, and the hidden state. Record it in the state file with its level, as left out, without an answer, and mark it as never to be posted. Name it in the report.

When the finding is that the change claims something false about such code, post a comment that says the claim is wrong, without naming the vulnerability. When a Blocking one cannot be worded that way, post no review: its verdict would have no reason a reader can see.

In every later round, check each finding held back that has no answer on the head, also when the head has not moved, and name each one that still holds in the report. While a Blocking one still holds that no comment covers, on the pull request or in this round's draft, it counts toward the recommended verdict, and no round posts a review.

### The verdict to post

`review.verdicts` in the config holds the verdicts the run may post. Two more limits apply, whatever it holds: the run never approves untrusted code, and on a pull request that `account` opened, GitHub takes only a Comment. Take the first of these that fits:

1. **A Comment beside a standing verdict,** when step 6 of a re-review recommends one for its new comments and `review.verdicts` holds `comment`. The verdict of `account` still stands, so the summary names no recommended one.
2. **The recommended verdict,** when it may be posted.
3. **A Comment in place of the verdict,** when `review.verdicts` holds `comment`. Its summary opens with the verdict it stands in for, as in "Recommended verdict: Approve. This automated review can only comment here." Give the reason in the report alone.
4. **Nothing.** The draft stays in the state file, as step 7 below describes.

A round has nothing to post when step 6 of a re-review recommends no new review. The same holds when it would post a Comment in place of another verdict, the latest review of `account` on this head already names that verdict, and the draft holds nothing that review lacks.

When a review that `account` posted earlier still stands with another verdict than the recommended one, such as Request changes, a Comment does not replace it: say so in the report.

### The left-out comments

Nobody can say yes to the Suggestions and Nits left out of the draft, so they post in a collapsed block at the end of the summary. Keep the empty lines, since GitHub otherwise shows the Markdown inside as plain text:

```markdown
<details>
<summary>Left out of this review: 2 suggestions, 1 nit</summary>

[`<path>:<line>`](https://<host>/<owner>/<repo>/blob/<headRefOid>/<path>#L<line>)

suggestion: <the comment's full text>

</details>
```

Give each comment its link and its text, with a plain fenced block in place of a `suggestion` block, which GitHub applies only from an inline comment. Add each one that an earlier round left out, when it still holds on the head, has no answer, and is in no review that `account` posted. Leave out each one that the state file marks as never to be posted, and name it in the report.

A round that has nothing else to post posts no review for the block alone.

## 7. Post

First write this round to the state file, so that a run that stops here loses nothing:

- Its head and base commit, as a round that posted nothing.
- The draft as the **unposted draft**: the recommended verdict, the summary, and each comment with its anchor, level, and full text. It replaces the one of an earlier round, whose comments are in this draft when they still hold.
- Each Suggestion and Nit left out of the draft, without an answer.

Then post the review as step 7 describes, with `account` as the review account. Each place where that step presents the draft again or waits for the user goes as follows:

- **The head moved:** find out whether the code is trusted, as step 1 above says, and run step 6's head check. Then redraft, pick the verdict to post anew, write the draft to the state file, and start step 7 again.
- **The draft changed** in another way, such as a comment anchored again or a check with a new result: redraft, pick the verdict to post anew, write the draft to the state file, and go on.
- **The pull request is no longer open:** post nothing, and take none of the actions below.
- **The token cannot be read:** post without it only when `gh` already acts as `account`, as with a token in the environment. Check that in the same shell call: `[ "$(gh api user --jq .login)" = "<account>" ] && gh <command>`. Otherwise, post nothing.
- **The posted state cannot be written:** when the body is too long, shorten it as [Posted state](posted-state.md#write-it) describes, then drop comments from the end of the collapsed block, and name them in the report. On any other error, post the summary without the state, and report the error.
- **GitHub refuses the review:** when its answer names a comment, move that comment to the summary, and submit once more. Otherwise, or when GitHub refuses again, post nothing more.

Nobody reads the draft before it posts. So right before each submit, once the hidden state is written, read each text that will post once more, the hidden state's JSON included. Take out each finding held back, and what is private: a local path, a host, a secret, what the config holds, such as that the author is not trusted, and anything from a source that the pull request's readers may not have, such as a personal lesson or a private tracker. Of code that did not run, the summary says only which checks that left out. When you take something out, build the body again, and read it again.

Once the review posted, update the state file as step 7 describes. Record each comment that posted as a point raised, the left-out ones without an answer, and the review's URL. Remove the unposted draft.

When nothing posted, the unposted draft stays. Record none of its comments as raised on the pull request, since its author has not seen them. [Unposted draft](re-review.md#unposted-draft) says how the next run takes them up. In a round that has nothing to post, no draft is left: record the round alone.

### Actions

`review.actions` holds what else the run may do. Take these actions whether or not the review posted. Before each one, check that the pull request is still open and its head is the reviewed one, as step 7 says. Skip the actions when the head moved after the post, and say so.

- **`resolve-thread`:** resolve each unresolved thread on this pull request that `account` opened and whose fix holds on the head, with the token of `account`. Only report a thread whose point the author declined, also when the reason holds.
- **`create-issue`:** file an issue for each observation and follow-up that step 6 offers one for. Use the active `gh` account, without the token of `account`. File it only when all of these hold, and otherwise put its draft in the report:
  - The work belongs in `<owner>/<repo>`, and the repository tracks its work in GitHub issues.
  - The search of step 6 ran, and found no issue that tracks it, open or closed. When it found one, report that issue.
  - It is checked against the code or a primary source, and is not marked unverified.
  - It describes no vulnerability, and nothing private.

  Record the URL of each issue in the state file, so that no later round files it again.

When one of these fails, report the error, with the issue's draft when it was to be filed. When it fails without an answer, such as on a timeout, first check whether it took effect, by the thread's `isResolved` or the newest issues of the active account (`gh issue list -R <owner>/<repo> --state all --author @me --limit 10 --json title,url`). Try it once more only when it did not.

Every other write that a step offers has no setting, such as a reply, a comment on an issue, a label, or the start of a workflow. Skip it, and report it.

## 8. Clean up

Stop the processes and remove the scratch directories of the run, as [Delegation](delegation.md) describes for a posted review. Keep the state file and the worktree, and skip the last paragraph of step 8, which is about other pull requests.

## The report

Give these in the run's last message, in the order and with the status line that [The report](../../unattended/SKILL.md#the-report) in the `unattended` skill sets:

- The pull request's URL, the head reviewed, and whether the code was trusted.
- The recommended verdict with its reason, and the one that posted with the review's URL. When they differ, say why: the config, the untrusted code, the pull request's own author, or a verdict that still stands.
- Each comment: with its anchor and claim when it posted, and with its full text when it did not. When the review did not post, give the summary in full too, and the reason. Say then that `/review <number>` without the flag, on this device, takes up the draft and posts it once the user approves. When `CI` is `true`, say instead that the draft is only in this report.
- How many left-out comments are in the collapsed block, each one that is not, in full, and the other lists of step 6 that hold something.
- Each thread the run resolved, each issue it filed, and each action it skipped or that failed, with the reason.
- Each lesson, with the file it was written to, or in full when it was written to none.
- The paths of the worktree and the state file.

When `CI` is `true`, others may read this message in the job's log. So leave these out of all of it, an issue's draft and the text of a review that did not post included:

- **Each vulnerability that the change does not cause.** Give only how many there are. Say that nothing else records them, that a re-review does not look for them in code an earlier round covered, and that the user can find them by asking `/review <number>` on a device for a full review.
- **What is private,** as [step 7](#7-post) lists it, such as the paths of the worktree and the state file. What the config holds can stay, since in CI it comes from the repository's own file. Say what kind of detail you left out.

The run ends with `Status: done` when the recommended verdict posted or still stands, or there was nothing to post, and it skipped nothing, failed at nothing, and left nothing to the user. Comments in the collapsed block and lessons in the drafts file do not count as left to the user. Otherwise, it ends with `Status: partial`.
