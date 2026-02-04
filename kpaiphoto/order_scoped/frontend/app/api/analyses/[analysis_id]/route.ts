import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: { analysis_id: string } }) {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";
  const analysisId = params.analysis_id;

  const upstream = await fetch(`${backendBaseUrl}/v1/analyses/${analysisId}`, {
    method: "GET",
    headers: {
      "x-tenant-id": "dev",
      "x-workflow-id": "default"
    }
  });

  const body = await upstream.arrayBuffer();
  const contentType = upstream.headers.get("content-type") ?? "application/json";

  return new NextResponse(body, {
    status: upstream.status,
    headers: { "content-type": contentType }
  });
}
