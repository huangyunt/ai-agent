import { useState } from "react";
import "./App.css";

function App() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSend = () => {
    const text = message.trim();
    if (!text) {
      setError("请输入内容再发送");
      return;
    }
    setError(null);
    fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        setResponse(data.content);
        if (!response.ok) {
          const msg =
            typeof data?.error === "object" && data.error?.fieldErrors?.message
              ? String(data.error.fieldErrors.message[0])
              : `请求失败 (${response.status})`;
          setError(msg);
          return;
        }
      })
      .catch((error) => {
        console.error(error);
      });

  };

  return (
    <div className="App">
      <header className="App-header">
        <input
          type="text"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />
        <button type="button" onClick={handleSend} disabled={!message.trim()}>
          Send
        </button>

        <div id="response">
          <p>{response}</p>
        </div>
        {error && <p style={{ color: "#f85149", marginTop: 8 }}>{error}</p>}
      </header>
    </div>
  );
}

export default App;
