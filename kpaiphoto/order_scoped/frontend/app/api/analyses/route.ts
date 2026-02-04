import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const backendBaseUrl = process.env.API_BASE_URL ?? "https://kp-bio-demo.kreesalis.com";

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data with an image field." }, { status: 400 });
  }

  const upstream = await fetch(`${backendBaseUrl}/v1/analyses`, {
    method: "POST",
    body: formData,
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
