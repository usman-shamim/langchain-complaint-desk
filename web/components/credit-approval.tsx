"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

type ActionRequest = {
  name?: string;
  args?: Record<string, unknown>;
  description?: string;
};

export function CreditApproval({
  value,
  onAnswer,
}: {
  value: unknown;
  onAnswer: (decision: "approve" | "reject") => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const payload = (value ?? {}) as {
    actionRequests?: ActionRequest[];
    action_requests?: ActionRequest[];
  };
  const requests = payload.actionRequests ?? payload.action_requests ?? [];
  if (requests.length === 0) return null;

  const submit = async (decision: "approve" | "reject") => {
    setBusy(true);
    try {
      await onAnswer(decision);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-4 w-full max-w-2xl rounded-xl border border-amber-400/60 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
      <p className="font-medium">Staff approval required</p>
      <ul className="mt-2 space-y-1">
        {requests.map((request, index) => {
          const args = request.args ?? {};
          return (
            <li key={index}>
              {request.name}
              {args.ticket_id !== undefined ? (
                <>
                  {" "}
                  on ticket <strong>{String(args.ticket_id)}</strong>
                </>
              ) : null}
              {args.amount !== undefined ? (
                <>
                  {" "}
                  for <strong>PKR {String(args.amount)}</strong>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => submit("approve")}>
          Approve
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => submit("reject")}>
          Reject
        </Button>
      </div>
    </div>
  );
}
