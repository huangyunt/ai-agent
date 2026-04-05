import { HumanMessage, SystemMessage, tool } from "langchain";
import { ChatOpenAI } from "@langchain/openai";
import * as z from "zod";

const systemMessage = new SystemMessage(
  "You are a helpful assistant that can answer questions and help with tasks."
);

const apiKey = process.env.DEEPSEEK_API_KEY;
if (!apiKey) {
  throw new Error("Missing DEEPSEEK_API_KEY");
}

const model = new ChatOpenAI({
  model: "deepseek-chat",
  apiKey,
  configuration: { baseURL: "https://api.deepseek.com/v1" },
  streaming: true,
});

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

export async function invokeChat(message: string) {
  return model.invoke([systemMessage, new HumanMessage(message)]);
}
