#!/usr/bin/env sh
set -eu

# Build single-file agent binary with pkg.
# Run from repository root.

cd agent
npm install
npx pkg dist/index.js --targets node20-linux-x64,node20-macos-x64,node20-win-x64 --out-path ../release
