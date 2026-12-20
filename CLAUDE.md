# Claude Code

All project rules live in AGENTS.md (shared with other agents). They are mandatory.

@AGENTS.md

## Claude-specific notes

- Before every `git commit`, run the `/pre-commit-review` skill (rule 6). Do not commit until it ends with no blocking or major findings.
- Use the task list to track the red → green → refactor steps of the workflow.
- If a shell picks up an old Node (`styleText` export errors from rolldown), run `nvm use` or prefix commands with the Node 24 path.
