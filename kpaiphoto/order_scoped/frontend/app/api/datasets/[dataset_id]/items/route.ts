import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: { dataset_id: string } }) {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";
  const url = new URL(req.url);
  const limit = url.searchParams.get("limit");
  const offset = url.searchParams.get("offset");
  const qs = new URLSearchParams();
  if (limit) qs.set("limit", limit);
  if (offset) qs.set("offset", offset);

  const upstream = await fetch(
    `${backendBaseUrl}/v1/datasets/${params.dataset_id}/items?${qs.toString()}`,
    { method: "GET" }
  );
  const contentType = upstream.headers.get("content-type") ?? "application/json";
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": contentType }
  });
}
