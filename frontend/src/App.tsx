import { useMemo, useRef, useState, type FormEvent } from "react";
import { streamSse } from "./lib/sse";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";

const createSessionId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `session-${Math.random().toString(16).slice(2)}`;
};

function App() {
  const sessionIdRef = useRef(createSessionId());
  const [message, setMessage] = useState("");
  const [thought, setThought] = useState("");
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<"idle" | "streaming" | "error">("idle");

  const statusLabel = useMemo(() => {
    if (status === "streaming") return "Streaming";
    if (status === "error") return "Error";
    return "Idle";
  }, [status]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      return;
    }

    setThought("");
    setAnswer("");
    setStatus("streaming");

    try {
      const stream = streamSse(`${backendUrl}/chat`, {
        session_id: sessionIdRef.current,
        message: trimmed
      });

      for await (const evt of stream) {
        if (evt.event !== "thought" && evt.event !== "answer") {
          continue;
        }

        let chunk = "";
        try {
          const data = JSON.parse(evt.data);
          chunk = String(data.chunk || "");
        } catch {
          chunk = evt.data;
        }

        if (evt.event === "thought") {
          setThought((prev) => prev + chunk);
        } else {
          setAnswer((prev) => prev + chunk);
        }
      }

      setStatus("idle");
    } catch (error) {
      setStatus("error");
      setAnswer("The stream failed. Check the backend logs for details.");
    }
  };

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Claude Agent Bridge</p>
          <h1>Stream the mind, capture the answer.</h1>
          <p className="lede">
            A lightweight bridge that shows the agent thought stream separately from
            its final response.
          </p>
        </div>
        <div className="status">
          <span className={`dot ${status}`} />
          <span>{statusLabel}</span>
        </div>
      </header>

      <form className="composer" onSubmit={handleSubmit}>
        <input
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Ask the agent anything"
        />
        <button type="submit" disabled={status === "streaming"}>
          Send
        </button>
      </form>

      <section className="panes">
        <article className="pane thought">
          <h2>Thought Stream</h2>
          <pre>{thought || "Waiting for thought output..."}</pre>
        </article>
        <article className="pane answer">
          <h2>Answer</h2>
          <pre>{answer || "Waiting for answer output..."}</pre>
        </article>
      </section>
    </div>
  );
}

export default App;
