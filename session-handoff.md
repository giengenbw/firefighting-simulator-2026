# Session handoff

## Resume here

1. `pwd` and confirm repository root `D:/firefighting-simulator-2026`.
2. Read `claude-progress.md`, `feature_list.json`, `AGENTS.md`, and `CLAUDE.md`.
3. Check `git status --short --branch` and `git log --oneline -5`.
4. Run `./init.sh` (Git Bash on Windows; it runs syntax checks and the browser gameplay harness).
5. Continue the highest-priority unfinished item in `feature_list.json`: `terrain-hlf20-3d-fidelity`.

## Latest session changes (2026-12-03)

- Corrected vehicle axis semantics and steering geometry: W follows the truck heading, S reverses, A/D steer the front wheels and alter the path by a speed-dependent turn radius.
- Added movement blocking for matching 3D building/station/warehouse/roadside-tree footprints and world bounds; the collision resolver slides along open axes.
- Fixed mouse-wheel zoom by defining the missing clamp helper and listening during document capture; Three.js chase camera now reads the zoom value.
- Added `.github/workflows/pages.yml` for static GitHub Pages deployment. The `firefightingsimulator` account currently has no repositories, and this checkout's `origin` points at `giengenbw/firefighting-simulator-2026`; do not push to that unrelated remote. Create/choose a repository under the requested account before publishing.
- Latest verification: Edge `node harness/run.mjs` passed rendered WebGL 2 scene, real WASD, W forward projection, S reverse projection, A/D/front-wheel steering, mouse-look, wheel zoom and 3D camera response, collision checks, dispatch, extinguishing, reward/save, garage purchase and free fleet selection. Screenshot: `.harness-artifacts/fs26-playability.png`.

## Verified baseline

- `./init.sh` passed on 2026-12-03 in Git Bash; it includes syntax checks and the Edge harness.
- Edge verified title-screen WASD auto-start and walking through real CDP keyboard events, mouse-look without truck movement/steering, A/D truck steering and front-wheel angle, W/S driving and rolling wheels, incident dispatch, entry/exit, fire suppression, rewards/save, and all six free-fleet selections.
- The on-foot firefighter and parked HLF now have separate positions; W moves the visible avatar while the parked truck stays still, and E boards/exits beside the truck. The game root receives keyboard focus after starting.
- The 1440x900 WebGL 2 scene rendered 51,326 triangles, 582 draw calls, 286 HLF 20 meshes, at least 15 buildings, and 176 sampled framebuffer colors; no browser exceptions.
- The harness exercises a rendered scene, alarm dispatch, HLF entry and WASD movement, exit, fire suppression, reward/save, and an LF 10 garage purchase.
- Screenshot output: `.harness-artifacts/fs26-playability.png` (generated, git-ignored).
- Start locally with `node serve.js`.

## Important constraints

- Keep one active feature at a time; update `claude-progress.md` and `feature_list.json` when verified state changes.
- Current renderer is a real Three.js/WebGL 2 procedural 3D vertical slice, not Farming Simulator-level art quality or a finished asset pipeline.
- HLF 20 is a 286-mesh original procedural model with a basic cab interior, rescue winch, marker lights, fog lamps and folded light mast; it still lacks polished PBR materials, animated doors/lockers/suspension and collision.
- User-provided FS25 Lizard HLF20 ZIP is used only for textual specs (2.6 × 8 × 3.3 m, 12.8 t, 320 hp, 1600 L) and feature cues; no standalone license was found, so do not import its i3d/shapes/DDS assets. The original model now has a basic cab interior, wipers, winch, markers, fog lamps and folded light mast.
- Keep improving one verifiable visual slice at a time; do not add unlicensed third-party game assets.
