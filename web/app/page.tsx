"use client";

import { useState } from "react";

import { Assistant } from "./assistant";

export default function Home() {
  const [phone, setPhone] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);

  if (submitted) return <Assistant phone={submitted} />;

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form
        className="w-full max-w-sm space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (phone.trim()) setSubmitted(phone.trim());
        }}
      >
        <div>
          <h1 className="text-xl font-medium">Sukoon Fiber Complaint Desk</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Enter your registered phone number to start.
          </p>
        </div>
        <input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="0300-0000102"
          className="border-input w-full rounded-md border px-3 py-2 text-sm outline-none"
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground w-full rounded-md px-3 py-2 text-sm font-medium"
        >
          Start chat
        </button>
      </form>
    </main>
  );
}
