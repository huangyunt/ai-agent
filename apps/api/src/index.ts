import "dotenv/config";
import http from "node:http";
import cors from "cors";
import express from "express";
import * as z from "zod";
import { getChunkText, invokeChatStream } from "./chat.js";
import { sseDataLine, sseDone, writeSseHeaders } from "./sse.js";
import { attachChatWebSocket } from "./wsChat.js";

const port = Number(process.env.PORT) || 8000;
const app = express();

app.use(cors({ origin: true }));
app.use(express.json());

const chatBodySchema = z.preprocess(
  (raw) => (raw == null || typeof raw !== "object" ? {} : raw),
  z.object({
    message: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((s) => (s == null ? "" : s.trim()))
      .refine((s) => s.length > 0, { message: "message is required" }),
  })
);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "api" });
});

/** 原始 HTTP 分块：正文为连续 UTF-8 文本 */
app.post("/api/chat", async (req, res) => {
  try {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    // 调用模型，返回流式响应数据
    const stream = await invokeChatStream(parsed.data.message);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.flushHeaders();

    for await (const chunk of stream) {
      const text = getChunkText(chunk);
      if (text) res.write(text);
    }
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "internal_server_error" });
    } else {
      res.end();
    }
  }
});

/** SSE：`text/event-stream`，帧为 `data: {"delta":"..."}\\n\\n`，结束 `data: [DONE]\\n\\n` */
app.post("/api/chat/sse", async (req, res) => {
  try {
    const parsed = chatBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    // 调用模型，返回流式响应数据
    const stream = await invokeChatStream(parsed.data.message);
    writeSseHeaders(res);

    for await (const chunk of stream) {
      const text = getChunkText(chunk);
      if (text) res.write(sseDataLine({ delta: text }));
    }
    res.write(sseDone());
    res.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "internal_server_error" });
    } else {
      res.end();
    }
  }
});

const server = http.createServer(app);
attachChatWebSocket(server);
server.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
