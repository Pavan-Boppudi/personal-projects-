import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: { dataset_id: string } }) {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";
  const url = new URL(req.url);
  const relPath = url.searchParams.get("rel_path");
  if (!relPath) {
    return NextResponse.json({ error: "Missing rel_path" }, { status: 400 });
  }
  const qs = new URLSearchParams({ rel_path: relPath });
  const upstream = await fetch(
    `${backendBaseUrl}/v1/datasets/${params.dataset_id}/image?${qs.toString()}`,
    { method: "GET" }
  );
  const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": contentType }
  });
}
