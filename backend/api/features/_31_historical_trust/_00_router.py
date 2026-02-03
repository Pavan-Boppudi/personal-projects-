"""Historical trust API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ...core._20_ip_geo import resolve_client_ip
from ...db._05_session import get_db
from ._01_schemas import HistoricalTrustRequest, HistoricalTrustResponse
from ._02_service import evaluate_historical_trust

router = APIRouter(prefix="/trust/historical", tags=["trust"])


@router.post("", response_model=HistoricalTrustResponse)
def historical_trust_endpoint(
    payload: HistoricalTrustRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> HistoricalTrustResponse:
    client_ip = resolve_client_ip(request)
    result = evaluate_historical_trust(db, payload, request_ip=client_ip)
    return HistoricalTrustResponse(**result)
