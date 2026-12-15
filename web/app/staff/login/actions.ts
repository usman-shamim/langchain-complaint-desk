"use server";

import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";

export async function signInStaff(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const { error } = await auth.signIn.email({ email, password });
  if (error) {
    redirect("/staff/login?error=1");
  }
  redirect("/staff");
}

export async function signOutStaff() {
  await auth.signOut();
  redirect("/staff/login");
}
