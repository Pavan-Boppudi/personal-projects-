import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";
  const upstream = await fetch(`${backendBaseUrl}/v1/datasets`, { method: "GET" });
  const contentType = upstream.headers.get("content-type") ?? "application/json";
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": contentType }
  });
}
