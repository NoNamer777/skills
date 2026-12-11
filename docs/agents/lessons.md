# Lessons

Rules that review feedback taught on earlier pull requests, for every change to this repository. The `record-lessons` skill reads this file and adds to it.

## Skills

- When a skill routes the repository's tools through a toolchain invocation, resolve it before the first command that runs them, and route every such command through it, installs and pushes included. Hooks run on commit, pull, and push, and a lockfile rebuild or codegen runs the tools too. NoNamer777/skills#150, NoNamer777/skills#180
- When a skill decides from `git cherry` or `git range-diff` that local commits already exist elsewhere, also rule out merge commits (`git rev-list --merges`), since both skip them and a merge can hold content nowhere else. NoNamer777/skills#152, NoNamer777/skills#173
- When a skill's text acts on part of a command's output, such as naming the merges a log prints, run the command on a real case and check that its flags keep that part, since a flag such as `--no-merges` can drop it without an error. NoNamer777/skills#153
- Never search for a bare issue or pull request number, since it matches any text holding those digits: read a GitHub issue's cross-references from its timeline, and search text for `#<number>`. NoNamer777/skills#153
- Use the term a skill already defines, such as "agent instructions", rather than a narrower near-synonym, since a reader takes the new term for a different scope. NoNamer777/skills#153, NoNamer777/skills#167, NoNamer777/skills#170, NoNamer777/skills#172, NoNamer777/skills#174, NoNamer777/skills#179
- When a skill gains an action, such as an offer that edits an issue, add its result to the skill's report step, since the report is where the user sees what the run changed. NoNamer777/skills#153, NoNamer777/skills#166, NoNamer777/skills#168, NoNamer777/skills#169, NoNamer777/skills#171, NoNamer777/skills#172
- When a rule rules out a form, update each example of it, in the rule's own sentence and in templates, since an agent copies the example rather than the rule beside it. NoNamer777/skills#155
- Place each rule in the step that holds its inputs and runs before what it decides: a sub agent cannot use what another one running beside it finds, and a rule about what to post belongs before the post. NoNamer777/skills#156, NoNamer777/skills#165, NoNamer777/skills#166, NoNamer777/skills#167, NoNamer777/skills#169, NoNamer777/skills#171, NoNamer777/skills#180
- When two skills state the same rule, such as `review`'s clean-up and `clean-up` step 3, copy every sentence and command the rule relies on into both, and change them together, since an agent running one skill does not read the other. NoNamer777/skills#157, NoNamer777/skills#169, NoNamer777/skills#173
- When a rule has a later run read a record, such as the head a round checked, check each step that removes or skips that record, since a removal written for another case drops it without an error. NoNamer777/skills#157
- When a skill reads a command's failure as an answer, such as a missing file, first rule out its other causes, such as a ref that does not resolve, since both can exit with the same code. NoNamer777/skills#166, NoNamer777/skills#173
- When a skill acts on an answer, such as a choice it offers the user or a tracker search, give every outcome, a no and a failed command included, a path through each later step that acts on it, since a step written for one answer applies to the others too. NoNamer777/skills#168, NoNamer777/skills#169, NoNamer777/skills#170, NoNamer777/skills#172, NoNamer777/skills#174, NoNamer777/skills#179, NoNamer777/skills#180
- When a change narrows, widens, or lifts a rule, search the skill for each other step that states it, and change them together, since a step left on the old rule undoes the change. NoNamer777/skills#171, NoNamer777/skills#174, NoNamer777/skills#179, NoNamer777/skills#180, NoNamer777/skills#181
- When a skill's step calls a host tool, such as the Claude desktop app's `change_directory`, read the tool's description for when it takes effect, and have the step wait for that point before it relies on the change, since a tool that acts only when the turn ends leaves the rest of the turn where it was. NoNamer777/skills#171
- When a skill gives one template for files with different readers, such as a repository lessons file and a personal one, check that each sentence holds in every file it opens, and limit the ones that do not, since an agent copies a template whole. NoNamer777/skills#178
- Define each placeholder a rule decides by, such as `<owner>`, and say what holds when it has no value, as in a repository with no remote, since an agent left to guess fills it differently on each run. NoNamer777/skills#178
- When a skill takes more than one kind of input, such as a GitHub issue or a tracker key, word each new action for every kind, or give each kind its own path, since an action worded for one has no command for the other. NoNamer777/skills#179

## Changelog

- Name every behavior a commit adds or changes in its changelog entry and the description, a skipped step included, since readers learn a release from its entries. NoNamer777/skills#179, NoNamer777/skills#180, NoNamer777/skills#181

## Security

- When a skill has an agent read an outside system with the user's credentials, have the user pick the identity, through the main agent when a sub agent reads, and quote no secret from what it reads, since only some log sources mask them. NoNamer777/skills#154
