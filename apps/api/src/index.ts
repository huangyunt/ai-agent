// import cors from "cors";
import { createAgent, HumanMessage, SystemMessage, tool } from "langchain";
import * as z from "zod";
import express from "express";
import { ChatOpenAI } from "@langchain/openai";
import { StringOutputParser } from "@langchain/core/output_parsers";
import "dotenv/config";

const systemMessage = new SystemMessage(
  "You are a helpful assistant that can answer questions and help with tasks."
);

const app = express();
const port = Number(process.env.PORT) || 8000;

// app.use(express.json());

const getWeather = tool(
  (input) => `It's always sunny in ${input.city}!`,
  {
    name: "get_weather",
    description: "Get the weather for a given city",
    schema: z.object({
      city: z.string().describe("The city to get the weather for"),
    }),
  }
);

const model = new ChatOpenAI({
  model: 'deepseek-chat',
  apiKey: process.env.DEEPSEEK_API_KEY,
  configuration: { baseURL: 'https://api.deepseek.com/v1' },
  streaming: true,
})

const invokeChat = async (message: string) => {
  return await model.invoke([systemMessage, new HumanMessage(message)]);
};

invokeChat("Hello, how are you?").then((response) => {
  console.log(response.content);
});

// app.get("/api/health", async (_req, res) => {
//   const response = await invokeChat("Hello, how are you?");
//   res.json({ ok: true, service: "api", response });
// });

// app.listen(port, () => {
//   console.log(`API listening on http://localhost:${port}`);
// });
