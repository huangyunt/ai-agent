import { useRef, useState } from "react";
import "./App.css";
import { readPlainTextStream } from "./plainTextStreamClient";
import { readSseDeltaStream } from "./sseClient";
import { runWsChatStream } from "./wsChatClient";

type StreamMode = "plain" | "sse" | "ws";

function App() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [streamMode, setStreamMode] = useState<StreamMode>("sse");
  const abortRef = useRef<AbortController | null>(null);

  const sendViaPlainReadableStream = async () => {
    const text = message.trim();
    if (!text) {
      setError("请输入内容再发送");
      return;
    }
    if (streaming) return;

    setError(null);
    setResponse("");
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;

    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
        signal,
      });

      const ct = res.headers.get("content-type") || "";

      if (!res.ok) {
        if (ct.includes("application/json")) {
          const data = await res.json().catch(() => ({}));
          const msg =
            typeof data?.error === "object" &&
            data.error?.fieldErrors?.message
              ? String(data.error.fieldErrors.message[0])
              : `请求失败 (${res.status})`;
          setError(msg);
        } else {
          const t = await res.text();
          setError(t.trim() || `请求失败 (${res.status})`);
        }
        return;
      }

      if (!res.body) {
        setError("当前环境不支持流式读取");
        return;
      }

      if (!ct.includes("text/plain")) {
        setError("服务端未返回纯文本流（text/plain）");
        return;
      }

      const reader = res.body.getReader();
      const finalText = await readPlainTextStream(reader, signal, setResponse);
      setResponse(finalText);
    } catch (err: unknown) {
      const aborted =
        err instanceof DOMException && err.name === "AbortError";
      const abortedLegacy =
        err instanceof Error && err.name === "AbortError";
      if (aborted || abortedLegacy) return;
      console.error(err);
      setError("网络异常，请稍后重试");
    } finally {
      setStreaming(false);
    }
  };

  const sendViaSse = async () => {
    const text = message.trim();
    if (!text) {
      setError("请输入内容再发送");
      return;
    }
    if (streaming) return;

    setError(null);
    setResponse("");
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;

    setStreaming(true);

    try {
      const res = await fetch("/api/chat/sse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
        signal,
      });

      const ct = res.headers.get("content-type") || "";

      if (!res.ok) {
        if (ct.includes("application/json")) {
          const data = await res.json().catch(() => ({}));
          const msg =
            typeof data?.error === "object" &&
            data.error?.fieldErrors?.message
              ? String(data.error.fieldErrors.message[0])
              : `请求失败 (${res.status})`;
          setError(msg);
        } else {
          const t = await res.text();
          setError(t.trim() || `请求失败 (${res.status})`);
        }
        return;
      }

      if (!res.body) {
        setError("当前环境不支持流式读取");
        return;
      }

      if (
        !ct.includes("text/event-stream") &&
        !ct.includes("event-stream")
      ) {
        setError("服务端未返回 SSE（text/event-stream）");
        return;
      }

      const reader = res.body.getReader();
      let accumulated = "";
      await readSseDeltaStream(reader, signal, (delta) => {
        accumulated += delta;
        setResponse(accumulated);
      });
      setResponse(accumulated);
    } catch (err: unknown) {
      const aborted =
        err instanceof DOMException && err.name === "AbortError";
      const abortedLegacy =
        err instanceof Error && err.name === "AbortError";
      if (aborted || abortedLegacy) return;
      console.error(err);
      setError("网络异常，请稍后重试");
    } finally {
      setStreaming(false);
    }
  };

  const sendViaWebSocket = async () => {
    const text = message.trim();
    if (!text) {
      setError("请输入内容再发送");
      return;
    }
    if (streaming) return;

    setError(null);
    setResponse("");
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    const { signal } = abortRef.current;

    setStreaming(true);

    try {
      await runWsChatStream(text, signal, setResponse);
    } catch (err: unknown) {
      const aborted =
        err instanceof DOMException && err.name === "AbortError";
      const abortedLegacy =
        err instanceof Error && err.name === "AbortError";
      if (aborted || abortedLegacy) return;
      console.error(err);
      setError("网络异常，请稍后重试");
    } finally {
      setStreaming(false);
    }
  };

  const handleSend = async () => {
    if (streamMode === "ws") {
      await sendViaWebSocket();
      return;
    }
    if (streamMode === "sse") {
      await sendViaSse();
      return;
    }
    await sendViaPlainReadableStream();
  };

  return (
    <div className="App">
      <header className="App-header">
        <div className="chat-shell">
          <div>
            <h1 className="chat-title">智障机器人</h1>
            <p className="chat-subtitle">输入消息后按回车或点击发送</p>
          </div>

          <fieldset
            className="chat-stream-mode"
            disabled={streaming}
            aria-label="流式传输方式"
          >
            <legend className="chat-stream-legend">流式传输</legend>
            <div className="chat-stream-options">
              <label className="chat-stream-option">
                <input
                  type="radio"
                  name="streamMode"
                  checked={streamMode === "sse"}
                  onChange={() => setStreamMode("sse")}
                  aria-label="SSE（/api/chat/sse）"
                />
                <span>SSE（/api/chat/sse）</span>
              </label>
              <label className="chat-stream-option">
                <input
                  type="radio"
                  name="streamMode"
                  checked={streamMode === "plain"}
                  onChange={() => setStreamMode("plain")}
                  aria-label="纯文本分块（/api/chat）"
                />
                <span>纯文本分块（/api/chat）</span>
              </label>
              <label className="chat-stream-option">
                <input
                  type="radio"
                  name="streamMode"
                  checked={streamMode === "ws"}
                  onChange={() => setStreamMode("ws")}
                  aria-label="WebSocket（/api/ws/chat）"
                />
                <span>WebSocket（/api/ws/chat）</span>
              </label>
            </div>
          </fieldset>

          <div className="chat-input-row">
            <input
              className="chat-input"
              type="text"
              placeholder="说点什么…"
              value={message}
              aria-label="消息内容"
              onChange={(e) => {
                setMessage(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
            />
            <button
              type="button"
              className="chat-send"
              onClick={handleSend}
              disabled={!message.trim() || streaming}
            >
              {streaming ? "生成中…" : "发送"}
            </button>
          </div>

          {error && (
            <p className="chat-error" role="alert">
              {error}
            </p>
          )}

          <div
            className={`chat-output${streaming ? " chat-output--streaming" : ""}`}
          >
            <p className="chat-output-label">回复</p>
            {response ? (
              <p className="chat-output-text">
                {response}
                {streaming && <span className="chat-cursor" aria-hidden />}
              </p>
            ) : (
              <p className="chat-output-placeholder">
                {streaming ? "正在生成…" : "回复会显示在这里"}
              </p>
            )}
          </div>
        </div>
      </header>
    </div>
  );
}

export default App;
