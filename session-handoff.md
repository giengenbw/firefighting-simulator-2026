# Session handoff

## Resume here

1. `pwd` and confirm repository root `D:/firefighting-simulator-2026`.
2. Read `claude-progress.md`, `feature_list.json`, `AGENTS.md`, and `CLAUDE.md`.
3. Check `git status --short --branch` and `git log --oneline -5`.
4. Run `./init.sh` (Git Bash on Windows; it runs syntax checks and the browser gameplay harness).
5. Continue the highest-priority unfinished item in `feature_list.json`: `terrain-hlf20-3d-fidelity`.

## Verified baseline

- `./init.sh` passed on 2026-12-03 in Git Bash; it includes syntax checks and the Edge harness.
- Edge verified title-screen WASD auto-start and walking through real CDP keyboard events, mouse-driven camera rotation, incident dispatch, HLF entry/vehicle movement/exit and rotating wheel assemblies, fire suppression, rewards/save, and all six free-fleet selections.
- The 1440x900 WebGL 2 scene rendered 49,304 triangles, 485 draw calls, 230 HLF 20 mesh objects, at least 15 buildings, and 191 sampled framebuffer colors; no browser exceptions.
- The harness exercises a rendered scene, alarm dispatch, HLF entry and WASD movement, exit, fire suppression, reward/save, and an LF 10 garage purchase.
- Screenshot output: `.harness-artifacts/fs26-playability.png` (generated, git-ignored).
- Start locally with `node serve.js`.

## Important constraints

- Keep one active feature at a time; update `claude-progress.md` and `feature_list.json` when verified state changes.
- Current renderer is a real Three.js/WebGL 2 procedural 3D vertical slice, not Farming Simulator-level art quality or a finished asset pipeline.
- HLF 20 is a 218-mesh original procedural model with recognizable equipment, but it still lacks polished PBR materials, interior, detailed lighting, animation, and collision.
- Keep improving one verifiable visual slice at a time; do not add unlicensed third-party game assets.
