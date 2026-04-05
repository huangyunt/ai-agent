import { useEffect, useState } from "react";

type Health = { ok: boolean; service: string };

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setError("无法连接后端 /api/health"));
  }, []);

  return (
    <main className="app">
      <h1>React + TypeScript + Webpack</h1>
      <p className="muted">Monorepo 前端应用（pnpm workspace）</p>
      <section className="card">
        <h2>后端状态</h2>
        {error && <p className="err">{error}</p>}
        {health && (
          <pre className="code">{JSON.stringify(health, null, 2)}</pre>
        )}
      </section>
    </main>
  );
}
