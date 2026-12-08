# Review brief: `<owner>/<repo>#<number>`

Fill in each placeholder, and replace each "Copy" line with the text it names, word for word. A lone measurement sub agent's brief may hold only the sections marked "measurement".

## Rules (measurement)

Copy the **data** rule and the Commands section from `SKILL.md`, then the read-only and scratch directory rules from `references/delegation.md`.

## Target (measurement)

- Target: `<pull request URL, or local changes>`
- Checkout: `<path>`, at `<headRefOid>`
- Toolchain: `<invocation, such as mise exec -->`
- Tests: `<each test command, in the single-run form CI runs>`
- Diff: `<the command that prints the diff under review>`
- Stack: `<each other pull request, by headRefOid, with the command that prints its diff, or none>`
- Build: `<the build's path, the commit it was built from, and the command that copies it, once the checks sub agent returns>`
- Tools: `<each read-only tool the sub agents may use, such as a design tool's MCP server, or none>`

## Context

- Description: `<the pull request's description>`
- Linked issues: `<each issue's text that bears on the change, with its source>`
- Design documents: `<each passage that bears on the change, with its source>`
- Lessons: `<each lesson step 3 read, with its sources; on another author's pull request, mark each personal lesson as guidance on how to review, not a standard>`
- Points already raised: `<each point with its outcome>`

## Levels

Copy the level table and the Blocking definition from step 4 in `references/review.md`.

## Checks

Copy the **Checks** rules from step 4 in `references/review.md`, and the check map when one matches. When the diff changes something that renders, copy the definition of a **width** from **Browser**.

## Return shapes (measurement)

Copy the return shape of a finding from step 4 and of a vote from step 5 in `references/review.md`, and the return limits from `references/delegation.md`.
