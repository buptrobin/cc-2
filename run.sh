#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  . "$ROOT_DIR/.env"
  set +a
fi

BRIDGE_PORT="${BRIDGE_PORT:-3001}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
BRIDGE_URL="${BRIDGE_URL:-http://localhost:${BRIDGE_PORT}}"
BACKEND_URL="${BACKEND_URL:-http://localhost:${BACKEND_PORT}}"
VITE_BACKEND_URL="${VITE_BACKEND_URL:-$BACKEND_URL}"
CLAUDE_COMMAND="${CLAUDE_COMMAND:-claude}"
CLAUDE_ARGS="${CLAUDE_ARGS:---permission-mode bypassPermissions}"
ANTHROPIC_BASE_URL="${ANTHROPIC_BASE_URL:-}"
AGENT_WORKSPACE="${AGENT_WORKSPACE:-$ROOT_DIR}"

export BRIDGE_PORT BACKEND_PORT FRONTEND_PORT BRIDGE_URL BACKEND_URL VITE_BACKEND_URL CLAUDE_COMMAND CLAUDE_ARGS ANTHROPIC_BASE_URL AGENT_WORKSPACE

if [ ! -d "$ROOT_DIR/bridge/node_modules" ]; then
  npm --prefix "$ROOT_DIR/bridge" install
fi

if [ ! -d "$ROOT_DIR/frontend/node_modules" ]; then
  npm --prefix "$ROOT_DIR/frontend" install
fi

python -m uvicorn backend.app.main:app --reload --port "$BACKEND_PORT" &
BACKEND_PID=$!

npm --prefix "$ROOT_DIR/bridge" run dev &
BRIDGE_PID=$!

npm --prefix "$ROOT_DIR/frontend" run dev -- --port "$FRONTEND_PORT" --host 0.0.0.0 &
FRONTEND_PID=$!

cleanup() {
  kill "$BACKEND_PID" "$BRIDGE_PID" "$FRONTEND_PID" 2>/dev/null || true
}

trap cleanup EXIT

wait
