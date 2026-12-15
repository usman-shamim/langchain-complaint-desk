import { Suspense } from "react";

import { signInStaff } from "./actions";

export default function StaffLoginPage() {
  return (
    <Suspense fallback={<main className="p-6 text-sm">Loading…</main>}>
      <StaffLoginForm />
    </Suspense>
  );
}

async function StaffLoginForm() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form action={signInStaff} className="w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-xl font-medium">Staff sign in</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Sukoon Fiber complaint desk — credit approvals.
          </p>
        </div>
        <input
          name="email"
          type="email"
          required
          placeholder="staff@example.com"
          className="border-input w-full rounded-md border px-3 py-2 text-sm outline-none"
        />
        <input
          name="password"
          type="password"
          required
          placeholder="Password"
          className="border-input w-full rounded-md border px-3 py-2 text-sm outline-none"
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground w-full rounded-md px-3 py-2 text-sm font-medium"
        >
          Sign in
        </button>
      </form>
    </main>
  );
}
