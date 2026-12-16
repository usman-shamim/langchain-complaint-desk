"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import { Assistant } from "./assistant";

export default function Home() {
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState(false);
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
              const normalizedPhone = phone.trim();
              if (!normalizedPhone) {
                setPhoneError(true);
                return;
              }
              setPhoneError(false);
              setSubmitted(normalizedPhone);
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
                required
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onInvalid={() => setPhoneError(true)}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (event.target.value.trim()) setPhoneError(false);
                }}
                placeholder="0300-0000102"
                aria-invalid={phoneError}
                aria-describedby={
                  phoneError ? "phone-error phone-hint" : "phone-hint"
                }
                className="form-input"
              />
              {phoneError ? (
                <p id="phone-error" role="alert" className="text-small text-destructive">
                  Enter your registered phone number to continue.
                </p>
              ) : null}
              <p id="phone-hint" className="text-small text-muted-foreground">
                Include the dashes as shown on your bill.
              </p>
            </div>

            <Button type="submit" size="lg" className="w-full text-body">
              Start chat
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
