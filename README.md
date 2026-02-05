# Claude Agent Bridge MVP

A three-service MVP that streams agent thought and answer events end-to-end.

## What is inside
- `bridge/`: Fastify service that runs the Claude Agent SDK and streams SSE events.
- `backend/`: FastAPI proxy that forwards SSE to the frontend and logs orchestration info.
- `frontend/`: Vite React UI that renders thought and answer panes.
- `docs/`: Local knowledge base scanned by the bridge at startup.

## Quick start
1. Copy env file and update API settings:
   ```bash
   cp .env.example .env
   ```
2. Install backend deps:
   ```bash
   python -m pip install -r backend/requirements.txt
   ```
3. Start everything:
   ```bash
   ./run.sh
   ```

## Environment variables
- `CLAUDE_COMMAND`: CLI command used to launch Claude Code (default `claude`).
- `CLAUDE_ARGS`: CLI arguments passed to Claude Code.
- `ANTHROPIC_API_KEY`: Claude API key (only needed for SDK usage).
- `ANTHROPIC_BASE_URL`: Optional base URL override (only for SDK usage).
- `AGENT_WORKSPACE`: Path for the agent workspace (defaults to repo root).
- `BRIDGE_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`: Service ports.
- `BRIDGE_URL`, `BACKEND_URL`, `VITE_BACKEND_URL`: Service URLs.
- `CORS_ORIGINS`: Comma-separated list of frontend origins.

## Endpoints
- `POST /chat` on backend (`http://localhost:8000/chat`): Proxy endpoint used by the UI.
- `POST /chat` on bridge (`http://localhost:3001/chat`): SSE source.

## Manual SSE check
```bash
curl -N -X POST http://localhost:8000/chat \
  -H 'Content-Type: application/json' \
  -d '{"session_id":"demo","message":"hello"}'
```

## Docs usage
Put reference material in `docs/`. The bridge logs discovered files and injects a system prompt that points the agent to this folder.
