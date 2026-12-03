#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "==> Repository: $PWD"
command -v node >/dev/null || { echo "Node.js is required." >&2; exit 1; }

echo "==> JavaScript syntax checks"
node --check game.js
node --check scene3d.js
node --check serve.js
node --check harness/run.mjs

echo "==> Browser playability and render harness"
node harness/run.mjs

echo "==> Verification passed. Start the game with: node serve.js"
if [[ "${RUN_START_COMMAND:-0}" == "1" ]]; then
  exec node serve.js
fi
