import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: { analysis_id: string } }) {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";
  const analysisId = params.analysis_id;
  const url = new URL(request.url);
  const qs = url.searchParams.toString();
  const upstream = await fetch(`${backendBaseUrl}/v1/analyses/${analysisId}/wait?${qs}`, {
    method: "GET"
  });
  const contentType = upstream.headers.get("content-type") ?? "application/json";
  const body = await upstream.arrayBuffer();
  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": contentType }
  });
}
