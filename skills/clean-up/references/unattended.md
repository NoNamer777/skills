# Unattended

An unattended run follows the rules of the `unattended` skill, and the steps of `clean-up` with the changes below. It removes only what the merge made redundant, and writes only what the config allows. A step named here is that step of `SKILL.md`, with what the section on it below changes.

Where a step asks the user, offers something, or waits, and nothing below says otherwise, take no action, and list it in the report as left to the user. When the question is whether something may go, it stays, with everything that holds it, such as the worktree of a file or the branch of a worktree.

## The actions

`clean-up.actions` in the config holds what the run may do:

| Action                 | What it allows                                                                               | Without it                                       |
|:-----------------------|:---------------------------------------------------------------------------------------------|:-------------------------------------------------|
| `remove`               | Remove the pull request's worktrees and local branch, and update the main checkout           | The run is blocked                               |
| `delete-remote-branch` | Delete the merged head branch on GitHub (step 3)                                             | The report names the branch                      |
| `resolve-thread`       | Resolve the review threads whose fix holds in the merged code (step 3)                       | The report lists them                            |
| `create-issue`         | File one follow-up issue for the review points that still hold (step 3)                      | The report holds its draft                       |
| `edit-issue`           | Tick met criteria and correct stale text on the user's own issues (step 6)                   | The report lists each edit                       |
| `close-issue`          | Close such an issue, or move it in its tracker, once every criterion is met (step 6)         | The report names the issue                       |
| `edit-pull-request`    | Tick the test plan items that hold on the user's own pull request (step 6)                   | The report lists each tick                       |
| `post-merge`           | Run the steps after a merge that write outside the checkout, never a release (step 5)        | The report lists each step                       |
| `stack`                | Clean up the other merged pull requests of the stack                                         | The report lists what each left                  |
| `sweep`                | Clean up the other worktrees and branches whose pull request merged (step 7)                 | The report lists them                            |

## The account that writes

`clean-up.account` in the config is the **writing account**: it deletes the remote branch, files and edits issues, edits the pull request, and runs the `gh` commands of step 5. Without it, each command runs as the steps give it: the active `gh` account writes, and the remote's own credentials, such as an SSH key, decide who deletes the branch. An issue or pull request is the user's own when it is the writing account's, or else the active account's. A tracker's tools write as whoever is signed in there, so there the user's own issues are that person's.

The top-level `account` posts reviews, and here it only resolves the threads it opened.

When the config names an account, take its spelling from `gh api --hostname <host> "users/<account>" --jq .login`, since `gh auth token` compares letter case. `<host>` is the host in the pull request's URL. Then run each `gh` command that writes as follows, and read the token again in each shell call:

```bash
token="$(gh auth token --hostname <host> --user <account>)" && [ -n "$token" ] && GH_TOKEN="$token" GH_ENTERPRISE_TOKEN="$token" gh <command>
```

Delete the remote branch over HTTPS with that token, also when the remote uses SSH, since an SSH key decides the account by itself. Git uses an `extraheader` from its config or a `~/.netrc` entry before it asks a credential helper, so the command turns both off. The helper reads the token itself, for this host alone, which keeps it out of a Git hook's environment, though a hook can still ask Git for it. The two variables in front keep Git from asking an askpass program or the terminal for another login:

```bash
GIT_ASKPASS= GIT_TERMINAL_PROMPT=0 <toolchain invocation> git -c credential.helper= -c 'credential.https://<host>.helper=!f() { token="$(gh auth token --hostname <host> --user <account>)" && [ -n "$token" ] && GH_TOKEN="$token" GH_ENTERPRISE_TOKEN="$token" gh auth git-credential "$@"; }; f' -c http.proactiveAuth=basic -c "http.https://<host>/<owner>/<repo>.git.extraheader=" push "--force-with-lease=refs/heads/<headRefName>:<tip>" https://<host>/<owner>/<repo>.git --delete "refs/heads/<headRefName>"
```

Keep both checks in each command: with an empty token, `gh` acts as the active account. Never print the token or write it to a file, and leave `gh auth switch` alone.

When the token cannot be read or is empty, an active `gh` that already acts as that account will do: check `[ "$(gh api graphql -f query='{viewer{login}}' --jq .data.viewer.login)" = "<account>" ]`, and leave the token out of the commands. The helper in the deletion is then `!gh auth git-credential`. Otherwise, skip every write of that account, and go on with the rest.

Skip the deletion alone when the config names a writing account, and one of these could make another account do it:

- `git --version` is older than 2.46, which ignores `http.proactiveAuth`.
- A value that `git config --get-regexp '^url\..*\.(push)?insteadof$'` prints is the start of the URL, so Git rewrites it.

When a write fails without an answer, such as on a timeout, first check whether it took effect, and try once more only when it did not. Write nothing private to GitHub or a tracker, such as a local path or what the config holds.

## 1. Confirm the merge

Resolve `<owner>/<repo>` and each `<number>` as step 1 does, then read the config with the current folder as `--checkout`, before the rest of step 1. When the argument names no pull request and step 1 would ask which one, the run is blocked: list the ones it found.

When a pull request is open, remove nothing, and say so. When it closed without a merge, remove nothing, and report what is still here and `/clean-up <number>`, which asks.

Otherwise the run is blocked, and ends before it changes anything, when one of these holds:

- Step 1 stops for another reason, such as no remote that names the repository.
- The settings hold no `remove`, or no `clean-up` at all, as from an `unattended` skill older than this one.
- `<baseRefName>` or `<headRefName>` holds a character outside `[A-Za-z0-9._/@+#-]`, since the shell expands one such as `$` inside the double quotes of a command. Check this before a command uses either name.

Apply the last check to every other branch name too, such as one of the stack or the sweep, before a command uses it: leave such a branch and its worktree, and report it. In a `gh api` path or query, write `#` as `%23` and `+` as `%2B`.

## 2. Find the worktree and the branch

An unclear branch is not the pull request's: leave it and its worktree, and report it with what it holds beyond the default branch. Do the same with each of several branches that `git branch --points-at` lists.

Before the fetches, note where the local default branch is: `<old>`, from `git -C <main checkout> rev-parse "refs/heads/<default branch>"`. After them, note `<new>`, from `git rev-parse "refs/remotes/<remote>/<default branch>"`. Step 4 moves the main checkout to that commit, so that the run checks out only what it checked.

### Whose code the run touches

Then find out whether the code is **trusted**, as [Untrusted code](../../unattended/SKILL.md#untrusted-code) in the `unattended` skill describes, with these commits in place of the ones it lists:

- **The pull request's:** `compare/<baseRefOid>...<headRefOid>`, since the default branch holds its commits by now. When `<baseRefName>` is not the default branch, the code is untrusted, since that list then leaves out the commits below it.
- **What step 4 brings in:** `compare/<old>...<new>`, which holds every pull request merged since the last update. The authors of these commits alone decide here. Skip this when `<old>` is `<new>`, or when step 4 will find the main checkout busy.

The code is untrusted too when the install in the main checkout is out of date already, by the test at the end of step 4's second paragraph, since nothing tells whose code that install would run.

When any of it is untrusted, the rules for untrusted code hold for every command in the rest of the run, in the main checkout too: hooks off, no toolchain, and no command from the repository. Report the logins that are not trusted.

### What stays

A worktree stays, with its branch, when one of these holds. Give the reason, and what would be lost:

- **Changes:** `git -C <path> status --porcelain --untracked-files=normal` prints something. Pass that flag in every status check of steps 2, 3, and 7, except where a step gives another value, since `status.showUntrackedFiles` in the user's config can hide untracked files.
- **Commits:** its tip is not part of what merged, by step 2's checks. A branch without a worktree stays for this reason too, and so does everything of a pull request whose base branch is gone and whose work is not on the default branch.
- **An ignored file that may be unique:** `git -C <path> status --ignored --porcelain --untracked-files=normal` prints a `!!` line that is none of these:
  - A dependency folder that the package manager fills from a lockfile, such as `node_modules`.
  - The output or cache of a tool, which a config file or a package script on the default branch names as such, as `outDir` or a coverage folder. A line in `.gitignore` alone does not say what a folder holds.
  - A copy of what the main checkout holds at the same path: `cmp` finds a file equal there, or `diff -r` a folder.
- **A process:** step 2's process check finds one, or a process has its current folder there. List those with `lsof -w -d cwd -F pn`, which prints a path on each line that starts with `n`. Look for `<path>` or a folder in it, with its symlinks resolved (`cd <path> && pwd -P`). Without `lsof`, as in Git Bash, go by step 2's check alone. Stop a task runner's daemon only for trusted code.

Check all four again right before the removal.

## 3. Remove the worktree and the branch

When the run started inside a worktree to remove, leave that worktree and its branch, and move no session. Report `/clean-up <number>` from the main checkout as the way on.

Remove each worktree with `git -c status.showUntrackedFiles=normal worktree remove <path>`. Without that setting, Git deletes untracked files that the user's config hides, rather than refuse. Wait for each removal that runs in the background to end before step 4.

**The remote branch:** with `delete-remote-branch`, delete it when step 3 would offer to. Report it otherwise.

**The review state:** the config is read already, so take `account` from there. Report what the review leaves open as step 3 says, then act on it:

- **`resolve-thread`:** resolve each unresolved thread that the top-level `account` opened and whose fix holds in the merged code, with the token of `account`. Only report a thread whose point the author declined, and one of another login.
- **`create-issue`:** file the one follow-up issue that step 3 offers, when its work belongs in `<owner>/<repo>`, that repository tracks its work in GitHub issues, and a search finds no issue that tracks it, open or closed. Put in it only points you checked against the merged code. Leave out each one that describes a vulnerability or something private, and each finding marked as never to be posted: those are only in the report. Record the issue's URL in the state file with each point it holds.

Record each lesson as `record-lessons` describes for an unattended run.

Keep the state file, and the observations file, while it holds something the user has neither answered nor filed: a comment of an unposted draft, a left-out Suggestion or Nit, a finding held back, a follow-up, an unverified claim, an open point, or an observation. Leave out those that no longer hold in the merged code. Report the path, and that `/clean-up <number>` on this device takes them up. Otherwise, remove each as step 3 says.

## 4. Update the main checkout

Use `<new>` in place of each fetch in step 4, and of `<remote>/<default branch>` in its fast-forward. From the merged branch, bring the local default branch up to date with `git fetch . "<new>:refs/heads/<default branch>"`.

With untrusted code, leave the install to the user, and report the command. Leave the checkout as it is when the `unattended` skill says not to check the code out, because a filter or another program in Git's config can run something from it.

## 5. Run the post-merge steps

Run the steps that stay on this device. With `post-merge`, also run each one that writes outside the checkout and whose condition holds, such as unassigning a closed issue. Whatever the config holds, leave to the user a tag, a release, a published package, a deployment, and each step that needs a choice.

With untrusted code, take the steps that the repository's own files name from `git show <old>:<file>`, since an untrusted author can have changed them, and leave each step that runs the repository's tools to the user.

## 6. Check the linked issues, test plan, and notes

Right before an edit, read the text again, and change only the lines that the edit is about.

- **`edit-issue`:** on the user's own issues, tick each criterion that the default branch meets, with what shows it in the report, and correct each claim the merge made stale.
- **`close-issue`:** close the user's own issue when it has criteria, every one is met, and no open pull request still cites it. For a tracker issue, make the transition its workflow gives a merged change, and leave it when more than one fits. When a criterion can only be checked after a later event, leave the issue open, and draft the comment that names it in the report. When the run closes an issue, run the steps of step 5 for a closed issue too, under the same rules.
- **`edit-pull-request`:** on the user's own pull request, tick each test plan item that what already ran shows to hold, and name in the tick what showed it. Start no workflow.

The folder of kept checks stays: report its path and its files. Edit no note: give the drafted text of each update.

## 7. Offer a sweep

Find the other worktrees and branches as step 7 does, and report what it would offer.

With `sweep`, clean up each one whose pull request merged, as steps 2 and 3 above describe, its review state included. Check its code first, as [Whose code the run touches](#whose-code-the-run-touches) says for the pull request's commits. Leave everything else, and report it:

- One whose pull request closed without a merge.
- A branch or a detached worktree without a pull request, also when it holds no commits of its own, since another session may have just made it.
- A branch that step 7 would ask about.
- One of a pull request in this run's stack, which needs `stack`.

## Stacks

With `stack`, run steps 2, 3, 5, and 6 for each other merged pull request of the stack, bottom first. Step 4 and step 7 still run once. Without it, list them with what each left.

## The report

Give these in the run's last message, in the order and with the status line that [The report](../../unattended/SKILL.md#the-report) in the `unattended` skill sets:

- Everything step 8 lists, for each pull request the run touched.
- Whether the code was trusted, and what the run left out when it was not.
- For each thing that stays: its path or name, the reason, and the files or commits that would be lost.
- The accounts that wrote, and each write that was skipped or failed, with the reason and its drafted text.
- Each step left to the user, with the command that does it. For a pull request with something left, that is `/clean-up <number>` from the main checkout.
- Each lesson, with the file it was written to, or in full when it was written to none.

When `CI` is `true`, others may read this message in the job's log, and the device is gone after it. So leave out what is private, such as a local path, and each vulnerability, of which you give only the number. Say what kind of detail you left out.

End with `Status: done` when everything the merge made redundant is gone, and the run skipped nothing, failed at nothing, and left nothing to the user. A run that found only open pull requests ends with it too. A blocked one ends with `Status: blocked`. Every other run ends with `Status: partial`.
