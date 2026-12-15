import { createNeonAuth } from "@neon/auth/next/server";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});

export type DeskUser = {
  id?: string;
  email?: string;
  name?: string;
  role?: unknown;
};

export async function getDeskUser(): Promise<DeskUser | null> {
  const { data } = await auth.getSession();
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const user = (record.user ?? record) as DeskUser;
  return user && (user.email || user.id) ? user : null;
}

export function isStaff(user: unknown): boolean {
  if (!user || typeof user !== "object") return false;
  const role = (user as { role?: unknown }).role;
  if (Array.isArray(role)) return role.includes("admin");
  return role === "admin";
}
