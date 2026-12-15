import { Suspense } from "react";
import { redirect } from "next/navigation";

import { getDeskUser, isStaff } from "@/lib/auth/server";
import { graphClient } from "@/lib/graph-client";

import { decideApproval, signOutStaff } from "./actions";

type ActionRequest = { name?: string; args?: Record<string, unknown> };
type PendingItem = {
  threadId: string;
  interruptId: string;
  requests: ActionRequest[];
};

function pendingFromThread(thread: {
  thread_id: string;
  interrupts?: Array<{ id?: string; value?: unknown }> | Record<string, Array<{ id?: string; value?: unknown }>>;
  values?: Record<string, unknown>;
}): PendingItem[] {
  const raw = thread.interrupts;
  const interrupts = Array.isArray(raw) ? raw : Object.values(raw ?? {}).flat();
  const items: PendingItem[] = [];
  for (const interrupt of interrupts) {
    const value = (interrupt.value ?? {}) as {
      actionRequests?: ActionRequest[];
      action_requests?: ActionRequest[];
    };
    const requests = value.actionRequests ?? value.action_requests ?? [];
    if (requests.length > 0) {
      items.push({
        threadId: thread.thread_id,
        interruptId: interrupt.id ?? "",
        requests,
      });
    }
  }
  return items;
}

export default function StaffPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm">Loading…</main>}>
      <StaffContent />
    </Suspense>
  );
}

async function StaffContent() {
  const user = await getDeskUser();
  if (!user) redirect("/staff/login");
  if (!isStaff(user)) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
        <h1 className="text-xl font-medium">Not authorized</h1>
        <p className="text-muted-foreground text-sm">
          This account does not have the staff (admin) role.
        </p>
        <form action={signOutStaff}>
          <button type="submit" className="text-sm underline">
            Sign out
          </button>
        </form>
      </main>
    );
  }

  let pending: PendingItem[] = [];
  let loadError = "";
  try {
    const client = graphClient();
    const threads = await client.threads.search({
      status: "interrupted",
      limit: 25,
      select: ["thread_id", "values", "interrupts", "updated_at"],
    });
    pending = threads.flatMap((thread) =>
      pendingFromThread(thread as unknown as Parameters<typeof pendingFromThread>[0]),
    );
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load approvals";
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-medium">Credit approvals</h1>
          <p className="text-muted-foreground text-sm">Signed in as {user.email ?? user.name}</p>
        </div>
        <form action={signOutStaff}>
          <button type="submit" className="text-sm underline">
            Sign out
          </button>
        </form>
      </header>

      {loadError ? <p className="text-destructive text-sm">{loadError}</p> : null}

      {pending.length === 0 && !loadError ? (
        <p className="text-muted-foreground text-sm">No pending approvals.</p>
      ) : null}

      {pending.map((item) => (
        <section key={`${item.threadId}-${item.interruptId}`} className="space-y-2 rounded-xl border p-4">
          <p className="text-sm">
            Thread <code>{item.threadId}</code>
          </p>
          {item.requests.map((request, index) => {
            const args = request.args ?? {};
            return (
              <p key={index} className="text-sm">
                {request.name}
                {args.ticket_id !== undefined ? (
                  <>
                    {" "}on ticket <strong>{String(args.ticket_id)}</strong>
                  </>
                ) : null}
                {args.amount !== undefined ? (
                  <>
                    {" "}for <strong>PKR {String(args.amount)}</strong>
                  </>
                ) : null}
              </p>
            );
          })}
          <form action={decideApproval} className="flex gap-2 pt-1">
            <input type="hidden" name="threadId" value={item.threadId} />
            <button
              type="submit"
              name="decision"
              value="approve"
              className="bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-sm font-medium"
            >
              Approve
            </button>
            <button
              type="submit"
              name="decision"
              value="reject"
              className="border-input rounded-md border px-3 py-1.5 text-sm font-medium"
            >
              Reject
            </button>
          </form>
        </section>
      ))}
    </main>
  );
}
