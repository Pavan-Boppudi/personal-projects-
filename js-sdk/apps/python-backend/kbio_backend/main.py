import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from .bus import bus
from .db import db, init_db


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


app = FastAPI(title="kbio backend (sqlite)")


allowed_origins = [o.strip() for o in os.environ.get("KBIO_ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    with db() as conn:
        init_db(conn)


@app.get("/healthz")
def healthz() -> Dict[str, Any]:
    return {"ok": True, "time": iso_now()}


def _extract_required(payload: Dict[str, Any]) -> Dict[str, Any]:
    try:
        payload_id = payload["payload_id"]
        app_id = payload["app_id"]
        created_at = payload["created_at"]
        mode = payload["mode"]
        identity = payload["identity"]
        session_id = identity["session_id"]
        device_id = identity["device_id"]
        session_pulse = int(identity["session_pulse"])
        action = payload.get("action")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"invalid payload: {e}")

    if not isinstance(payload_id, str) or not payload_id:
        raise HTTPException(status_code=400, detail="invalid payload_id")
    if not isinstance(session_id, str) or not session_id:
        raise HTTPException(status_code=400, detail="invalid session_id")
    if not isinstance(device_id, str) or not device_id:
        raise HTTPException(status_code=400, detail="invalid device_id")
    if not isinstance(app_id, str) or not app_id:
        raise HTTPException(status_code=400, detail="invalid app_id")
    if not isinstance(created_at, str) or not created_at:
        raise HTTPException(status_code=400, detail="invalid created_at")
    if mode not in ("continuous", "single_event"):
        raise HTTPException(status_code=400, detail="invalid mode")
    if session_pulse < 0:
        raise HTTPException(status_code=400, detail="invalid session_pulse")

    return {
        "payload_id": payload_id,
        "app_id": app_id,
        "created_at": created_at,
        "mode": mode,
        "session_id": session_id,
        "device_id": device_id,
        "session_pulse": session_pulse,
        "action": action if isinstance(action, str) else None,
    }


def _clamp_int(n: int, lo: int, hi: int) -> int:
    return max(lo, min(hi, int(n)))


def _risk_bucket(score: int) -> Tuple[str, str]:
    if score >= 80:
        return ("high", "challenge_recommended")
    if score >= 40:
        return ("medium", "monitor")
    return ("low", "allow")


def _safe_int(x: Any, default: int = 0) -> int:
    try:
        return int(x)
    except Exception:
        return default


def _score_from_payload(payload: Dict[str, Any]) -> Tuple[int, list]:
    """
    Dev-only heuristic scoring based on real received telemetry structure.
    Produces deterministic results for the same payload content.
    """
    integrity = payload.get("integrity") or {}
    event_counts = integrity.get("event_counts") or {}
    dropped_counts = integrity.get("dropped_counts") or {}

    keyboard_n = _safe_int(event_counts.get("keyboard"), 0)
    mouse_n = _safe_int(event_counts.get("mouse"), 0)
    app_n = _safe_int(event_counts.get("app"), 0)
    dropped_total = sum(_safe_int(v, 0) for v in (dropped_counts or {}).values())

    telemetry = payload.get("telemetry") or {}
    device = telemetry.get("device") or {}
    missing_signals = device.get("missing_signals") or []
    missing_n = len(missing_signals) if isinstance(missing_signals, list) else 0

    score = 50
    factors = []

    # Behavioral signal availability.
    if keyboard_n + mouse_n >= 50:
        score -= 10
        factors.append({"signal": "behavioral_volume", "weight": 0.25, "summary": "Sufficient behavioral sample volume"})
    elif keyboard_n + mouse_n < 5:
        score += 15
        factors.append({"signal": "behavioral_low_volume", "weight": 0.35, "summary": "Low behavioral sample volume"})

    # Missing signals (privacy blocks / API unavailability) reduce confidence.
    if missing_n >= 3:
        score += 10
        factors.append({"signal": "device_missing_signals", "weight": 0.2, "summary": "Multiple device probes unavailable or blocked"})

    # Drops indicate backpressure or resource constraints (reduced confidence).
    if dropped_total > 0:
        score += 5
        factors.append({"signal": "dropped_signals", "weight": 0.1, "summary": "Some signals dropped due to local limits"})

    # App events can add confidence if present (integrator allowlisted).
    if app_n > 0:
        score -= 3
        factors.append({"signal": "app_signals", "weight": 0.05, "summary": "Allowlisted app events present"})

    return (_clamp_int(score, 0, 100), factors[:10])


def _assessment_id_for(*parts: str) -> str:
    base = "|".join(parts)
    return "asmt_" + uuid.uuid5(uuid.NAMESPACE_URL, base).hex


def _build_assessment(payload: Dict[str, Any], extracted: Dict[str, Any], action: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    score, factors = _score_from_payload(payload)
    # Critical action requests are treated as higher sensitivity.
    if action and isinstance(action.get("name"), str) and action.get("name"):
        score = _clamp_int(score + 5, 0, 100)
        factors = [{"signal": "critical_action", "weight": 0.15, "summary": f"Scoring requested for action '{action['name']}'"}] + factors

    risk_level, decision = _risk_bucket(score)
    now = iso_now()
    # Short TTL for demo.
    expires_at = datetime.now(timezone.utc).timestamp() + 2.0
    expires_iso = datetime.fromtimestamp(expires_at, tz=timezone.utc).isoformat().replace("+00:00", "Z")

    assessment_id = _assessment_id_for(
        extracted["session_id"],
        str(extracted.get("session_pulse", 0)),
        extracted.get("payload_id", ""),
        json.dumps(action or {}, sort_keys=True, separators=(",", ":")),
    )

    return {
        "score": score,
        "decision": decision,
        "risk_level": risk_level,
        "assessment_id": assessment_id,
        "session_id": extracted["session_id"],
        "device_id": extracted["device_id"],
        "calculated_at": now,
        "expires_at": expires_iso,
        "top_factors": factors[:10],
        "action": action,
    }


@app.post("/telemetry")
async def telemetry(req: Request) -> JSONResponse:
    body = await req.json()
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="payload must be a JSON object")

    extracted = _extract_required(body)
    received_at = iso_now()

    payload_json = json.dumps(body, separators=(",", ":"), ensure_ascii=False)

    with db() as conn:
        # Upsert session
        conn.execute(
            """
            INSERT INTO sessions(session_id, app_id, device_id, first_seen_at, last_seen_at, last_pulse)
            VALUES(?, ?, ?, ?, ?, ?)
            ON CONFLICT(session_id) DO UPDATE SET
              last_seen_at=excluded.last_seen_at,
              last_pulse=CASE
                WHEN excluded.last_pulse > sessions.last_pulse THEN excluded.last_pulse
                ELSE sessions.last_pulse
              END;
            """,
            (
                extracted["session_id"],
                extracted["app_id"],
                extracted["device_id"],
                received_at,
                received_at,
                extracted["session_pulse"],
            ),
        )

        # Insert pulse (idempotent by payload_id)
        conn.execute(
            """
            INSERT OR IGNORE INTO pulses(payload_id, session_id, session_pulse, mode, action, created_at, received_at, payload_json)
            VALUES(?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                extracted["payload_id"],
                extracted["session_id"],
                extracted["session_pulse"],
                extracted["mode"],
                extracted["action"],
                extracted["created_at"],
                received_at,
                payload_json,
            ),
        )

    event = {"type": "payload", "at": received_at, "payload": body}
    bus.publish(event)

    assessment = _build_assessment(body, extracted)
    bus.publish({"type": "assessment", "at": received_at, "assessment": assessment})

    return JSONResponse(content=assessment, status_code=200)


@app.post("/v1/assessments")
async def assessments(req: Request) -> JSONResponse:
    body = await req.json()
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="body must be a JSON object")
    identity = body.get("identity")
    action = body.get("action")
    if not isinstance(identity, dict):
        raise HTTPException(status_code=400, detail="identity must be an object")
    session_id = identity.get("session_id")
    device_id = identity.get("device_id")
    if not isinstance(session_id, str) or not session_id:
        raise HTTPException(status_code=400, detail="invalid session_id")
    if not isinstance(device_id, str) or not device_id:
        raise HTTPException(status_code=400, detail="invalid device_id")

    # Use the most recent stored pulse for the session (real collected telemetry).
    with db() as conn:
        row = conn.execute(
            """
            SELECT payload_id, session_pulse, payload_json
            FROM pulses
            WHERE session_id = ?
            ORDER BY id DESC
            LIMIT 1;
            """,
            (session_id,),
        ).fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="no telemetry found for session")

    try:
        payload = json.loads(row["payload_json"])
    except Exception:
        raise HTTPException(status_code=500, detail="stored payload_json is invalid")

    extracted = _extract_required(payload)
    extracted["session_pulse"] = int(row["session_pulse"])
    extracted["payload_id"] = str(row["payload_id"])

    assessment = _build_assessment(payload, extracted, action if isinstance(action, dict) else None)
    bus.publish({"type": "assessment", "at": iso_now(), "assessment": assessment})
    return JSONResponse(content=assessment, status_code=200)


@app.get("/sessions")
def list_sessions(limit: int = 50) -> Dict[str, Any]:
    limit = max(1, min(500, int(limit)))
    with db() as conn:
        rows = conn.execute(
            """
            SELECT session_id, app_id, device_id, first_seen_at, last_seen_at, last_pulse
            FROM sessions
            ORDER BY last_seen_at DESC
            LIMIT ?;
            """,
            (limit,),
        ).fetchall()
    return {"sessions": [dict(r) for r in rows]}


@app.get("/sessions/{session_id}")
def get_session(session_id: str, limit: int = 100) -> Dict[str, Any]:
    limit = max(1, min(1000, int(limit)))
    with db() as conn:
        sess = conn.execute(
            """
            SELECT session_id, app_id, device_id, first_seen_at, last_seen_at, last_pulse
            FROM sessions
            WHERE session_id = ?;
            """,
            (session_id,),
        ).fetchone()
        if not sess:
            raise HTTPException(status_code=404, detail="session not found")
        pulses = conn.execute(
            """
            SELECT payload_id, session_pulse, mode, action, created_at, received_at
            FROM pulses
            WHERE session_id = ?
            ORDER BY id DESC
            LIMIT ?;
            """,
            (session_id, limit),
        ).fetchall()
    return {"session": dict(sess), "pulses": [dict(r) for r in pulses]}


@app.get("/stream")
async def stream(request: Request) -> StreamingResponse:
    q = bus.subscribe()

    async def gen():
        # initial hello
        yield f"data: {json.dumps({'type': 'hello', 'at': iso_now()})}\n\n"
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await q.get()
                except Exception:
                    continue
                yield f"data: {json.dumps(event, separators=(',', ':'), ensure_ascii=False)}\n\n"
        finally:
            bus.unsubscribe(q)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
        },
    )
