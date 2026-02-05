# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands
- Start all services: `./run.sh`
- Backend only (FastAPI): `python -m uvicorn backend.app.main:app --reload --port 8000`
- Bridge only (Fastify): `npm --prefix bridge run dev`
- Frontend only (Vite): `npm --prefix frontend run dev -- --port 5173 --host 0.0.0.0`

## Architecture
- `bridge/`: Node + Fastify service that owns the Claude Agent SDK. It streams SSE events from `/chat` with `event: thought` and `event: answer` JSON payloads.
- `backend/`: FastAPI proxy that forwards SSE from the bridge, logs orchestration info, and exposes `/chat` to the frontend.
- `frontend/`: Vite React UI that renders the thought stream separately from the final answer.
- `docs/`: Knowledge base scanned by the bridge on startup.

## Docs Usage
- Treat `docs/` as the local knowledge base. The bridge logs any discovered files and injects a system message pointing the agent to this folder.
- Add any project context, API references, or runbooks to `docs/` and reference them when responding to user questions.
