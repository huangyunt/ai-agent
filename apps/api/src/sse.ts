import type { Response } from "express";

/** SSE 单帧：一个或多个 data 行 + 空行结束 */
export function sseDataLine(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export function sseDone(): string {
  return "data: [DONE]\n\n";
}

export function writeSseHeaders(res: Response) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.flushHeaders();
}
