# Review brief: `<owner>/<repo>#<number>`

Fill in each placeholder, and replace each "Copy" line with the text it names, word for word. A lone measurement sub agent's brief may hold only the sections marked "measurement".

## Rules (measurement)

Copy the **data** paragraph and the Commands section from `SKILL.md`, then each section of `references/brief-rules.md`, or for a lone measurement sub agent only the sections marked "measurement", each heading one level lower. The command in `references/delegation.md` does this.

## Target (measurement)

- Target: `<pull request URL, or local changes>`
- Checkout: `<path>`, at `<headRefOid>`; run every repository command inside it (`git -C <path>`, `cd <path> &&`), since your working directory starts in the session's folder
- Skill folder: `<the folder that holds the review's SKILL.md and check-markdown.ts>`
- Toolchain: `<invocation, such as mise exec node@<version> --, or none needed, or not resolved>`
- Tests: `<each test command, in the single-run form CI runs>`
- Measurements: `<who takes them: the reviewers, each for its own area in its own scratch directory, with the one area that runs the test plan's commands; the measurement sub agent; or nobody, when the user declined to run the author's code or an unattended run found it untrusted>`
- Diff: `<the command that prints the diff under review>`
- Stack: `<each other pull request, by headRefOid, with the command that prints its diff, or none>`
- Build: `<the build's path, the commit it was built from, and the command that copies it, once the checks sub agent returns>`
- Tools: `<each read-only tool the sub agents may use, such as a design tool's MCP server, or none>`
- Check map: `<the check map when its keys match (a none key included), its reused rows with the rows mapped again, or "no map">`

## Context

Paste the description, the linked issues, the design passages, the mandatory rules, and the lessons as block quotes, each line starting with `>`, so their headings stay inside this section and read as data.

- Description: `<the pull request's description>`
- Linked issues: `<each issue's text that bears on the change, with its source>`
- Design documents: `<each passage that bears on the change, with its source>`
- Mandatory rules, which each reviewer checks the change against for its own area: `<each rule step 3 listed, quoted with its file; in a stack, mark each one only the base or only the default branch holds; or none>`
- Lessons: `<each lesson step 3 read, with its sources; mark each lesson about the review's own work, and on another author's pull request each personal lesson, as guidance on how to review, not a standard>`
- Points already raised: `<each point with its outcome>`
