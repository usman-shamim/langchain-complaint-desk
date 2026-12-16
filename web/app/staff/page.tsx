import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getDeskUser, isStaff } from "@/lib/auth/server";
import { getRecentComplaints, type ComplaintRow } from "@/lib/db";
import { graphClient } from "@/lib/graph-client";

import { decideApproval, signOutStaff } from "./actions";

const CATEGORY_LABELS: Record<string, string> = {
  no_internet: "No internet",
  slow_speed: "Slow speed",
  billing: "Billing",
  other: "Other",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  escalated: "Escalated",
  resolved: "Resolved",
};

const complaintDate = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

function formatLabel(value: string, labels: Record<string, string>): string {
  return labels[value] ?? value.replace(/_/g, " ");
}

type ActionRequest = { name?: string; args?: Record<string, unknown> };
type PendingItem = {
  threadId: string;
  interruptId: string;
  customerName: string | null;
  customerArea: string | null;
  customerId: number | null;
  requests: ActionRequest[];
};

function pendingFromThread(thread: {
  thread_id: string;
  interrupts?: Array<{ id?: string; value?: unknown }> | Record<string, Array<{ id?: string; value?: unknown }>>;
  values?: Record<string, unknown>;
}): PendingItem[] {
  const raw = thread.interrupts;
  const interrupts = Array.isArray(raw) ? raw : Object.values(raw ?? {}).flat();
  const values = (thread.values ?? {}) as Record<string, unknown>;
  const customerName = typeof values.name === "string" ? values.name : null;
  const customerArea = typeof values.area === "string" ? values.area : null;
  const customerId = typeof values.customer_id === "number" ? values.customer_id : null;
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
        customerName,
        customerArea,
        customerId,
        requests,
      });
    }
  }
  return items;
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <main className="p-6 text-small text-muted-foreground">Loading approvals</main>
      }
    >
      <StaffContent />
    </Suspense>
  );
}

async function StaffContent() {
  const user = await getDeskUser();
  if (!user) redirect("/staff/login");
  if (!isStaff(user)) {
    return (
      <main className="min-h-dvh bg-background">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-12">
          <p className="text-small font-medium text-brand">Sukoon Fiber</p>
          <h1 className="text-display font-semibold tracking-tight">Not authorized</h1>
          <p className="max-w-[46ch] text-body text-muted-foreground">
            This account does not have the staff (admin) role. Ask a workspace admin to
            grant it, then sign in again.
          </p>
          <div className="flex items-center gap-4 pt-2 text-small">
            <form action={signOutStaff}>
              <button
                type="submit"
                className="rounded-md border border-input bg-background px-3 py-1.5 font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Sign out
              </button>
            </form>
            <Link href="/" className="underline underline-offset-4 hover:text-foreground">
              Open the complaint desk
            </Link>
          </div>
        </div>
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

  let complaints: ComplaintRow[] = [];
  let complaintsError = "";
  try {
    complaints = await getRecentComplaints();
  } catch {
    complaintsError = "Recent complaints could not be loaded.";
  }

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-12">
        <header className="border-b border-border pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-small font-medium text-brand">Sukoon Fiber</p>
              <h1 className="mt-1 text-display font-semibold tracking-tight">
                Credit approvals
              </h1>
              <p className="mt-2 max-w-[52ch] text-body text-muted-foreground">
                Requests that paused for staff review. Approving writes the credit and
                records your email as the approver.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 text-small sm:items-end">
              <span className="text-muted-foreground">
                Signed in as{" "}
                <span className="text-foreground">{user.email ?? user.name}</span>
              </span>
              <form action={signOutStaff}>
                <button
                  type="submit"
                  className="rounded-md border border-input bg-background px-3 py-1.5 font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </header>

        <section aria-labelledby="queue-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="queue-heading" className="text-title font-medium">
              Pending queue
            </h2>
            <p className="text-small text-muted-foreground">
              {pending.length} awaiting approval
            </p>
          </div>

          {loadError ? (
            <p role="alert" className="text-small text-destructive">
              {loadError}
            </p>
          ) : null}

          {pending.length === 0 && !loadError ? (
            <p className="max-w-[52ch] text-body text-muted-foreground">
              No credit requests are waiting. Requests appear here as soon as the desk
              pauses one for approval.
            </p>
          ) : null}

          {pending.length > 0 ? (
            <ul className="divide-y divide-border border-y border-border">
              {pending.map((item) => (
                <li
                  key={`${item.threadId}-${item.interruptId}`}
                  className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                >
                  <div className="flex flex-col gap-2">
                    <div>
                      <p className="text-small text-muted-foreground">Customer</p>
                      <p className="text-body font-medium">
                        {item.customerName ?? `Customer ${item.customerId ?? "unknown"}`}
                        {item.customerArea ? (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            · {item.customerArea}
                          </span>
                        ) : null}
                      </p>
                    </div>

                    {item.requests.map((request, index) => {
                      const args = request.args ?? {};
                      return (
                        <div
                          key={index}
                          className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-body"
                        >
                          <span className="font-medium">Credit request</span>
                          {args.ticket_id !== undefined ? (
                            <span>
                              on ticket{" "}
                              <span className="font-mono text-small">
                                #{String(args.ticket_id)}
                              </span>
                            </span>
                          ) : null}
                          {args.amount !== undefined ? (
                            <span>
                              for{" "}
                              <strong>
                                PKR {Number(args.amount).toLocaleString("en-PK")}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      );
                    })}

                    <details className="text-small text-muted-foreground">
                      <summary className="cursor-pointer underline-offset-4 hover:text-foreground">
                        Request details
                      </summary>
                      <dl className="mt-2 grid gap-1 font-mono text-small">
                        <div>
                          <dt className="inline">thread </dt>
                          <dd className="inline">{item.threadId}</dd>
                        </div>
                        {item.requests.map((request, index) => (
                          <div key={index}>
                            <dt className="inline">tool </dt>
                            <dd className="inline">{request.name ?? "credit request"}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </div>

                  <form action={decideApproval} className="flex flex-wrap gap-2">
                    <input type="hidden" name="threadId" value={item.threadId} />
                    <button
                      type="submit"
                      name="decision"
                      value="approve"
                      className="rounded-md bg-primary px-3 py-1.5 text-small font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      Approve credit
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="reject"
                      className="rounded-md border border-input bg-background px-3 py-1.5 text-small font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      Reject request
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section aria-labelledby="complaints-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="complaints-heading" className="text-title font-medium">
              Recent complaints
            </h2>
            <p className="text-small text-muted-foreground">
              {complaints.length} latest tickets
            </p>
          </div>

          {complaintsError ? (
            <p role="alert" className="text-small text-destructive">
              {complaintsError}
            </p>
          ) : null}

          {complaints.length === 0 && !complaintsError ? (
            <p className="max-w-[52ch] text-body text-muted-foreground">
              No complaints have been filed yet. Tickets opened in chat appear here.
            </p>
          ) : null}

          {complaints.length > 0 ? (
            <div className="overflow-x-auto border-y border-border">
              <table className="w-full min-w-[720px] border-collapse text-left text-small">
                <caption className="sr-only">Recent complaints</caption>
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Ticket
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Customer
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Category
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Status
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Summary
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Opened
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {complaints.map((row) => (
                    <tr key={row.id} className="border-b border-border align-top last:border-b-0">
                      <td className="py-3 pr-4 font-mono">#{row.id}</td>
                      <td className="py-3 pr-4">
                        <span className="font-medium">{row.customer_name}</span>
                        <span className="block text-muted-foreground">
                          {row.customer_area}
                        </span>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {formatLabel(row.category, CATEGORY_LABELS)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        {formatLabel(row.status, STATUS_LABELS)}
                      </td>
                      <td className="max-w-[28ch] py-3 pr-4">{row.summary}</td>
                      <td className="py-3 whitespace-nowrap text-muted-foreground">
                        {complaintDate.format(new Date(row.created_at))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <p className="text-small text-muted-foreground">
          <Link href="/" className="underline underline-offset-4 hover:text-foreground">
            Open the customer complaint desk
          </Link>
        </p>
      </div>
    </main>
  );
}
