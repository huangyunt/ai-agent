import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import * as z from "zod";
import { getChunkText, invokeChatStream } from "./chat.js";

const wsChatSchema = z.preprocess(
  (raw) => (raw == null || typeof raw !== "object" ? {} : raw),
  z.object({
    type: z.literal("chat"),
    message: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((s) => (s == null ? "" : s.trim()))
      .refine((s) => s.length > 0, { message: "message is required" }),
  })
);

function safeSend(socket: WebSocket, payload: object) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

export function attachChatWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: "/api/ws/chat" });

  wss.on("connection", (socket) => {
    socket.on("message", async (raw) => {
      let parsed: z.infer<typeof wsChatSchema>;
      try {
        const json = JSON.parse(String(raw));
        const r = wsChatSchema.safeParse(json);
        if (!r.success) {
          safeSend(socket, { type: "error", error: r.error.flatten() });
          return;
        }
        parsed = r.data;
      } catch {
        safeSend(socket, { type: "error", message: "invalid_json" });
        return;
      }

      try {
        const stream = await invokeChatStream(parsed.message);
        for await (const chunk of stream) {
          if (socket.readyState !== WebSocket.OPEN) return;
          const text = getChunkText(chunk);
          if (text) safeSend(socket, { type: "delta", delta: text });
        }
        safeSend(socket, { type: "done" });
      } catch (err) {
        console.error(err);
        safeSend(socket, { type: "error", message: "internal_server_error" });
      }
    });
  });
}
