"""Network alpha API routes."""

from __future__ import annotations

import copy

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ...core._20_ip_geo import lookup_ip_geo, resolve_client_ip
from ...db._05_session import get_db
from ._01_schemas import NetworkAlphaCreate, NetworkAlphaRead
from ._02_service import create_network_alpha, get_network_alpha, list_network_alpha

router = APIRouter(prefix="/network-alpha", tags=["network-alpha"])


def _enrich_network_payload(payload: dict, request: Request) -> dict:
    enriched = copy.deepcopy(payload) if payload else {}
    telemetry = enriched.setdefault("telemetry", {})
    network_block = telemetry.setdefault("network", {})

    network_ip = network_block.get("network_ip") or {}
    ip_address = resolve_client_ip(request)
    network_ip["address"] = ip_address
    network_ip["source"] = "server"

    if ip_address:
        geo = lookup_ip_geo(ip_address)
        if geo is not None:
            network_ip["lookup_status"] = "ok"
            network_ip["geo"] = geo
        else:
            network_ip.setdefault("lookup_status", "not_configured")
    else:
        network_ip.setdefault("lookup_status", "missing")

    network_block["network_ip"] = network_ip
    telemetry["network"] = network_block
    enriched["telemetry"] = telemetry
    return enriched


@router.post("", response_model=NetworkAlphaRead)
def create_network_alpha_endpoint(
    payload: NetworkAlphaCreate,
    request: Request,
    db: Session = Depends(get_db),
) -> NetworkAlphaRead:
    enriched_payload = _enrich_network_payload(payload.network_alpha_payload, request)
    data = payload.model_dump()
    data["network_alpha_payload"] = enriched_payload
    record = create_network_alpha(db, NetworkAlphaCreate(**data))
    return NetworkAlphaRead.model_validate(record)


@router.get("", response_model=list[NetworkAlphaRead])
def list_network_alpha_endpoint(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
) -> list[NetworkAlphaRead]:
    return [NetworkAlphaRead.model_validate(item) for item in list_network_alpha(db, skip, limit)]


@router.get("/{record_id}", response_model=NetworkAlphaRead)
def get_network_alpha_endpoint(
    record_id: int,
    db: Session = Depends(get_db),
) -> NetworkAlphaRead:
    record = get_network_alpha(db, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Network alpha record not found")
    return NetworkAlphaRead.model_validate(record)
