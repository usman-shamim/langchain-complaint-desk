import type { NextRequest } from "next/server";

import { getDeskUser, isStaff } from "@/lib/auth/server";

const UPSTREAM = process.env.LANGGRAPH_API_URL ?? "http://127.0.0.1:2024";
const API_KEY = process.env.LANGSMITH_API_KEY;

const HOP_HEADERS = new Set(["host", "connection", "content-length", "content-encoding", "transfer-encoding"]);

async function isBlockedCustomerCommand(
  request: NextRequest,
  path: string[],
  body: string | undefined,
): Promise<boolean> {
  if (request.method === "GET" || request.method === "HEAD" || body === undefined) return false;
  const joined = path.join("/");
  if (!joined.startsWith("threads/")) return false;

  let hasCommand = joined.endsWith("/commands") || joined.includes("/runs/");
  if (hasCommand) {
    try {
      const parsed = JSON.parse(body) as { command?: unknown };
      hasCommand = parsed != null && parsed.command != null;
    } catch {
      hasCommand = joined.endsWith("/commands");
    }
  }
  if (!hasCommand) return false;

  const user = await getDeskUser();
  return !isStaff(user);
}

async function proxy(request: NextRequest, path: string[]) {
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  if (await isBlockedCustomerCommand(request, path, body)) {
    return Response.json({ error: "Staff approval required" }, { status: 403 });
  }

  const url = new URL(`/${path.join("/")}`, UPSTREAM);
  url.search = request.nextUrl.search;

  const headers = new Headers(request.headers);
  for (const name of HOP_HEADERS) headers.delete(name);
  if (API_KEY) headers.set("x-api-key", API_KEY);

  const response = await fetch(url, {
    method: request.method,
    headers,
    body,
  });

  const responseHeaders = new Headers(response.headers);
  for (const name of HOP_HEADERS) responseHeaders.delete(name);

  return new Response(response.body, {
    status: response.status,
    headers: responseHeaders,
  });
}

type Context = { params: Promise<{ _path: string[] }> };

export async function GET(request: NextRequest, context: Context) {
  const { _path } = await context.params;
  return proxy(request, _path);
}

export async function POST(request: NextRequest, context: Context) {
  const { _path } = await context.params;
  return proxy(request, _path);
}

export async function PUT(request: NextRequest, context: Context) {
  const { _path } = await context.params;
  return proxy(request, _path);
}

export async function PATCH(request: NextRequest, context: Context) {
  const { _path } = await context.params;
  return proxy(request, _path);
}

export async function DELETE(request: NextRequest, context: Context) {
  const { _path } = await context.params;
  return proxy(request, _path);
}
