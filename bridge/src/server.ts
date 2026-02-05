import Fastify from "fastify";
import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";

type StreamEvent = { type: "thought" | "answer"; chunk: string };

type AgentRunner = {
  run: (message: string, sessionId: string) => AsyncIterable<StreamEvent>;
};

const fastify = Fastify({ logger: true });

const AGENT_WORKSPACE = process.env.AGENT_WORKSPACE || process.cwd();
const BRIDGE_PORT = Number(process.env.BRIDGE_PORT || 3001);
const CLAUDE_COMMAND = process.env.CLAUDE_COMMAND || "claude";
const CLAUDE_ARGS = process.env.CLAUDE_ARGS
  ? process.env.CLAUDE_ARGS.split(" ").filter(Boolean)
  : ["--permission-mode", "bypassPermissions"];

const sessionAgents = new Map<string, AgentRunner>();

const scanDocs = async (docsPath: string): Promise<string[]> => {
  const entries = await fs.readdir(docsPath, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(docsPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await scanDocs(fullPath);
      results.push(...nested.map((item) => path.join(entry.name, item)));
    } else {
      results.push(entry.name);
    }
  }
  return results;
};

const docsPath = path.join(AGENT_WORKSPACE, "docs");

const initDocs = async () => {
  try {
    const docsList = await scanDocs(docsPath);
    if (docsList.length > 0) {
      fastify.log.info({ docs: docsList }, "docs discovered");
    } else {
      fastify.log.info("docs directory present but empty");
    }
  } catch (error) {
    fastify.log.info("docs directory not found");
  }
};

const createCliAgent = (): AgentRunner => ({
  run: async function* (message: string) {
    const child = spawn(CLAUDE_COMMAND, CLAUDE_ARGS, {
      cwd: AGENT_WORKSPACE,
      env: process.env,
      stdio: ["pipe", "pipe", "pipe"]
    });

    let spawnError: Error | null = null;
    child.on("error", (err) => {
      spawnError = err;
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString("utf-8").trim();
      if (text) {
        fastify.log.warn({ stderr: text }, "claude stderr");
      }
    });

    if (child.stdin) {
      child.stdin.write(`${message}\n`);
      child.stdin.end();
    }

    const exitPromise = new Promise<number | null>((resolve) => {
      child.on("close", (code) => resolve(code));
    });

    if (child.stdout) {
      for await (const chunk of child.stdout) {
        yield { type: "answer", chunk: chunk.toString("utf-8") };
      }
    }

    const exitCode = await exitPromise;
    if (spawnError) {
      yield {
        type: "answer",
        chunk: `\n[bridge] failed to start claude: ${spawnError.message}\n`
      };
    } else if (exitCode && exitCode !== 0) {
      yield {
        type: "answer",
        chunk: `\n[bridge] claude exited with code ${exitCode}\n`
      };
    }
  }
});

const getAgent = (sessionId: string): AgentRunner => {
  const existing = sessionAgents.get(sessionId);
  if (existing) {
    return existing;
  }

  const agent = createCliAgent();
  sessionAgents.set(sessionId, agent);
  return agent;
};

fastify.post("/chat", async (request, reply) => {
  const body = request.body as { session_id?: string; message?: string };
  const sessionId = body?.session_id || "default";
  const message = body?.message || "";

  reply.raw.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive"
  });
  reply.hijack();

  try {
    const agent = getAgent(sessionId);
    for await (const event of agent.run(message, sessionId)) {
      const payload = JSON.stringify({ session_id: sessionId, chunk: event.chunk });
      reply.raw.write(`event: ${event.type}\n`);
      reply.raw.write(`data: ${payload}\n\n`);
    }
  } catch (error) {
    const payload = JSON.stringify({
      session_id: sessionId,
      chunk: "Bridge error while running the agent."
    });
    reply.raw.write("event: answer\n");
    reply.raw.write(`data: ${payload}\n\n`);
  } finally {
    reply.raw.end();
  }
});

const start = async () => {
  await initDocs();
  await fastify.listen({ port: BRIDGE_PORT, host: "0.0.0.0" });
};

start().catch((error) => {
  fastify.log.error(error);
  process.exit(1);
});
