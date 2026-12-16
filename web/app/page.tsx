"use client";

import { useState } from "react";

import { Assistant } from "./assistant";

export default function Home() {
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);

  if (submitted) return <Assistant phone={submitted} />;

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto grid min-h-dvh max-w-5xl content-center gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        <section className="flex flex-col gap-6">
          <div>
            <p className="text-small font-medium text-brand">Sukoon Fiber</p>
            <h1 className="mt-2 text-display font-semibold tracking-tight">
              Complaint Desk
            </h1>
            <p className="mt-3 max-w-[42ch] text-body text-muted-foreground">
              Report a fault, check an existing ticket, or ask for a bill credit.
              One fault, one ticket, and no credit without staff approval.
            </p>
          </div>

          <dl className="grid max-w-sm gap-4 border-t border-border pt-5 text-small sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Service areas</dt>
              <dd className="mt-1 font-medium">Karachi · Lahore · Islamabad</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Visit hours</dt>
              <dd className="mt-1 font-medium">9:00 to 21:00 PKT</dd>
            </div>
          </dl>
        </section>

        <section className="flex flex-col justify-center border-border lg:border-l lg:pl-12">
          <form
            className="flex w-full max-w-sm flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (phone.trim()) setSubmitted(phone.trim());
            }}
          >
            <div>
              <h2 className="text-title font-medium">Start a conversation</h2>
              <p className="mt-1 text-small text-muted-foreground">
                We match your complaint to the phone number on your account.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="phone" className="text-small font-medium">
                Registered phone number
              </label>
              <input
                id="phone"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="0300-0000102"
                aria-describedby="phone-hint"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-body"
              />
              <p id="phone-hint" className="text-small text-muted-foreground">
                Include the dashes as shown on your bill.
              </p>
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-primary px-3 py-2 text-body font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Start chat
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
