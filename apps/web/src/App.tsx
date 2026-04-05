import { useRef, useState } from "react";
import "./App.css";

function App() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleSend = async () => {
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

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (signal.aborted) {
          await reader.cancel().catch(() => {});
          return;
        }
        accumulated += decoder.decode(value, { stream: true });
        setResponse(accumulated);
      }
      accumulated += decoder.decode();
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

  return (
    <div className="App">
      <header className="App-header">
        <div className="chat-shell">
          <div>
            <h1 className="chat-title">AI Agent</h1>
            <p className="chat-subtitle">输入消息后按回车或点击发送</p>
          </div>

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
