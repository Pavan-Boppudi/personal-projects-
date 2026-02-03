"""SDK decision output routes."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ...db._05_session import get_db
from ._01_schemas import (
    SdkDecisionRevalidateRequest,
    SdkDecisionRequest,
    SdkDecisionResponse,
)
from ._02_service import evaluate_sdk_decision, evaluate_sdk_revalidate

router = APIRouter(prefix="/sdk/decision", tags=["sdk"])
_DECISION_EXECUTOR = ThreadPoolExecutor(max_workers=2)


@router.post("", response_model=SdkDecisionResponse, status_code=status.HTTP_200_OK)
def sdk_decision_endpoint(
    payload: SdkDecisionRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> SdkDecisionResponse:
    try:
        result = evaluate_sdk_decision(
            db,
            payload,
            schedule_task=lambda fn, *args, **kwargs: _DECISION_EXECUTOR.submit(
                fn, *args, **kwargs
            ),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return SdkDecisionResponse(**result)


@router.post(
    "/revalidate",
    response_model=SdkDecisionResponse,
    status_code=status.HTTP_200_OK,
)
def sdk_decision_revalidate_endpoint(
    payload: SdkDecisionRevalidateRequest,
    db: Session = Depends(get_db),
) -> SdkDecisionResponse:
    try:
        result = evaluate_sdk_revalidate(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return SdkDecisionResponse(**result)
