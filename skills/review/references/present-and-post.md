# Present and post

## 6. Present the review

For a pull request, first read `headRefOid` again. When it moved past the commit the sub agents reviewed, say so, bring the checkout to the new head, and read `git diff <old head> <headRefOid>`. When the old head is no ancestor of the new one (`git merge-base --is-ancestor <old head> <headRefOid>` fails), that diff mixes in other commits: compare as [After a rebase](re-review.md#after-a-rebase) describes, and when the pull request's own files are identical at both heads, only the `commit_id` changes. Settle each finding and check result against that diff: one whose lines and inputs the new commits leave alone stands, and you check each other one against the new code, dropping it when the new commits fix it. A check whose inputs they change takes its CI result on the new head, or runs again. Review what the new commits add beyond those fixes as a [re-review](re-review.md) does. Check again every sentence of the draft that cites CI against the checks on the new head. Done when every `path:line` is anchored on the latest `headRefOid` and the draft is for that commit.

Recommend one verdict for a pull request, from the findings that survived:

- **Request changes** when any finding is Blocking.
- **Approve** when nothing is Blocking, you reviewed all of the change, and it clearly improves the code even if imperfect. Suggestions and Nits ride along with an approval.
- **Comment** otherwise: a blocking Question is open, or you cannot vouch for the change because part of it is skimmed or unassessed, a failure or skip that step 4 says prevents Approve, or a security-sensitive part is beyond your confidence. Say what is missing. When the user accepts a gap as unassessed, such as a part no connected tool can reach, record it in the state file with their words. Later rounds count it as settled, may recommend Approve, and name the gap in the summary. Data the author read from their own private records or devices, once reviewers find it agrees with itself, is named in the summary as unassessed but does not hold the verdict back from Approve.

Before recommending Approve with Suggestions or Nits, read whether a push blocks the merge until a new approval: `gh api repos/<owner>/<repo>/rules/branches/<baseRefName>` lists a `pull_request` rule whose `require_last_push_approval` is true (whatever its `required_approving_review_count`, 0 included), or whose `dismiss_stale_reviews_on_push` is true with a `required_approving_review_count` above 0. When it does, say that each push costs another approval, however many Suggestions it applies, and that a fix to the description alone pushes nothing and costs none. Leave out a Nit whose only fix rewrites commits already pushed, such as a commit message.

Give the verdict with one line of reasoning that names any claim left unverified, then the draft review. When every Blocking finding is wording (documentation, comments, or the description), say so in that line, and that Request changes blocks the merge until a new push or a dismissal. The summary body opens with each Blocking finding and blocking Question that has no line in the diff, one labeled paragraph each. A few sentences follow at most: the size note if there is one, the conflicting files, what you skimmed, did not run, or did not assess, and how combined fixes fit together. They name each failed check, app test, and skip that step 4 sends to the summary. They answer each question the description asks reviewers, and each part it asks them to focus on, finding or not, and end with at most one sincere line of praise, which no comment in the review contradicts. Anchor each inline comment on a line that is part of the diff. A finding about a line outside the diff goes on the first diff line its fix changes, or in the summary when no diff line takes the fix. A finding about the change as a whole goes in the summary.

Write each comment so the author can act on it at a glance:

- Open with its label: `issue (blocking):`, `suggestion:`, `question (blocking):` or `question (non-blocking):`, or `nitpick:`.
- Cover one finding per comment. Name the problem and the change you ask for in a sentence or two, and pair an `issue` with a fix or direction when you know one. When you are unsure there is a problem, ask a `question`.
- Speak about the code, not the author, and name the concrete drawback. Add the reason only when the author cannot infer it.
- Point at code by its line instead of quoting it, and put a small, concrete fix in a GitHub `suggestion` block. Describe the fix in prose instead when a formatter would rewrite the lines around it, such as the padding of an aligned Markdown table. When the fix also changes lines outside the diff's hunks, give it as a plain fenced code block, anchored on the first diff line it changes.
- Check that a fix works before you draft it. When it names a formatter or tool, read the tool's config and ignore files to confirm it covers the file. When it is wording that states a rule or a scope, check that it holds for everything it covers.
- Write each link as an absolute URL, since GitHub resolves a relative link in a review comment against the pull request page. That covers the comment's own links: put wording you propose for a file in a `suggestion` block, a fenced block, or a code span, so its links stay as the file needs them.
- When the fix renames, moves, or removes something, list every other place that names it: search the checkout, the description, and the title for the old name.
- Check the fixes of findings that touch the same code against each other. When they conflict, draft fixes that combine.
- List Blocking comments first. Leave Nits out when anything is Blocking, and keep them few otherwise.

Before you name a follow-up or call a failure new, search for it in the tracker the repository uses, the one step 3 read the linked issues from, through its read-only tools, or in its GitHub issues (`gh issue list -R <owner>/<repo> --state all --search <terms>`) when it tracks work there. Link the issue that tracks it. For a failure outside the diff that matches a tracked flaky test, offer to rerun the failed jobs (`gh run rerun <run-id> --failed`), which waits for the user's yes. A rerun that passes on the same head counts as that check passing. Before you name follow-up work on another pull request, read its current head again, since it may already hold the work.

After the draft, list for the user:

- The findings dropped by vote, one line each with its claim and `path:line`, so the user can restore one.
- The findings step 5 re-leveled without a vote, each with the reviewer's level, the new one, and the reason, so the user can restore the reviewer's level.
- The pre-existing failures, and the checks that failed in the pull request's own CI on `headRefOid`, each with its cause and whether it holds the verdict back. Offer to raise a CI failure with the author, which waits for the user's yes.
- The observations, failures unrelated to the change, each with its output, commit, and conditions, and an offer to file an issue for it, which waits for the user's yes.
- The findings marked unverified, each with the measurement that would settle it and what it needs.
- Each overlapping pull request (step 3) whose text repeats a claim this review found false, with the line that repeats it. Search their diffs for each such claim once the findings are settled, and again when step 7 repeats the overlap check.
- The data a browser test's delete only moved to a trash, with an offer to purge it, which waits for the user's yes.
- The paths the browser could not reach, each with the setting that hid it and the local backend or own environment that would reach it.
- On someone else's pull request, the gaps in its title, labels, or template, which go to the user rather than into the draft.
- The Suggestions and Nits you left out of the draft, each with its anchor, its drafted text as the state file keeps it, and its reason, so a yes approves the exact text that posts. A Suggestion on a problem that predates the change goes here by default, offered with the follow-up issue the levels call for, after the tracker search above. Offer the left-out Nits as one grouped yes or no.
- The checks skipped because they passed in the pull request's CI on `headRefOid`, or because the repository does not have them.
- The workflows that did not run on `headRefOid`, each with the condition that kept it off and what would start it, such as adding a label. Offer to start one only when its tests cover the change; that writes to the pull request, so it waits for the user's yes. On someone else's pull request, offer instead the label that starts it, or a one-sentence comment asking the author to. Once a workflow you started finishes, take its result as CI's and redraft.
- The checks still pending on `headRefOid`, each with how long its last completed run took, and an offer to wait for them (`timeout <seconds> gh pr checks <number> -R <owner>/<repo> --watch`) and redraft on their result, or to post now. Recommend waiting, since a check that fails after the post leaves the verdict standing on a wrong premise. Start that watch in the background while you present the draft, unless step 4 already did, where the harness allows. When the host reports the pull request's checks to this session itself, as the Claude desktop app does only while `auto_fix` is on for it (`get_status` of the `ccd_pr` tools), offer to wait for its report instead of starting the watch. Say that the host watches. When the verdict is Approve, say that it rests on those checks passing.
- The unresolved review threads the posting login opened whose fix holds on `headRefOid` (step 3), each with who opened it and the commit that fixes it. Offer to resolve them after the post; resolving waits for the user's yes per thread.
- The posting login's unresolved threads the author declined with a reason that holds, as a second group, each with the evidence for the reason. Offer to resolve them too; a yes to resolving all threads covers both groups.

For local changes, present the surviving findings by `path:line` and level, with no verdict or draft; there is nothing to post.

Ask the user in one question which comments to post, which verdict to use, and which threads to resolve, naming them: "Post X and resolve threads A and B?". Ask in the same message each blocking Question step 5 left to the user. Once they answer, drop its comment when the answer clears the change, or redraft it from the answer, with the verdict, and present the draft again before posting. They may approve any subset by number, reword a comment, restore a dropped finding, add a comment of their own, or change the verdict. An approval that names the comments to post and leaves out the offered Nits declines them: record that in the state file. Stop here until the user answers.

## 7. Post

Skip this step for local changes.

Before each write to the pull request, the post and each write the user approved in step 6 (starting a workflow, resolving a thread, a reply), read `state` and `headRefOid` again. Before the post, read `gh pr checks <number> -R <owner>/<repo>` again too, report each check whose result changed since the draft, and redraft the sentences that cite it. Read too the state of each overlapping pull request step 3 found, and the base branch's head. When either moved, repeat step 3's overlap check against them, redraft what it changes, and present the draft again. When the pull request is no longer open, drop the write and say so. When the head moved since the draft, say so, run step 6's head check, and present the draft again. Otherwise print each comment's anchored lines (`git show "<commit>:<path>" | sed -n '<start_line>,<line>p'`), from the head, or from the base commit for side `LEFT`, with `<line>` for both on a one-line comment. Check that they are the lines it means, and for a `suggestion` block exactly the lines it replaces. When they are not, re-anchor the comment and present the draft again. Otherwise switch to the review account when step 1 names one, and submit the approved comments as one review, built in a file outside the repository so the body survives any shell's quoting:

```bash
gh api repos/<owner>/<repo>/pulls/<number>/reviews --input <file>
```

The file holds `commit_id` (`headRefOid`), `event`, `body`, and `comments`, each comment with `path`, `line`, `side`, and `body`, plus `start_line` and `start_side` for a range. The label opens each `body`, since GitHub has no severity field. `event` is `APPROVE`, `REQUEST_CHANGES`, or `COMMENT`.

When `author.login` equals the login that posts (step 1), GitHub rejects `APPROVE` and `REQUEST_CHANGES`, so submit `COMMENT` and say that the verdict stays advice.

Then resolve the threads the user approved in step 6, from the same account. When their answer said nothing about the threads step 6 offered, ask once after the post. When the user asks, also reply to a thread or resolve another, each reply approved as a draft first. Reply to a thread's first comment, to a summary or conversation comment with a new comment that quotes the point (`gh api repos/<owner>/<repo>/issues/<number>/comments -F body=@<file>`), and resolve a thread by its `id` from step 3:

```bash
gh api repos/<owner>/<repo>/pulls/<number>/comments/<comment id>/replies -f body=<text>
gh api graphql -f id=<thread id> -f query='mutation($id: ID!) { resolveReviewThread(input: { threadId: $id }) { thread { isResolved } } }'
```

Switch back to the user's account right after the post, replies, and resolves, whether they succeeded or not. Done when the review is posted, each approved thread is resolved, and the user's account is active again. Report the review's URL.
