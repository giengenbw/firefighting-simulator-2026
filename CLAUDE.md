# FS26 long-running development workflow

This file is kept for compatibility with Claude Code. For Codex, follow the equivalent repository rules in `AGENTS.md`. Both agents share the same persistent status files.

## Start of each session

Before changing code:

1. Confirm the repository root with `pwd`.
2. Read `claude-progress.md` and `feature_list.json`.
3. Read `AGENTS.md` for Codex-oriented tool and shell details.
4. Run `git log --oneline -5` and inspect `git status --short --branch`.
5. Run `./init.sh` (on Windows PowerShell, invoke it through Git Bash: `& "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe" ./init.sh`).
6. If baseline validation fails, repair the baseline before starting feature work.

## Work rules

- Select only the highest-priority unfinished feature in `feature_list.json`; keep at most one feature `in_progress`.
- Work on one feature at a time. Avoid unrelated refactors and do not weaken validation.
- A feature is `passing` only after its required behavior and tests pass and evidence is written to the feature entry and `claude-progress.md`.
- Keep project status in repository files, not only in chat. Update `session-handoff.md` for meaningful multi-session changes.
- Preserve the dependency-free launch unless an intentional, documented stack change is made.
- Do not describe the current procedural Three.js scene as Farming Simulator-level art quality; it is a first 3D vertical slice, not a finished production asset pipeline.

## End of session

1. Run `./init.sh` after code changes and inspect the generated screenshot after scene/UI changes.
2. Update `feature_list.json`, `claude-progress.md`, and, for longer work, `session-handoff.md` with verified results and blockers.
3. Leave the project startable using `node serve.js`.
4. Commit with a clear message when the user requested publishing or the task explicitly includes a commit. Push only when explicitly requested.
