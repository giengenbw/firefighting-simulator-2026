# Codex repository instructions

This repository supports long-running coding-agent work. Preserve a clear, verifiable handoff between sessions.

## Before code changes

1. Run `pwd` and confirm `D:/firefighting-simulator-2026` (or the active checkout root).
2. Read `claude-progress.md` and `feature_list.json` for verified state and the next feature.
3. Read `CLAUDE.md` for the shared workflow rules.
4. Run `git log --oneline -5` and inspect `git status --short --branch`.
5. Run `./init.sh`. In Windows PowerShell, invoke with Git Bash, for example:
   `& "$env:LOCALAPPDATA\Programs\Git\bin\bash.exe" ./init.sh`
6. If baseline validation fails, fix that blocker before adding or extending a feature.

## During implementation

- Work on the highest-priority unfinished item in `feature_list.json` and keep at most one feature `in_progress`.
- Implement one feature at a time; avoid unrelated refactors and do not weaken verification.
- Never mark a feature `passing` because code exists. Required behavior, automated validation, and recorded evidence are all required.
- Update durable repository state rather than relying on chat context.
- After any game code or scene change, run `node harness/run.mjs` (also included in `./init.sh`).
- The harness checks a nonblank rendered world, browser exceptions, incident dispatch, HLF entry/driving/exit, fire suppression, rewards/save, and garage purchasing. Inspect `.harness-artifacts/fs26-playability.png` after scene/UI changes.
- The harness requires an active WebGL 2 scene, real terrain/model draw calls, visible HLF 20 meshes, and gameplay input delivered through browser CDP. Its visual gates detect blank output; they do not certify Farming Simulator-level art quality.
- The browser test hook is available only with `?harness=1`. Keep it disabled in normal sessions.
- Preserve the dependency-free browser startup (`node serve.js`) unless a deliberate stack change is documented.

## Before ending a session

- Update `feature_list.json` and `claude-progress.md` with what was actually verified and any remaining blockers.
- Update `session-handoff.md` when work is likely to continue in another session.
- Confirm `node serve.js` remains the standard launch path.
- Commit clearly when the user requested publishing or the task explicitly asks for a commit; push only on explicit request.
