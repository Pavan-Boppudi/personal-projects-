from fastapi.testclient import TestClient

from kbio_backend.db import db, init_db
from kbio_backend.main import app


def _payload(session_id: str, pulse: int, payload_id: str):
    return {
        "schema_version": "1",
        "payload_id": payload_id,
        "app_id": "app_demo",
        "sdk": {"name": "kbio", "version": "0.0.0", "instance_id": "00000000-0000-0000-0000-000000000000"},
        "created_at": "2026-01-31T00:00:00.000Z",
        "mode": "continuous",
        "identity": {"device_id": "dev_1", "session_id": session_id, "session_pulse": pulse},
        "context": {"page": {"url": "http://localhost/"}},
        "privacy": {"consent_state": "granted", "collection_tier": "standard"},
        "capabilities": {},
        "telemetry": {},
    }


def test_telemetry_ingests_and_upserts_session(tmp_path, monkeypatch):
    monkeypatch.setenv("KBIO_DB_PATH", str(tmp_path / "test.sqlite"))
    with db() as conn:
        init_db(conn)

    client = TestClient(app)
    r1 = client.post("/telemetry", json=_payload("sess_1", 1, "pid_1"))
    assert r1.status_code == 200
    r2 = client.post("/telemetry", json=_payload("sess_1", 2, "pid_2"))
    assert r2.status_code == 200

    sessions = client.get("/sessions").json()["sessions"]
    assert len(sessions) == 1
    assert sessions[0]["session_id"] == "sess_1"
    assert sessions[0]["last_pulse"] == 2


def test_payload_id_dedup(tmp_path, monkeypatch):
    monkeypatch.setenv("KBIO_DB_PATH", str(tmp_path / "test.sqlite"))
    with db() as conn:
        init_db(conn)

    client = TestClient(app)
    payload = _payload("sess_2", 5, "pid_same")
    assert client.post("/telemetry", json=payload).status_code == 200
    assert client.post("/telemetry", json=payload).status_code == 200

    sess = client.get("/sessions/sess_2").json()
    # pulses may include one row because payload_id is UNIQUE + INSERT OR IGNORE
    assert len(sess["pulses"]) == 1
    assert sess["pulses"][0]["payload_id"] == "pid_same"


def test_assessment_endpoint_uses_latest_pulse(tmp_path, monkeypatch):
    monkeypatch.setenv("KBIO_DB_PATH", str(tmp_path / "test.sqlite"))
    with db() as conn:
        init_db(conn)

    client = TestClient(app)

    payload = _payload("sess_3", 1, "pid_1")
    payload["integrity"] = {"event_counts": {"keyboard": 100, "mouse": 0, "app": 0}, "dropped_counts": {}}
    assert client.post("/telemetry", json=payload).status_code == 200

    r = client.post("/v1/assessments", json={"identity": {"session_id": "sess_3", "device_id": "dev_1"}, "action": {"name": "login"}})
    assert r.status_code == 200
    a1 = r.json()
    assert a1["session_id"] == "sess_3"
    assert a1["device_id"] == "dev_1"
    assert isinstance(a1["score"], int)
    assert 0 <= a1["score"] <= 100
    assert a1["risk_level"] in ("low", "medium", "high")
    assert isinstance(a1["assessment_id"], str) and a1["assessment_id"].startswith("asmt_")

    r2 = client.post("/v1/assessments", json={"identity": {"session_id": "sess_3", "device_id": "dev_1"}, "action": {"name": "login"}})
    assert r2.status_code == 200
    a2 = r2.json()
    assert a2["assessment_id"] == a1["assessment_id"]
