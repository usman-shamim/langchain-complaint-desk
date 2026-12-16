import { Suspense } from "react";
import Link from "next/link";

import { signInStaff } from "./actions";

export default function StaffLoginPage() {
  return (
    <Suspense fallback={<main className="p-6 text-small text-muted-foreground">Loading staff sign-in</main>}>
      <StaffLoginForm />
    </Suspense>
  );
}

async function StaffLoginForm() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-10 px-6 py-12">
        <header className="flex flex-col gap-1 border-b border-border pb-5">
          <p className="text-small font-medium text-brand">Sukoon Fiber</p>
          <h1 className="text-display font-semibold tracking-tight">Staff console</h1>
          <p className="text-small text-muted-foreground">
            Sign in to review and approve customer bill credits.
          </p>
        </header>

        <form action={signInStaff} className="flex w-full max-w-sm flex-col gap-5">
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
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-body"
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
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-body"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-md bg-primary px-3 py-2 text-body font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Sign in
          </button>
        </form>

        <p className="text-small text-muted-foreground">
          Customer looking for your ticket?{" "}
          <Link href="/" className="underline underline-offset-4 hover:text-foreground">
            Open the complaint desk
          </Link>
        </p>
      </div>
    </main>
  );
}
