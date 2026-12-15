import { AIMessage, BaseMessage, HumanMessage, ToolMessage } from "@langchain/core/messages";
import type { ThreadMessageLike } from "@assistant-ui/react";

function textOf(message: BaseMessage): string {
  if (typeof message.text === "string") return message.text;
  const content = message.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((block) => {
      if (typeof block === "string") return block;
      if (block && typeof block === "object" && "text" in block) {
        return String((block as { text: unknown }).text ?? "");
      }
      return "";
    })
    .join("");
}

type Part =
  | { type: "text"; text: string }
  | {
      type: "tool-call";
      toolCallId: string;
      toolName: string;
      args: Record<string, unknown>;
      result?: string;
    };

export function toThreadMessages(messages: BaseMessage[]): ThreadMessageLike[] {
  const result: ThreadMessageLike[] = [];
  for (const message of messages) {
    if (HumanMessage.isInstance(message) || message.type === "human") {
      result.push({
        id: message.id,
        role: "user",
        content: [{ type: "text", text: textOf(message) }],
      });
    } else if (AIMessage.isInstance(message) || message.type === "ai") {
      const aiMessage = message as AIMessage;
      const parts: Part[] = [];
      for (const call of aiMessage.tool_calls ?? []) {
        parts.push({
          type: "tool-call",
          toolCallId: call.id ?? "",
          toolName: call.name,
          args: call.args ?? {},
        });
      }
      const text = textOf(message);
      if (text) parts.push({ type: "text", text });
      result.push({
        id: message.id,
        role: "assistant",
        content: parts as unknown as ThreadMessageLike["content"],
      });
    } else if (ToolMessage.isInstance(message) || message.type === "tool") {
      const last = result[result.length - 1];
      const toolMessage = message as ToolMessage;
      if (last && last.role === "assistant" && Array.isArray(last.content)) {
        for (const part of last.content as Part[]) {
          if (part.type === "tool-call" && part.toolCallId === toolMessage.tool_call_id) {
            part.result = textOf(toolMessage);
          }
        }
      }
    }
  }
  return result;
}
