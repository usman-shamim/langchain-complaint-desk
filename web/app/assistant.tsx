"use client";

import { useCallback, useMemo } from "react";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  type AppendMessage,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { useStream } from "@langchain/react";
import { HumanMessage, type BaseMessage } from "@langchain/core/messages";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { toThreadMessages } from "@/lib/to-thread-messages";

type DeskState = {
  messages: BaseMessage[];
  phone?: string;
};

function resolveApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? "/api";
  if (/^https?:\/\//.test(configured)) return configured;
  if (typeof window === "undefined") return configured;
  return new URL(configured, window.location.origin).toString();
}

export function Assistant({ phone }: { phone: string }) {
  const apiUrl = resolveApiUrl();
  const stream = useStream<DeskState>({ apiUrl, assistantId: "desk" });

  const messages = useMemo(() => toThreadMessages(stream.messages), [stream.messages]);

  const onNew = useCallback(
    async (message: AppendMessage) => {
      const text = message.content
        .filter((part): part is { type: "text"; text: string } => part.type === "text")
        .map((part) => part.text)
        .join("");
      await stream.submit({
        messages: [new HumanMessage(text)],
        phone,
      });
    },
    [stream, phone],
  );

  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages,
    onNew,
    onCancel: () => stream.stop(),
    convertMessage: (message) => message,
    isRunning: stream.isLoading,
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div className="flex h-dvh flex-col">
        {stream.error ? (
          <p className="text-destructive mx-auto mt-4 w-full max-w-2xl rounded-md border p-3 text-sm">
            Something went wrong while talking to the desk. Try sending again.
          </p>
        ) : null}
        {stream.interrupt ? (
          <p className="mx-auto mt-4 w-full max-w-2xl rounded-md border border-amber-400/60 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
            This request needs staff approval. Waiting for a staff member to review it.
          </p>
        ) : null}
        <div className="min-h-0 flex-1">
          <Thread />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
