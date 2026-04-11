import { createAgent, HumanMessage, SystemMessage, tool } from "langchain";
import { ChatOpenAI } from "@langchain/openai";
import * as z from "zod";

const systemMessage = new SystemMessage(
  "You are a helpful assistant that can answer questions and help with tasks."
);

const isMockChat = process.env.MOCK_CHAT === "1";
const apiKey = process.env.DEEPSEEK_API_KEY;
if (!isMockChat && !apiKey) {
  throw new Error("Missing DEEPSEEK_API_KEY");
}

/** 示例工具，以后要接 Agent 时再用 */
export const getWeatherTool = tool(
  (input) => `It's always sunny in ${input.city}!`,
  {
    name: "get_weather",
    description: "Get the weather for a given city",
    schema: z.object({
      city: z.string().describe("The city to get the weather for"),
    }),
  }
);

// const agent = createAgent({
//   model: "claude-sonnet-4-6",
//   tools: [getWeatherTool],
// });

const modelWithTools = !isMockChat
  ? new ChatOpenAI({
      model: "deepseek-chat",
      apiKey,
      configuration: { baseURL: "https://api.deepseek.com/v1" },
      streaming: true,
    }).bindTools([getWeatherTool])
  : null;

/** 非流式调用 */
export async function invokeChat(message: string) {
  if (isMockChat) {
    return { content: `mock: ${message}` };
  }
  if (!modelWithTools) {
    throw new Error("Chat model is not initialized");
  }
  return modelWithTools.invoke([systemMessage, new HumanMessage(message)]);
}

/** 流式调用 */
export async function invokeChatStream(message: string) {
  if (isMockChat) {
    async function* mockStream() {
      const chunks = ["mock: ", "收到消息 - ", message];
      for (const c of chunks) {
        await new Promise((r) => setTimeout(r, 20));
        yield { content: c };
      }
    }
    return mockStream();
  }
  if (!modelWithTools) {
    throw new Error("Chat model is not initialized");
  }
  return modelWithTools.stream([systemMessage, new HumanMessage(message)]);
}

/** 将模型 chunk 转为纯文本（兼容 string / 多段 content） */
export function getChunkText(chunk: { content: unknown }): string {
  const c = chunk.content;
  if (typeof c === "string") return c;
  if (!Array.isArray(c)) return "";
  return c
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object" && "text" in part) {
        return String((part as { text?: string }).text ?? "");
      }
      return "";
    })
    .join("");
}
