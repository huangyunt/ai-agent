/** 读取后端 POST /api/chat 返回的 text/plain 分块流 */
export async function readPlainTextStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal: AbortSignal,
  onAccumulated: (fullText: string) => void
): Promise<string> {
  const decoder = new TextDecoder();
  let accumulated = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (signal.aborted) {
      await reader.cancel().catch(() => {});
      return accumulated;
    }
    accumulated += decoder.decode(value, { stream: true });
    onAccumulated(accumulated);
  }
  accumulated += decoder.decode();
  onAccumulated(accumulated);
  return accumulated;
}
