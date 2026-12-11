# Apply the inbox

Turn the open entries of one skill repository's [inbox](SKILL.md#the-inbox) into pull requests. Run this in the repository's checkout; its agent instructions decide how skills are written, sliced, versioned, and released, and they take precedence over these steps.

## 1. Read the inbox

Name the repository with `gh repo view --json owner,name`, and read its inbox. Stop and say so when it does not exist.

Prune it first. Read the state of each `applied` entry's pull request with `gh pr view <url> --json state`: remove the entry once it is `MERGED`, and set it back to `open` when it is `CLOSED`. Keep `rejected` entries, so recording runs do not propose them again.

Done when every `applied` entry points at an open pull request.

## 2. Triage

Bring the default branch up to date, and read each skill that has an open entry as it is there. For each open entry, decide:

- **Apply**: the skill still causes the friction. Write the concrete edit: the section and the rule as the skill will state it.
- **Settled**: the default branch already fixes it, in a change made after the entry's `Seen` commit or version. Name the pull request that fixed it.
- **Reject**: the change would not help, would cost more than it saves, or would undo a choice made on purpose by a change after the entry's `Seen` commit or version. Give the reason, and for an undone choice, name that change and what the entry asked for.

Recommend one of these three for every open entry.

Rank entries by their `Seen` lines: a finding seen in several sessions or repositories outweighs a one-off. Merge entries that ask for the same edit, and resolve entries that ask for opposite ones.

Present the triage as a table, entry by entry, with the verdict and the edit or reason, and wait for approval. Then write each verdict to the inbox: a settled entry becomes `applied <pull request URL>` of the change that fixed it, and a rejected one `rejected: <reason>`.

Done when each open entry has an approved verdict.

## 3. Make the pull requests

Cut the approved edits into pull requests as the repository's instructions say; by default, one per skill, or a release series when several should ship as one version. Cut a release series as one stack, each pull request on the one below, so each changelog entry builds on the last and the top one bumps the version. Also cut the run's pull requests as one stack when each adds its changelog entry at the same place, such as the newest section of `CHANGELOG.md`: every pair would conflict there. For each, make the edits on its own branch, with the version bump and changelog entry the repository asks for, and run its checks. Before you draft pull requests cut from the same base that edit the same file, the changelog included, check that each pair merges: `git merge-tree --write-tree <branch> <other branch>` exits 1 on a conflict. Stack those that conflict, and say so in their drafts. Draft the commits and the pull request, wait for approval, then push and open it.

Done when each approved edit belongs to an open pull request.

## 4. Close out

Set each applied entry's status to `applied <pull request URL>`. Then record this run's own friction as an `improve-skills` entry, as steps 2 to 4 of [SKILL.md](SKILL.md) describe, limited to this run.

Report each pull request, the entries per status, and the open entries left.
