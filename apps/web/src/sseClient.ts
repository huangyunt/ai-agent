/**
 * 用 fetch + ReadableStream 解析 SSE（支持 POST；EventSource 仅 GET）
 * 服务端约定：每帧 `data: {"delta":"..."}\n\n`，结束 `data: [DONE]\n\n`
 */
export async function readSseDeltaStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal: AbortSignal,
  onDelta: (delta: string) => void
): Promise<void> {
  const decoder = new TextDecoder();
  let carry = "";

  const consumeEventBlock = (block: string) => {
    const lines = block.split("\n");
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const raw = dataLines.join("\n");
    if (raw === "[DONE]") return;
    try {
      const obj = JSON.parse(raw) as { delta?: string };
      if (typeof obj.delta === "string" && obj.delta.length > 0) {
        onDelta(obj.delta);
      }
    } catch {
      /* 忽略非 JSON 帧 */
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (signal.aborted) {
      await reader.cancel().catch(() => {});
      return;
    }
    carry += decoder.decode(value, { stream: true });
    const parts = carry.split("\n\n");
    carry = parts.pop() ?? "";
    for (const block of parts) {
      if (block.trim()) consumeEventBlock(block);
    }
  }
  carry += decoder.decode();
  if (carry.trim()) {
    for (const block of carry.split("\n\n")) {
      if (block.trim()) consumeEventBlock(block);
    }
  }
}
