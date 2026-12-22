---
name: implement
description: "Implement a GitHub issue or a change you describe, up to an open pull request, guided by lessons from earlier review feedback."
argument-hint: "[<number> | <url> | <owner>/<repo>#<number> | <key> | <description>]"
disable-model-invocation: true
---

Implement one change, from picking it up to an open pull request. The change comes from an issue or, without one, from a **request**: the change the user describes in the argument or the conversation. Along the way, apply the **lessons**: rules that review feedback on earlier pull requests taught, so the same feedback does not come back.

The rules below are defaults. Where the agent instructions in effect (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` in the repository or a workspace above it, and the guides they point to) say how to pick up an issue, slice work, branch, commit, or open a pull request, follow them rather than these steps.

## Lessons

Load the `record-lessons` skill: it says where lessons live, how they read, and where a new one goes. Through the run, note each correction the user makes to your plan, your change, or your drafts; step 6 proposes each as a lesson.

## 1. Pick up the work

Read the argument. A number names an issue in the current repository (`gh repo view --json owner,name`), and a URL or `<owner>/<repo>#<number>` names an issue in its own. A tracker key, such as `ABC-123`, names an issue in the tracker the agent instructions name: read it through that tracker's tools, such as its MCP server. Any other text is the request. With no argument, take the request from the conversation; when the conversation holds no clear goal, ask the user to describe the change, and take an issue in its place when they name one.

With a GitHub issue, read its state:

```bash
gh issue view <number> -R <owner>/<repo> --json state,title,body,assignees,labels,comments,url
```

With a tracker issue, read the same fields through the tracker's tools. Stop and say so when the issue is closed. Ask before taking an issue assigned to someone else. Pick it up as the issue process in effect says; by default, assign it to the account that commits the work.

In the Claude desktop app, title the session `<issue>` with `set_session_title`, where `<issue>` is `#98` or a tracker key. Step 4 adds the branch's slug, and gives a request without an issue its title. When the title is refused, here, in step 4, or in step 7, say so and go on.

## 2. Read the work

For an issue, read its body and comments, its acceptance criteria, its parent and linked issues, and the documents it links. For a request, read the conversation and the documents it links, and turn the request into acceptance criteria: statements you can check against the change. Read the agent instructions and the lessons either way. Find how the repository already does the same kind of thing, such as its test helpers, its names, and its issue title style, so the change follows it. When the change meets none of an issue's acceptance criteria, such as groundwork the issue does not name, treat it as a request with criteria of its own that refers to the issue. Check each of an issue's acceptance criteria against the default branch, since an earlier pull request may have met it without closing the issue. When the default branch meets them all, stop before the plan: name the pull request or commit that meets each criterion, and ask the user to verify each one you cannot check. Then draft a closing comment that names them, and a tick for each. Once the user approves, post the comment, make the ticks, and close the issue, through the tracker's tools for a tracker issue and as the issue process in effect says, then report it. When the user finds a criterion unmet, go on as for only some, below. When they decline to close the issue, leave it open and report that. When the run ends here, propose each noted correction as a lesson, as step 6 does. When the default branch meets only some, plan the rest, and name in the plan what met the others; the pull request that meets the last of them closes the issue, as step 6 says. When the criteria left need no change to the repository, such as decisions to record on the issue or other issues to file, this run opens no pull request: plan those writes in step 3, with no branch, files, or tests. Skip steps 4 and 5, except for making the other changes outside the repository that the plan assigns to you, and draft the writes as step 6 does, with a tick for each criterion they meet and the closing comment. Once the user approves, make them, and close the issue as above once the user confirms each step left to them. Report each write, change, and step. Skip step 7. For a request, search for open issues it meets or overlaps: in the tracker the agent instructions name, or in the repository's GitHub issues (`gh issue list -R <owner>/<repo> --state open --search <terms>`) when it tracks work there. When the working tree already holds the change, such as edits made earlier in the conversation, check that its base is still the latest default branch before you carry it onto the branch. Then size the work: when it needs more than one pull request, cut a slice plan as the instructions in effect say. This run implements the first slice that has not merged yet, and later runs pick up the next, unless the user asks for the whole stack: then this run builds every slice, as [Stacks](#stacks) describes.

Done when you can name each acceptance criterion this run meets, each file `record-lessons` lists as holding lessons (read, or absent), and each lesson that bears on the change.

## 3. Plan

First settle what is open: each question the plan depends on, and each decision the issue leaves open, such as a "decide whether" note, even when the repository's docs point to one answer. For a request, also name each open issue step 2 found, with how well the request fits it, so the user picks the issue the work belongs to, if any. Once they choose one, pick it up as step 1 does for an issue, read it as step 2 does, and plan with its criteria. Ask these before you present the plan, each decision with its options and the one you recommend, and ask again for each one an answer leaves out. Approving the plan is then its only open question.

Present a short plan: the approaches that fit, with the one you recommend and why, the files to change, the tests to add, each change the work needs outside the repository, such as a device's setting, with who makes it, the existing patterns the change follows, the lessons that apply, and the branch with where it is checked out (a new worktree, or the current checkout), as the instructions in effect say. Say when the working tree already holds the change, and when the change meets none of the issue's acceptance criteria, so its description ends with `Refs:`. For a request, list its acceptance criteria, so approving the plan confirms them. For sliced work, add the slice plan, with each acceptance criterion assigned to the slice that meets it, or to each slice that meets a part of it, naming the part, and the slice this run implements. Make the first edit only once the user approves the plan. Their approval covers the changes outside the repository that the plan assigns to you, except for what step 6 drafts, such as an issue comment or a new issue.

## 4. Make the change

Create the branch or worktree as the instructions in effect say; by default, a `<type>/<slug>` branch off the latest default branch. In the Claude desktop app, title the session `<issue>: <slug>`, as in `ABC-98: retry-expired-tokens`, or `<slug>` alone for a request without an issue. `<slug>` is the part of the branch name after its last `/`. Make the change, the approved ones outside the repository included, with tests for its new logic, and run the checks the repository's CI runs, through its own scripts. Resolve the toolchain once first, unless the repository pins no tools: compare the version each tool reports (`node --version`, `pnpm --version`, and the like) with the repository's pins. Find the invocation that resolves the pinned versions, such as `mise exec --`, and run every check and every `git commit` through it, since the commit hooks call the project's tools too. When no check of the repository covers the change, such as docs in a repository without CI, check it by hand against each acceptance criterion, and list each check in the description's account of how it was tested (step 6).

Count logic wherever it lives, docs pages and templates included, and give each branch and edge case of new logic a test. Move logic no test can reach into a module a test can reach, and check it against every input the data's type or its producer allows, not only today's data. Prove each new test: remove or mutate the code it covers once, see the test fail, and restore the code. For a condition, break each operand separately.

When the change cannot follow the approved plan, and the departure changes the approach or an acceptance criterion, stop and ask before going on. Do the same before you make a change outside the repository that the plan does not assign to you. Note any other departure with its reason, for the drafts in step 6.

Done when every check passes, those by hand included, or each failure also fails on the default branch and you can show it. A check that runs zero projects or tests has failed.

## 5. Check the change

Before you draft anything, check the diff against each lesson that bears on it, and against three clauses of the Blocking definition in the `review` skill's `references/brief-rules.md`: a linked issue the change misses or contradicts, new logic without meaningful tests, and documentation the change makes stale. For a request, its approved acceptance criteria stand in for the linked issue. For sliced work, check the criteria, and the parts of one, step 3 assigned to this slice, so a criterion or part no slice owns is caught. Count each criterion step 2 found met on the default branch as met, and draft its tick with the pull request or commit that met it. For each docs line the diff adds, name the source behind each claim it makes: a code or test line, or something read in this session, such as a device's settings page or a command's output. Cut or reword a claim that has none. Search the docs for existing mentions of what the change adds or documents: link each one to the new text where that helps its reader, and narrow each claim that holds only under conditions the new text gives. Check the change against the problem the issue describes too, not only its criteria. Keep the linked issue in step: draft an update for a criterion the change reshapes, or one that names something that does not exist, and record each gap the change declares in the issue before it closes. Draft a tick for each acceptance criterion of the issue the change meets, or the same update through a tracker's tools. The slice that meets the last part of a shared criterion ticks it. When the change meets only a part of one, or settles something the issue's notes list, such as an assumption to confirm, draft a comment on the issue that records what it met and found: a tick cannot show that, and the next run reads it in step 2.

Done when each lesson and clause is met, or its gap is written down for the pull request's description.

## 6. Draft

Draft the commits and the pull request as the instructions in effect say, and propose each noted correction as a lesson, as `record-lessons` describes. List each follow-up the change leaves, such as work its description defers, other than later slices. Search for an issue that already tracks it, as step 2 searches, and link that one; for the rest, draft where each goes: a new issue, as the issue process in effect says, or the notes folder the agent instructions name. Leave `<follow-up issue>` as a placeholder where a draft cites a new issue. By default, the description says what changed and why, and how it was tested, naming the test jobs CI runs on the change. Before you present it, check it against the diff: it covers every part of the change, and each testing claim stays within what the tests check. Word each stacking note, such as the base a slice builds on or a promise about a later slice, so it still holds once the base merges and GitHub retargets the pull request. List each one that cannot in step 7's report, for the update after that merge. With an issue, it ends with `Closes #<number>`, or `Refs: #<number>` for a slice that leaves the issue open; a tracker issue is referenced by its key, as the instructions in effect say.

List each step left to the user, such as a change outside the repository that the plan assigns to them. Leave a test plan item that depends on one unticked until they confirm it, and tick it then, after the pull request opens too.

Ask each question the drafts depend on first, as step 3 does. Then present the drafts and wait for approval, with the issue's updates, ticks, and comments from step 5, the follow-ups, and each departure step 4 noted, so approving the drafts approves them. File or write each approved follow-up, and fill each `<follow-up issue>` with its issue. Then commit what the user approves, and record each approved lesson as `record-lessons` describes.

## 7. Open the pull request

Push the branch and open the pull request ready for review, then make the approved updates and ticks to the issue and post the approved comments on it. Open it as a draft only when its base is another pull request's branch, where the default branch's rules do not keep it from merging unreviewed. Once GitHub retargets it to the default branch, it can be marked ready (`gh pr ready <number>`). In the Claude desktop app, bind it to the session with the `ccd_pr` tools, and put its number in the session title: `PR #<number> <issue>: <slug>`, or `PR #<number>: <slug>` without an issue.

Report the pull request's URL, the updates, ticks, and comments made on the issue, the changes made outside the repository, the steps left to the user, the checks you ran, the lessons you added or changed, the follow-ups you recorded, and the slices still to come. Suggest reviewing it with `/review`, and once it merges, cleaning up with `/clean-up <number>`. Only the user can start either, and the clean-up runs checks that cleaning up by hand skips.

A correction after the pull request opens becomes a lesson the same way: propose it, and once approved, push its commit and update the description to cover it.

## Stacks

When the user asks for the whole stack, run steps 4 to 7 for each slice in plan order, stacked as the instructions in effect say: by default, each branch from the one before and each pull request against the branch below. Each slice still gets its own drafts, approved before its commits; offer to present them in batches. A description that names a later slice's pull request holds a placeholder until that pull request opens: then fill it in with `gh pr edit <number> -R <owner>/<repo> --body-file <file>`, which the approved draft covers. Report every pull request of the stack at the end, bottom first.
