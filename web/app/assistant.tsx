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
import { CreditApproval } from "@/components/credit-approval";
import { toThreadMessages } from "@/lib/to-thread-messages";

type DeskState = {
  messages: BaseMessage[];
  phone?: string;
};

export function Assistant({ phone }: { phone: string }) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "/api";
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
          <CreditApproval
            value={stream.interrupt.value}
            onAnswer={(decision) => stream.respond({ decisions: [{ type: decision }] })}
          />
        ) : null}
        <div className="min-h-0 flex-1">
          <Thread />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
