import { Suspense } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { signInStaff } from "./actions";

export default function StaffLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="p-6 text-small text-muted-foreground">Loading staff sign-in</main>
      }
    >
      <StaffLoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StaffLoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;

  return <StaffLoginForm showError={error === "1"} />;
}

function StaffLoginForm({ showError }: { showError: boolean }) {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto grid min-h-dvh max-w-5xl content-center gap-10 px-6 py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
        <section className="flex flex-col gap-6">
          <p className="text-small font-medium text-brand">Sukoon Fiber</p>
          <div>
            <h1 className="text-display font-semibold tracking-tight">Staff console</h1>
            <p className="mt-3 max-w-[42ch] text-body text-muted-foreground">
              Review customer complaints and approve bill credits for the Sukoon Fiber
              complaint desk.
            </p>
          </div>
          <p className="max-w-[42ch] border-t border-border pt-5 text-small text-muted-foreground">
            Only authorized staff can make approval decisions.
          </p>
        </section>

        <section className="flex flex-col justify-center border-border lg:border-l lg:pl-12">
          <form action={signInStaff} className="flex w-full max-w-sm flex-col gap-5">
            <div>
              <h2 className="text-title font-medium">Sign in</h2>
              <p className="mt-1 text-small text-muted-foreground">
                Use your staff account to access approvals.
              </p>
            </div>
            {showError ? (
              <p role="alert" className="text-small text-destructive">
                Sign-in failed. Check your email and password, then try again.
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-small font-medium">
                Work email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="staff@example.com"
                className="form-input"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="text-small font-medium">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="form-input"
              />
            </div>

            <Button type="submit" size="lg" className="w-full text-body">
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-small text-muted-foreground">
            Customer looking for your ticket?{" "}
            <Link href="/" className="underline underline-offset-4 hover:text-foreground">
              Open the complaint desk
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
