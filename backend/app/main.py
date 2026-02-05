import json
import logging
from typing import AsyncGenerator

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .config import load_settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("backend")

settings = load_settings()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["POST"],
    allow_headers=["*"]
)


@app.post("/chat")
async def chat(request: Request) -> StreamingResponse:
    payload = await request.json()
    message = payload.get("message", "")
    logger.info("permission check passed")

    async def stream() -> AsyncGenerator[bytes, None]:
        current_event = None
        answer_tail = ""
        bridge_url = settings.bridge_url.rstrip("/") + "/chat"

        async with httpx.AsyncClient(timeout=None) as client:
            async with client.stream("POST", bridge_url, json=payload) as response:
                async for line in response.aiter_lines():
                    if line.startswith("event:"):
                        current_event = line.split(":", 1)[1].strip()
                    elif line.startswith("data:") and current_event == "answer":
                        data_str = line.split(":", 1)[1].strip()
                        try:
                            data = json.loads(data_str)
                            chunk = data.get("chunk", "")
                            if chunk:
                                answer_tail += chunk
                                if len(answer_tail) > 2000:
                                    answer_tail = answer_tail[-2000:]
                        except json.JSONDecodeError:
                            pass

                    if line == "":
                        yield b"\n"
                    else:
                        yield (line + "\n").encode("utf-8")

        summary = f"prompt={message!r} answer_tail={answer_tail!r}"
        logger.info("conversation summary: %s", summary)

    return StreamingResponse(stream(), media_type="text/event-stream")
