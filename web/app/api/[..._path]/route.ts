import type { NextRequest } from "next/server";

const UPSTREAM = process.env.LANGGRAPH_API_URL ?? "http://127.0.0.1:2024";
const API_KEY = process.env.LANGSMITH_API_KEY;

const HOP_HEADERS = new Set(["host", "connection", "content-length", "content-encoding", "transfer-encoding"]);

async function proxy(request: NextRequest, path: string[]) {
  const url = new URL(`/${path.join("/")}`, UPSTREAM);
  url.search = request.nextUrl.search;

  const headers = new Headers(request.headers);
  for (const name of HOP_HEADERS) headers.delete(name);
  if (API_KEY) headers.set("x-api-key", API_KEY);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const response = await fetch(url, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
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
