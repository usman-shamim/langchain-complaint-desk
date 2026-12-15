"use server";

import { redirect } from "next/navigation";

import { auth, getDeskUser, isStaff } from "@/lib/auth/server";
import { graphClient } from "@/lib/graph-client";

export async function signOutStaff() {
  await auth.signOut();
  redirect("/staff/login");
}

export async function decideApproval(formData: FormData) {
  const user = await getDeskUser();
  if (!user || !isStaff(user)) {
    redirect("/staff/login");
  }
  const threadId = String(formData.get("threadId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!threadId || (decision !== "approve" && decision !== "reject")) {
    throw new Error("Invalid approval decision");
  }
  const client = graphClient();
  await client.runs.wait(threadId, "desk", {
    command: { resume: { decisions: [{ type: decision }] } },
    config: {
      configurable: {
        approved_by: user.email ?? user.name ?? "staff",
      },
    },
  });
  redirect("/staff");
}
