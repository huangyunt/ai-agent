function formatWsServerError(data: {
  message?: string;
  error?: { fieldErrors?: { message?: string[] } };
}): string {
  const fe = data.error?.fieldErrors?.message;
  if (Array.isArray(fe) && fe.length > 0) return String(fe[0]);
  if (typeof data.message === "string") return data.message;
  if (data.error) return JSON.stringify(data.error);
  return "server_error";
}

/** WS 协议：`{type:"chat",message}` → 多条 `{type:"delta",delta}` → `{type:"done"}`。development 下先打 `/api/health`，避免 CRA 代理尚未注册 upgrade 时首连 WS 挂起。 */
export function runWsChatStream(
  message: string,
  signal: AbortSignal,
  onAccumulated: (text: string) => void
): Promise<void> {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  const url = `${proto}://${window.location.host}/api/ws/chat`;

  const primeDevProxy = (): Promise<void> => {
    if (process.env.NODE_ENV !== "development") return Promise.resolve();
    if (signal.aborted) return Promise.resolve();
    return fetch("/api/health", { signal }).then(
      () => {},
      () => {}
    );
  };

  return primeDevProxy().then(() => {
    if (signal.aborted) return Promise.resolve();

    return new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      let accumulated = "";
      let settled = false;

      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener("abort", onAbort);
        fn();
      };

      const onAbort = () => {
        ws.close();
        finish(() => resolve());
      };
      signal.addEventListener("abort", onAbort);

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "chat", message }));
      };

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as {
            type?: string;
            delta?: string;
            message?: string;
            error?: { fieldErrors?: { message?: string[] } };
          };
          if (data.type === "delta" && typeof data.delta === "string") {
            accumulated += data.delta;
            onAccumulated(accumulated);
          } else if (data.type === "done") {
            finish(() => resolve());
            ws.close();
          } else if (data.type === "error") {
            finish(() => reject(new Error(formatWsServerError(data))));
            ws.close();
          }
        } catch {
          finish(() => reject(new Error("invalid_server_message")));
          ws.close();
        }
      };

      ws.onerror = () => {
        finish(() => reject(new Error("WebSocket 连接错误")));
      };

      ws.onclose = () => {
        if (settled) return;
        finish(() => {
          if (signal.aborted) resolve();
          else if (!accumulated) reject(new Error("连接已关闭"));
          else resolve();
        });
      };
    });
  });
}
