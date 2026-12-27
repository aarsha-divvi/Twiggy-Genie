#!/usr/bin/env bash
set -euo pipefail

if [ ! -f .env ]; then
  echo "Missing .env — copy .env.example to .env first."
  exit 1
fi

set -a
source .env
set +a

echo "Starting Twiggy Genie services..."
node apps/api/dist/index.js &
API_PID=$!
node apps/mcp/dist/index.js &
MCP_PID=$!
npm run start -w @twiggy/web &
WEB_PID=$!

trap 'kill $API_PID $MCP_PID $WEB_PID 2>/dev/null || true' EXIT INT TERM
wait
