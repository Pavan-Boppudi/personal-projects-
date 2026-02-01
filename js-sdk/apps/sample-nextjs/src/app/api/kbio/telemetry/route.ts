import { publish } from "../_bus";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const at = new Date().toISOString();
  const auth = req.headers.get("authorization") ?? "";
  const payload = await req.json().catch(() => null);

  publish({ type: "payload", at, payload, auth_present: auth.length > 0 });

  const risk_score = Math.floor(Math.random() * 101);
  const assessment = {
    assessment_id: crypto.randomUUID(),
    risk_score,
    received_at: at
  };

  publish({ type: "assessment", at, assessment });

  return Response.json(assessment, { status: 200 });
}

