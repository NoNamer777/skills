# Lessons

Rules that review feedback taught on earlier pull requests, for every change to this repository. The `record-lessons` skill reads this file and adds to it.

## Skills

- When a skill routes the repository's tools through a toolchain invocation, resolve it before the first command that runs them, and route every such command through it, installs and pushes included. Hooks run on commit, pull, and push, and a lockfile rebuild or codegen runs the tools too. NoNamer777/skills#150
- When a skill decides from `git cherry` or `git range-diff` that local commits already exist elsewhere, also rule out merge commits (`git rev-list --merges`), since both skip them and a merge can hold content nowhere else. NoNamer777/skills#152

## Security

- When a skill has an agent read an outside system with the user's credentials, have the user pick the identity, through the main agent when a sub agent reads, and quote no secret from what it reads, since only some log sources mask them. NoNamer777/skills#154
