# Contributing

This file covers adding and changing skills, writing a skill's steps, the checks, the changelog, and releases.

## Adding or changing a skill

Follow these rules in every change that adds, renames, removes, or changes a skill.

- Put each skill in its own folder, `skills/<name>/`, or `unreleased/<name>/` for a skill you hold back, as [Unreleased skills](#unreleased-skills) describes, with a `SKILL.md` at its root. Name the folder after the `name` in the frontmatter of `SKILL.md`, in kebab-case.
- List each skill folder in the `skills` array of `.claude-plugin/plugin.json`, as `./skills/<name>`, in the same change that adds, renames, or removes it, except for a skill you hold back in `unreleased/`, as [Unreleased skills](#unreleased-skills) describes.
- Keep the [Skills](README.md#skills) table in `README.md` in step with `plugin.json`: add, rename, or remove its row in the same change, and update the row when a skill's purpose changes.
- Bump `version` in `.claude-plugin/plugin.json` in every change that ships to users, since installed copies update only when it changes. Follow semver, and take the largest bump that applies:
  - **Major** for a removed or renamed skill, or a breaking change to an existing one: a call, file, or setting that worked before fails or is ignored until the user changes it, such as an argument with a new name or a file that has to move. A change that still handles the old form is not breaking, and neither is a narrower default that leaves a step to the user.
  - **Minor** for a new skill, or new behavior in an existing one: something it did not do before, such as a new argument or offer. List it under `### Added` in the changelog. A deprecation, listed under `### Deprecated`, is minor too.
  - **Patch** for every other change to an existing skill, such as a fix, or changed behavior: the skill does something it already did in another way, or no longer does it. A step added to correct a failure is a fix, not new behavior, when its changelog entry says what went wrong before.

  Add the version's section to `CHANGELOG.md` in the same change, as [Changelog](#changelog) describes. A [release series](#release-series) bumps `version` once, in its last change.

## Writing a skill's steps

Follow these rules in every change to a skill; review feedback on earlier pull requests taught them.

- Use the term a skill already defines, such as "agent instructions", rather than a narrower near-synonym, since a reader takes the new term for a different scope.
- Place each rule in the step that holds its inputs and runs before what it decides: a sub agent cannot use what another one running beside it finds, and a rule about what to post belongs before the post.
- When a skill acts on an answer, such as a choice it offers the user or a tracker search, give every outcome, a no and a failed command included, a path through each later step that acts on it. A step written for one answer applies to the others too.
- When a skill gains an action, such as an offer that edits an issue, add its result to the skill's report step, since the report is where the user sees what the run changed.
- When a skill routes the repository's tools through a toolchain invocation, such as `mise exec --`, resolve it before the first command that runs them, and again when the pins change. Route every such command through it, installs and pushes included: hooks run on commit, checkout, restore, switch, merge, rebase, pull, and push, and a lockfile rebuild or codegen runs the tools too. Run each one from inside the checkout it acts on, since `mise exec --` takes the pins of the folder it starts in, even with `git -C`. `git worktree add` stays outside this rule, since the toolchain is resolved in the checkout it creates.
- When a change narrows, widens, or lifts a rule, search the skill for each other step that states it, and change them together, since a step left on the old rule undoes the change.
- When a change replaces the test a rule applies, such as "changes no file the run covers", or a command a step runs, such as `gh pr checkout`, try the new one on each case the old one handled. When the new one reads more than the old one, such as merge commits, try each case on those too. Keep each case the new one no longer handles, or drop it on purpose and name it in the pull request's description and the changelog entry, as [Changelog](#changelog) describes. A narrower test or command otherwise drops the case without an error.
- When more than one skill states the same rule, such as when to remove a review's state file in `review` and `clean-up`, copy every sentence and command the rule relies on into each, and change them together. An agent running one skill does not read the others, so a skill can point to another for a rule only when it tells the agent to load that skill, in that step or an earlier one, or names the file that holds the rule.
- When a skill moves a checkout that already exists, keep each ignored file in it unless the user gives it up, since git otherwise overwrites one without a word. Pass `--no-overwrite-ignore` to `git switch`, `git checkout`, and `git merge --ff-only`, also for a command that the agent instructions or a guide they point to give. `git pull`, `git reset` with `--hard` or `--keep`, `git rebase`, `git rebase --abort`, and `gh pr checkout` lack that flag, and a merge that is no fast-forward ignores it. Replace such a command with ones that take the flag, such as a fetch and a fast-forward for `git pull`, or check for ignored files in the way, in either letter case, before each one that can add a file. Before a rebase, also check the files and folders its replayed commits add: pass `--root` to `git diff-tree --stdin`, and `-m` too for a rebase that keeps merges. It otherwise prints nothing for a commit without a parent or for a merge, and with `-c` it leaves out the `--line-prefix`.
- When a skill takes more than one kind of input, word each action on it for every kind, or give each kind its own path. An issue, for example, can be on GitHub, in the current repository or another one, or in a tracker. A pull request can be given by URL, by number, or not at all. A skill can leave out a kind when it says so and stops, or when it names what to run instead. Check the existing actions in the skill's other steps too, since an action worded for one kind has no command for another, or acts on the wrong issue or pull request.
- When a skill compares a branch with its pull request, or fast-forwards it, name the pull request's head: its `headRefOid` once fetched, or `FETCH_HEAD` right after `git fetch <remote> pull/<number>/head`. Do not read the branch's upstream, as `@{u}`, the counts of `git status -sb`, and a `git merge --ff-only` that names no commit do. `gh pr checkout` stores a URL as the remote of a fork that has no named one, and `@{u}` then does not resolve. A bare `git fetch` is no substitute, since it can leave `FETCH_HEAD` at another branch.
- When a later step reads another branch as `<remote>/<branch>`, such as the base, or as `git switch --track` does, fetch that branch by name: `git fetch <remote> "+refs/heads/<branch>:refs/remotes/<remote>/<branch>"`. The fetch of a pull request's head refreshes no remote-tracking branch. Each fetch replaces `FETCH_HEAD`, so fetch the branch before the fetch whose `FETCH_HEAD` the skill reads, or save the SHA from `FETCH_HEAD` first. For a force-push, name the old head, as in `--force-with-lease=<branch>:<old head>`, since a bare `--force-with-lease` compares with the remote-tracking branch, which a fetch moves.
- In a clone that does not fetch every branch, such as a single-branch one, create the pull request's branch from the SHA of the pull request's head when it belongs to the same repository and does not exist locally. Use `git switch --no-overwrite-ignore -c <branch> <SHA>`, since `git switch --track` and `gh pr checkout` fail there, even after a fetch of the branch by name. The new branch has no upstream, so name both sides of each push, as in `git push <remote> HEAD:<branch>`.

## Unreleased skills

Hold back a skill that is not ready for release in `unreleased/<name>/`, with its `SKILL.md` at its root, instead of in `skills/`. Leave it out of `.claude-plugin/plugin.json`, and leave `version` and `CHANGELOG.md` alone. Release it by moving the folder with `git mv unreleased/<name> skills/<name>` and, in the same change, listing it in `plugin.json`, bumping `version`, and adding the changelog entry.

Leaving a skill in `skills/` and out of `plugin.json` does not hold it back, for two reasons:

- `npx skills add` searches the `skills/` folder, and the skills `plugin.json` lists, so it installs a skill in `skills/` whether it is listed or not. It does not search `unreleased/`.
- Claude Code detects a plugin update by its `version`. While `version` stays the same, `claude plugin update` and auto-update leave an installed copy alone, but a fresh install copies the current files. A skill listed without a bump therefore reaches new users and never existing ones.

## Checks

The [CI workflow](.github/workflows/ci.yaml) runs these checks on every pull request and push to `main`. To run them locally, install the Node.js and pnpm versions that `devEngines` in `package.json` names, then the dependencies with `pnpm install`. On a pull request, CI also checks that each commit message and the title are [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/), with the rules in `.commitlintrc.json`.

| Command             | What it checks                                                                                                                               |
|:--------------------|:---------------------------------------------------------------------------------------------------------------------------------------------|
| `pnpm check-skills` | The frontmatter of every `SKILL.md` under `skills/` and `unreleased/`: valid YAML, a `name` that matches the folder, and a `description`     |
| `pnpm format-check` | The formatting of the JSON, YAML, and TypeScript files, and the order of the imports, with Prettier                                          |
| `pnpm lint`         | The TypeScript files, with ESLint                                                                                                            |
| `pnpm lint-md`      | The Markdown files, with markdownlint, and that each relative link points at a file and heading that exist                                   |
| `pnpm typecheck`    | The types of the TypeScript files                                                                                                            |
| `pnpm test`         | The tests of the repository's scripts, with Vitest. It runs in watch mode, opens the Vitest UI, and writes a coverage report to `coverage/`  |
| `actionlint`        | The workflows in `.github/workflows/`, with [actionlint](https://github.com/rhysd/actionlint), which you install yourself                    |

`pnpm format` formats every file that `pnpm format-check` covers. `pnpm install` also installs Git hooks with lefthook. Before each commit, they format the staged files, fix what markdownlint can in the staged Markdown files, and add the fixes to the commit. They also lint each commit message with commitlint.

## Dependencies

Renovate keeps the dependencies, the pinned actions, Node.js, and pnpm current, as [`.github/renovate.json`](.github/renovate.json) configures. It merges the non-major updates of the development tools and actions once CI passes, and opens every other update for review.

## Changelog

[CHANGELOG.md](CHANGELOG.md) follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Its first section is always `## [Unreleased]`, which stays in place through every release and stays empty unless a [release series](#release-series) is collecting its entries there. Every change that bumps `version` in `.claude-plugin/plugin.json` adds a section for that version right below it, in the same pull request:

- Head the section `## [<version>] - <date>`, with the date the pull request merges in `YYYY-MM-DD` form.
- Group the entries under `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, or `### Security`. Write each entry for someone who uses the skills.
- Add a link reference for the version at the bottom of the file, below `[unreleased]` and above the older ones: `[<version>]: https://github.com/NoNamer777/skills/releases/tag/v<version>`.
- Point the `[unreleased]` link reference at the new tag: `[unreleased]: https://github.com/NoNamer777/skills/compare/v<version>...HEAD`.

Every pull request's description must name every behavior the change adds or changes, a skipped step included, and so must its changelog entries, those of a [release series](#release-series) included. Both must claim no more than the change does, such as "every command" when some are left out, since readers learn a release from its entries.

Changes that leave the version alone, such as edits to this file, get no entry, except in a release series.

## Release series

Work split across several pull requests can ship as one version instead of one per pull request, when its pull requests can wait for each other. Track the series in an issue, and in each pull request:

- Say in the description that it belongs to the series, and link the issue.
- Until the last pull request, leave `version` alone and add the change's entries under `## [Unreleased]`, grouped as [Changelog](#changelog) describes.
- In the last pull request, bump `version` once, by the largest change in the series, and move the entries from `## [Unreleased]` into the version's section, leaving `## [Unreleased]` empty again.

Until the last pull request merges, `main` holds changes that no version marks. `npx skills add` and fresh plugin installs copy them, while existing plugin installs keep the last version, as [Unreleased skills](#unreleased-skills) explains.

## Releasing

Release each version once the pull request that bumps it merges. Installed plugins update as soon as `version` changes on `main`; the tag and the GitHub release mark that version for people who read the repository or install with skills.sh, and the release's discussion in [Announcements](https://github.com/NoNamer777/skills/discussions/categories/announcements) tells the people who follow the repository.

1. Switch to `main`, bring it up to date, and check that `plugin.json` holds the version you release:

   ```bash
   git switch main
   git pull --ff-only
   ```

2. Create a signed, annotated tag and push it:

   ```bash
   git tag -s v<version> -m "v<version>"
   git push origin v<version>
   ```

3. Publish a GitHub release for the tag, either on [the new release page](https://github.com/NoNamer777/skills/releases/new):
   1. Select the `v<version>` tag you pushed in step 2, so the release uses the signed tag.
   2. Set the title to `Release v<version>`.
   3. Paste the version's section from `CHANGELOG.md` into the description, without its `## [<version>]` heading.
   4. Tick **Create a discussion for this release** and pick the **Announcements** category.
   5. Click **Publish release**.

   Or with `gh`: save the version's section from `CHANGELOG.md`, without its heading, to a file outside the repository, and pass it as the notes. `--verify-tag` makes `gh` use the signed tag from step 2 and stop when it is missing, instead of creating an unsigned one, and `--discussion-category` opens the release's announcement:

   ```bash
   gh release create v<version> --verify-tag --title "Release v<version>" --discussion-category Announcements --notes-file <file>
   ```

   A release published without its announcement gets one afterward, from its id in `gh api repos/NoNamer777/skills/releases`:

   ```bash
   gh api -X PATCH repos/NoNamer777/skills/releases/<id> -f discussion_category_name=Announcements
   ```
