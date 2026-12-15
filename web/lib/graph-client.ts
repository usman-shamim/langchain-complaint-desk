import { Client } from "@langchain/langgraph-sdk";

export function graphClient() {
  return new Client({
    apiUrl: process.env.LANGGRAPH_API_URL ?? "http://127.0.0.1:2024",
    apiKey: process.env.LANGSMITH_API_KEY,
  });
}
