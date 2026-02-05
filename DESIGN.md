# Claude Agent Bridge MVP Design

## Overview
The project is a three-service MVP that streams Claude Code CLI output to a web UI through a bridge and a proxy. The bridge invokes the `claude` CLI, the backend proxies the SSE stream and adds orchestration logs, and the frontend renders the stream.

## Goals
- Stream agent output in real time to the browser.
- Keep services loosely coupled with a simple SSE event format.
- Allow easy swapping of the agent runtime (CLI today, SDK later).
- Honor `AGENT_WORKSPACE` and project-local knowledge in `docs/`.

## Architecture
- `bridge/` (Fastify, Node)
  - Runs the Claude Code CLI process and streams stdout as SSE.
  - Scans `AGENT_WORKSPACE/docs` on startup and logs discovered files.
  - Exposes `POST /chat` returning `text/event-stream`.
- `backend/` (FastAPI, Python)
  - Proxies the SSE stream from the bridge to the frontend.
  - Logs a pre-check and a post-run summary.
  - Exposes `POST /chat` used by the UI.
- `frontend/` (Vite + React)
  - Sends prompts via `fetch` and parses SSE from the backend.
  - Renders answer stream (and placeholder thought pane).

## Data Flow
1. Browser sends `{ session_id, message }` to `backend /chat`.
2. Backend logs "permission check passed", forwards request to `bridge /chat`.
3. Bridge spawns `claude` CLI, writes `message` to stdin, streams stdout as SSE events.
4. Backend proxies SSE lines to the browser without buffering.
5. Frontend parses SSE and appends chunks to the Answer pane.

## SSE Event Format
- Content type: `text/event-stream`
- Events:
  - `event: answer`
  - `data: {"session_id":"...","chunk":"..."}`
- Thought events are reserved for future support but not produced by the CLI integration.

## Session Handling
- Bridge keeps a `Map<session_id, AgentRunner>`.
- Current CLI runner starts a new process per request; the map provides a stable interface for future reuse.

## Configuration
Defined in `.env.example` and loaded by `run.sh`:
- `CLAUDE_COMMAND` and `CLAUDE_ARGS` control the CLI invocation.
- `AGENT_WORKSPACE` sets the working directory for the CLI process.
- `BRIDGE_URL`, `BACKEND_URL`, `VITE_BACKEND_URL` wire service endpoints.
- `CORS_ORIGINS` controls backend CORS.

## Local Knowledge
- Place project references in `docs/` under `AGENT_WORKSPACE`.
- Bridge logs discovered files at startup to make knowledge sources visible.

## Limitations
- CLI output is plain text only; no thought/answer separation unless the CLI emits structured markers.
- Each request starts a new CLI process, so long-lived context is not preserved yet.

## Future Enhancements
- Add a prompt prefix to point the agent at `docs/`.
- Detect structured output and emit `thought` events.
- Implement persistent sessions with a single long-lived CLI process.
