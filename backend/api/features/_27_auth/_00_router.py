"""Auth endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, status
from uuid import UUID
from sqlalchemy.orm import Session

from ...core._00_settings import settings
from ...core.utils import get_db_pool
from ._01_schemas import AuthLogin, AuthResponse, AuthSignup
from ._02_service import (
    AuthConflictError,
    AuthInvalidError,
    login_user,
    login_user_async,
    signup_user,
    signup_user_async,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _normalize_uuid(value: object) -> object:
    if isinstance(value, UUID):
        return str(value)
    return value


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def signup_endpoint(payload: AuthSignup, request: Request) -> AuthResponse:
    """Create a demo user credential."""

    try:
        if settings.database_type.lower() in {"postgres", "postgresql"}:
            pool = await get_db_pool()
            user, credential = await signup_user_async(
                pool,
                username=payload.username,
                email=payload.email,
                phone_number=payload.phone_number,
                mpin=payload.mpin,
                password=payload.password,
                security_questions=[q.model_dump() for q in payload.security_questions],
                display_name=payload.display_name,
                org_code=payload.org_code,
                workspace_code=payload.workspace_code,
            )
        else:
            db: Session = request.app.state.sessionmaker()
            try:
                user, credential = signup_user(
                    db,
                    username=payload.username,
                    email=payload.email,
                    phone_number=payload.phone_number,
                    mpin=payload.mpin,
                    password=payload.password,
                    security_questions=[q.model_dump() for q in payload.security_questions],
                    display_name=payload.display_name,
                    org_code=payload.org_code,
                    workspace_code=payload.workspace_code,
                )
            finally:
                db.close()
    except AuthConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return AuthResponse(
        user_id=user["id"] if isinstance(user, dict) else user.id,
        user_uuid=_normalize_uuid(user["user_uuid"] if isinstance(user, dict) else user.user_uuid),
        user_handle=credential["username"] if isinstance(credential, dict) else credential.username,
        org_id=_normalize_uuid(user["org_id"] if isinstance(user, dict) else user.org_id),
        workspace_id=_normalize_uuid(user["workspace_id"] if isinstance(user, dict) else user.workspace_id),
        created_at=user["created_at"] if isinstance(user, dict) else user.created_at,
        updated_at=user["updated_at"] if isinstance(user, dict) else user.updated_at,
    )


@router.post("/login", response_model=AuthResponse)
async def login_endpoint(payload: AuthLogin, request: Request) -> AuthResponse:
    """Validate credentials and create a session."""

    try:
        if settings.database_type.lower() in {"postgres", "postgresql"}:
            pool = await get_db_pool()
            user, credential, session = await login_user_async(
                pool,
                username=payload.username,
                password=payload.password,
                phone_number=payload.phone_number,
                mpin=payload.mpin,
                org_code=payload.org_code,
                workspace_code=payload.workspace_code,
                anomalous_label=payload.anomalous_label,
            )
        else:
            db: Session = request.app.state.sessionmaker()
            try:
                user, credential, session = login_user(
                    db,
                    username=payload.username,
                    password=payload.password,
                    phone_number=payload.phone_number,
                    mpin=payload.mpin,
                    org_code=payload.org_code,
                    workspace_code=payload.workspace_code,
                    anomalous_label=payload.anomalous_label,
                )
            finally:
                db.close()
    except AuthInvalidError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    return AuthResponse(
        user_id=user["id"] if isinstance(user, dict) else user.id,
        user_uuid=_normalize_uuid(user["user_uuid"] if isinstance(user, dict) else user.user_uuid),
        user_handle=credential["username"] if isinstance(credential, dict) else credential.username,
        org_id=_normalize_uuid(user["org_id"] if isinstance(user, dict) else user.org_id),
        workspace_id=_normalize_uuid(user["workspace_id"] if isinstance(user, dict) else user.workspace_id),
        session_id=session["session_id"] if isinstance(session, dict) else session.session_id,
        created_at=user["created_at"] if isinstance(user, dict) else user.created_at,
        updated_at=user["updated_at"] if isinstance(user, dict) else user.updated_at,
    )
