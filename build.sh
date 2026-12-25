#!/usr/bin/env sh
# Puts into build/app what the image needs. It is one image with four programs, and its argument names one of them, see main.ts.
# An agent never gets to see its own tests, so they stay outside.
set -eu
cd "$(dirname "$0")"
rm -rf build
mkdir -p build/app
cp -r main.ts server.ts levels.yaml package.json package-lock.json .npmrc LICENSE check door limits model run build/app
cp -r --parents ./*/agent.yaml ./*/instructions build/app
rm -r build/app/*/test build/app/run/try
npm ci --prefix build/app --omit=dev --ignore-scripts --prefer-offline --no-audit --no-fund
