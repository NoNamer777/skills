# 8. Clean up

Before you report on the pull request or remove anything, read its state (`gh pr view <number> -R <owner>/<repo> --json state,mergedAt`) and report it.

Keep the state file while the pull request is open, whatever the verdict and whether or not the worktree stays, so a re-review starts from what earlier rounds settled. Remove it without asking, and say so, once the pull request has merged or closed, when the user decides to post nothing, and for local changes once step 6 presents the findings. Otherwise name its path, which step 1 of a later run removes once the pull request is no longer open.

Skip the rest of this step when step 2 created no worktree. Keep it while the pull request is open, whatever the verdict, so a re-review reuses it: name its path and say you keep it. Once the pull request has merged or closed, remove it without asking, and say so. When the user decides to post nothing, offer to remove it, naming the path, and remove it only on a yes; an offer left unanswered is no yes.

To remove it, first check that it is there and idle: `git worktree list` lists the path, and the process check on the path finds no process in it, another session's included. When either fails, report it and leave the worktree. Then run `git worktree remove <path>` from the original checkout, since a worktree cannot remove the folder you stand in, and only for a clean worktree: when git refuses because of uncommitted or untracked files, report that and leave it, rather than pass `--force`. Done when git has removed the worktree, or the reason it stays is reported.
