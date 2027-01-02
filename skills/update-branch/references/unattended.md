# Unattended

An unattended run follows the rules of the `unattended` skill, and the steps of `update-branch` with the changes below. It works in a worktree of its own, and pushes only what the config allows.

Where a step asks the user, offers something, or waits, and nothing below says otherwise, take no action, and list it in the report as left to the user. That holds for each offer of step 5 too: an edit to documentation in the repository, the rerun of a test plan item, and the removal of a workaround. Give the drafted text of each.

## The actions

`update-branch.actions` in the config holds what the run may do:

| Action              | What it allows                                                                                          | Without it                                       |
|:--------------------|:--------------------------------------------------------------------------------------------------------|:-------------------------------------------------|
| `push`              | Push a merge that breaks no check that can run here                                                     | The run is blocked                               |
| `resolve-conflict`  | Resolve a conflict that the history settles, and fix what the merge broke                               | The branch stays unpushed on either              |
| `drop-approval`     | Push when that drops an approval or blocks the merge (step 7)                                           | The pull request stays as it is                  |
| `edit-pull-request` | Untick, tick, and correct what the merge makes stale in the description                                 | The push goes on, and the report lists each edit |
| `rerun-checks`      | Rerun a job in CI once, when it failed for a one-off reason (step 8)                                    | The report names the job                         |
| `stack`             | Update the other pull requests of the stack too                                                         | Only the named one is updated                    |

## The account that pushes

`update-branch.account` in the config is the **pushing account**: it pushes, edits the description, and reruns jobs. Without it, each command runs as the steps give it: the active `gh` account edits and reruns, and the remote's own credentials, such as an SSH key, decide which account pushes. The top-level `account` only posts reviews, so never push with that one in its place. Name, email, and signing key of the merge commit come from the Git config, whichever account pushes.

When the config names a pushing account, take its spelling from `gh api --hostname <host> "users/<account>" --jq .login`, since `gh auth token` compares letter case. `<host>` is the host in the pull request's URL. Then run each `gh` command that writes as follows, and read the token again in each shell call:

```bash
token="$(gh auth token --hostname <host> --user <account>)" && [ -n "$token" ] && GH_TOKEN="$token" GH_ENTERPRISE_TOKEN="$token" gh <command>
```

Push over HTTPS with that token, also when the remote uses SSH, since an SSH key decides the account by itself. Git uses an `extraheader` from its config, such as the one `actions/checkout` leaves, or a `~/.netrc` entry before it asks a credential helper, so the command turns both off. The helper reads the token itself, for this host alone. That keeps it out of a Git hook's environment, though a hook can still ask Git for it. The two variables in front keep Git from asking an askpass program or the terminal for another login when the helper gives none:

```bash
GIT_ASKPASS= GIT_TERMINAL_PROMPT=0 <toolchain invocation> git -c credential.helper= -c 'credential.https://<host>.helper=!f() { token="$(gh auth token --hostname <host> --user <account>)" && [ -n "$token" ] && GH_TOKEN="$token" GH_ENTERPRISE_TOKEN="$token" gh auth git-credential "$@"; }; f' -c http.proactiveAuth=basic -c "http.https://<host>/<head owner>/<head repository>.git.extraheader=" push https://<host>/<head owner>/<head repository>.git HEAD:refs/heads/<headRefName>
```

Keep both checks in each command: with an empty token, `gh` acts as the active account. Never print the token or write it to a file, and leave `gh auth switch` alone.

## 1. Resolve the pull request

Resolve `<owner>/<repo>` and `<number>` as step 1 does, then read the config with the current folder as `--checkout`, before the rest of step 1. Skip what step 1 says about `<local branch>`, since the run uses no local branch.

When the pull request is not open, say whether it merged or closed, and end with `Status: done`. Otherwise the run is blocked, and ends before it changes anything, when one of these holds:

- Step 1 stops for another reason, such as a fork nobody can push to. Use the pushing account in its check of the fork's owner.
- The settings hold no `push`, or no `update-branch` at all, as from an `unattended` skill older than this one.
- The config names a pushing account, and its token cannot be read or is empty. An active `gh` that already acts as that account, as with a token in the environment, will do: check `[ "$(gh api graphql -f query='{viewer{login}}' --jq .data.viewer.login)" = "<account>" ]`, which also works for a GitHub App, and leave the token out of the commands. The helper in the push is then `!gh auth git-credential`, with the rest of that command as it is.
- The config names a pushing account, and `git --version` is older than 2.46, which ignores `http.proactiveAuth`, so a `~/.netrc` entry could decide the account.
- The config names a pushing account, and Git rewrites the push URL: a value that `git config --get-regexp '^url\..*\.(push)?insteadof$'` prints is the start of it. The push could then go over SSH, as another account.
- `<baseRefName>` or `<headRefName>` holds a character outside `[A-Za-z0-9._/@+#-]`, since the shell expands one such as `$` inside the double quotes of a command. Check this before a command uses either name. Check the names of each other pull request in the stack before the walk uses them too: stop the walk at one that fails, and report it. In a `gh api` path or query, write `#` as `%23` and `+` as `%2B`.

Next, fetch the head and the base, each by its name, and note the SHA of each:

```bash
git fetch <remote> "+refs/heads/<baseRefName>:refs/remotes/<remote>/<baseRefName>"
git rev-parse "refs/remotes/<remote>/<baseRefName>"
git fetch <remote> pull/<number>/head
git rev-parse FETCH_HEAD
```

Use these two SHAs, in this order, as `<base>` and `<pull request head>` in every step below, also where `SKILL.md` has a branch for `<base>`, so that the run merges the commits it checked. When `git merge-base --is-ancestor <base> <pull request head>` succeeds, the head already contains the base: there is nothing to merge.

Otherwise, go on only when none of these holds. The first two block the run:

- **Untrusted code:** the head is untrusted, as [Untrusted code](../../unattended/SKILL.md#untrusted-code) in the `unattended` skill describes. Check `<pull request head>` there, rather than the `headRefOid` of step 1, since the run merges that commit. When `<baseRefName>` is not the default branch, run the command there that lists commits on the base too, with the base's SHA for `<headRefOid>`, since the merge brings in commits that the head does not hold. Report the logins that are not trusted. A merge of untrusted code cannot be checked, and the push would start CI on it in the name of someone else.
- **The cost of the push:** step 7 finds one, and the config does not hold `drop-approval`. Step 7 reads rulesets, which leave out classic branch protection. So when a reviewer's latest review there reads `APPROVED`, and `gh api repos/<owner>/<repo>/branches/<baseRefName> --jq .protection.enabled` fails or prints anything but `false`, the push may drop that approval: count that as a cost too.
- **A worktree that an earlier run kept** for this pull request, at the path step 2 below gives or that path with a counter behind it, still waits for the user. It does when a merge is in progress there on `<pull request head>` (`git -C <path> rev-parse HEAD` prints it, and `git -C <path> rev-parse --verify --quiet MERGE_HEAD` succeeds), or when its `HEAD` is ahead of that commit (`git -C <path> merge-base --is-ancestor <pull request head> HEAD` succeeds, and the two differ). Leave it as it is, since the user may be working in it. Report its path, what it still waits for (`git -C <path> status`), and the ways on that [Work that stays unpushed](#work-that-stays-unpushed) gives. End with `Status: partial`, since the user has something to do.

## 2. Check out the head

Skip step 2's choice of a checkout, and make no use of a local branch or a worktree that someone may work in. Add a detached worktree where the agent instructions place worktrees, else at `../.worktrees/<repo>/` beside the main checkout, the first entry of `git worktree list`. Name its folder `update-branch-<number>`, or `update-branch-<number>-2`, `-3`, and so on when that path is taken. A path that `git worktree list` still names is taken too, even when its folder is gone, since `git worktree add` refuses it:

```bash
git worktree add --detach <path> <pull request head>
```

Then resolve the toolchain in it, as step 2 describes, and run every command below inside it. Nothing ignored is in a new worktree, so the ignored-file check is needed only before a merge that follows an install. When that check finds a file in the way, or fails, stop as for a merge that stays unpushed.

## 3. Pull the base branch

Step 1 above fetched it. Leave the local base branch alone.

## 4. Merge

Merge as step 4 describes, with a message that names the branches, since git's own would name only the SHA, and with `rerere` off, since it can fill in an older resolution that hides a conflict:

```bash
<toolchain invocation> git -c rerere.enabled=false merge --no-ff --no-commit -m "Merge branch '<baseRefName>' into <headRefName>" <base>
```

When conflicts come up and the config does not hold `resolve-conflict`, run `git merge --abort`, and leave the branch unpushed.

With `resolve-conflict`, resolve each conflict that the history settles: the commits of each side say what it meant, and the result keeps both, or a commit or the description says outright which one wins. A guess settles nothing. Resolve the settled files first and stage them. When a conflict is then left, such as a file that one side deleted without a word on why, leave its markers in place, and leave the branch unpushed.

## 5. Check the merge

Run the checks as step 5 describes. When the merge broke one, fix it only when the config holds `resolve-conflict`, and only when the history settles what the fix must be. Otherwise, leave the branch unpushed. The same goes for a check that fails on the merge and not on the base alone, whatever the cause. A check that cannot run here, such as one that needs a secret, does not hold the push back: name it in the report.

Draft each description edit as step 5 does, with no rerun: an item that the checks above ran on the merge keeps its tick, naming the new base, and every other stale item is unticked.

## 6. Commit

Commit without asking, with the message of that merge (`git commit --no-edit --cleanup=strip`, since Git otherwise keeps its comment on the conflicts). When the commit fails, such as on signing or a hook, leave the branch unpushed, and keep signing and hooks on.

## 7. Push

Right before the push, read the pull request once more, with the query of step 1. Push nothing when it is no longer open, when its base branch is another one than at the start, or when its `headRefOid` is not `<pull request head>`. Read the cost of the push again too, as step 1 above does, and push nothing when the config does not allow it.

With `edit-pull-request`, read the description again, and untick each stale item in that text before the push. Write nothing private in it, such as a local path or what the config holds. When the edit fails, push nothing. When the push fails after it, tick those items again, since the old head is still the one they name.

Push as [The account that pushes](#the-account-that-pushes) describes. When the push is rejected, try nothing else: a moved head brings commits that nobody checked, and the next run starts from them. When it fails without an answer, such as on a timeout, first compare `git ls-remote` with `HEAD` as step 7 does, and try once more only when it did not take effect.

Once the push is verified, note the full SHA of the pushed commit (`git -C <worktree> rev-parse HEAD`), which step 8 needs after the worktree is gone. Then make the other description edits when the config holds `edit-pull-request`, and remove the worktree from another folder with `git worktree remove <path>`. When that refuses, keep it and report it.

## Work that stays unpushed

Whenever a step above leaves the branch unpushed, nothing on GitHub changes. What happens to the worktree depends on what it holds:

- **Nothing but Git's own work:** a merge that was aborted, or a clean one without a fix. Abort it when it is not committed (`git merge --abort`), and remove the worktree, since the next run makes the same merge. When Git refuses either, such as on a file that a check changed or added, keep the worktree, and report its path and Git's error.
- **A conflict that `resolve-conflict` let the run work on, settled or not, or a fix:** keep the worktree as it is, with its merge in progress or its commit. `git worktree remove` deletes a detached commit without a warning, so check before you remove one.

For a kept worktree, report both ways on. The user can finish it there: resolve what is open, commit, and push with `git push <head remote> HEAD:<headRefName>`. When the head moved, Git rejects that push until they have merged the new head there too: `git fetch <remote> pull/<number>/head`, then `git merge FETCH_HEAD`. Or they can drop it with `git worktree remove --force <path>` and run `/update-branch <number>`, which starts over and asks.

## 8. Watch the push

Watch the checks as step 8 describes, for at most 30 minutes, and then report the ones still pending. The worktree is gone by now, so use the SHA noted in step 7 in place of its `HEAD`, from the checkout the run started in: `git ls-tree --full-tree <sha> .github/workflows`, and `--commit <sha>` for the runs. Rerun a job only when the config holds `rerun-checks`. Fix nothing that failed.

## Stacks

Without `stack`, update only the named pull request, against its base branch as it is on GitHub. After the push, or once the run knows that it pushes nothing, report each other pull request of the stack whose head lacks its base, those above this one included: one for which `gh api "repos/<owner>/<repo>/compare/<its baseRefName>...<its headRefOid>" --jq .behind_by` prints more than 0.

With `stack`, list the stack, and run steps 1 to 7 above for each pull request, bottom first, each in a worktree of its own. Before each push, read the list again: update none that was not in the first list, and report each that left it. Stop at the first pull request that is blocked or stays unpushed, and leave the ones above it as they are. One that already contains its base needs no push, so go on to the next. Then watch each pushed one.

## The report

Give these in the run's last message, for each pull request the run touched, in the order and with the status line that [The report](../../unattended/SKILL.md#the-report) in the `unattended` skill sets:

- The pull request's URL, its base, and the merge commit that was pushed, or why none was.
- The account that pushed, when the config names it. Otherwise, say that the remote's own credentials decided it, and name the active `gh` account when it edited the description or reran a job.
- Each conflict and each fix, with how it was resolved and the commit that settles it. For each one left open, give the file, what each side meant, and the decision to make.
- The checks that ran, those that could not, each failure that kept the branch unpushed, with the lines that show it, and each failure that the base already had.
- The cost of the push, when it dropped an approval, may have dropped one under classic branch protection, or blocks the merge.
- Each description edit made, and each one drafted and not made, in full.
- Each offer of step 5 left to the user, with its drafted text.
- The checks in CI, with each failure, each job rerun, and each check still pending.
- The other pull requests of the stack that are behind.
- The path of each worktree kept, with the ways on. When a local branch holds the old head, say that it is now behind.

When `CI` is `true`, others may read this message in the job's log, and the device is gone after it. So leave out what is private, such as a local path, and say what kind of detail you left out. Say of a kept worktree only that its work is lost, and that `/update-branch <number>` on a device starts over.

A run that pushed, or found nothing to merge, and that skipped nothing, failed at nothing, and left nothing to the user, ends with `Status: done`. A blocked one that pushed nothing ends with `Status: blocked`. Every other run ends with `Status: partial`. That includes one of a stack that pushed one pull request and was blocked on the next, and one that pushed and left another pull request of the stack behind its base, such as the one above it.
