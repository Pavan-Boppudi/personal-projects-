"""Qdrant helpers for vector storage and search."""

from __future__ import annotations

from dataclasses import dataclass
import logging
import uuid

from ._00_settings import Settings, settings

try:
    from qdrant_client import QdrantClient
    from qdrant_client.http import models as qmodels
except ImportError:  # pragma: no cover - optional dependency at runtime
    QdrantClient = None  # type: ignore[misc,assignment]
    qmodels = None  # type: ignore[misc,assignment]


@dataclass(frozen=True)
class QdrantConfig:
    """Configuration for Qdrant usage."""

    url: str | None
    api_key: str | None
    collection: str
    enabled: bool


_collections_ready: set[str] = set()
_logger = logging.getLogger(__name__)

_DEFAULT_INDEXES = {
    "org_id": "keyword",
    "workspace_id": "keyword",
    "user_id": "integer",
    "vector_type": "keyword",
    "session_id": "keyword",
    "session_pulse": "integer",
    "model_version": "keyword",
    "feature_version": "keyword",
    "created_at": "integer",
}


def _build_config(settings_obj: Settings | None = None) -> QdrantConfig:
    cfg = settings_obj or settings
    return QdrantConfig(
        url=cfg.qdrant_url,
        api_key=cfg.qdrant_api_key,
        collection=cfg.qdrant_collection,
        enabled=cfg.qdrant_enabled,
    )


def get_qdrant_client(settings_obj: Settings | None = None) -> QdrantClient | None:
    """Return a Qdrant client if configured, else None."""

    if QdrantClient is None:
        return None
    cfg = _build_config(settings_obj)
    if not cfg.enabled or not cfg.url:
        return None
    return QdrantClient(url=cfg.url, api_key=cfg.api_key)


def ensure_collection(
    client: QdrantClient,
    collection: str,
    *,
    vector_dim: int,
) -> None:
    """Create collection if missing, with a fixed vector size."""

    if qmodels is None:
        return
    if collection not in _collections_ready:
        try:
            client.get_collection(collection)
            _collections_ready.add(collection)
        except Exception:
            client.create_collection(
                collection_name=collection,
                vectors_config=qmodels.VectorParams(
                    size=vector_dim,
                    distance=qmodels.Distance.COSINE,
                ),
            )
            _collections_ready.add(collection)
    ensure_payload_indexes(client, collection)


def ensure_payload_indexes(client: QdrantClient, collection: str) -> None:
    """Ensure payload indexes for common filter fields."""

    if qmodels is None:
        return
    for field, schema in _DEFAULT_INDEXES.items():
        try:
            if schema == "integer":
                field_schema = qmodels.PayloadSchemaType.INTEGER
            else:
                field_schema = qmodels.PayloadSchemaType.KEYWORD
            client.create_payload_index(
                collection_name=collection,
                field_name=field,
                field_schema=field_schema,
            )
        except Exception:
            continue


def upsert_vector(
    *,
    client: QdrantClient,
    collection: str,
    vector: list[float],
    payload: dict,
    point_id: str | None = None,
) -> str:
    """Upsert a single vector into Qdrant and return its point id."""

    if qmodels is None:
        raise RuntimeError("qdrant-client is not available")
    point_id = point_id or uuid.uuid4().hex
    client.upsert(
        collection_name=collection,
        points=[
            qmodels.PointStruct(
                id=point_id,
                vector=vector,
                payload=payload,
            )
        ],
    )
    return point_id


def delete_point(
    *,
    client: QdrantClient,
    collection: str,
    point_id: str,
) -> None:
    """Delete a single point by id."""

    if qmodels is None:
        return
    client.delete(
        collection_name=collection,
        points_selector=qmodels.PointIdsList(points=[point_id]),
    )


def delete_by_filter(
    *,
    client: QdrantClient,
    collection: str,
    qfilter: qmodels.Filter,
) -> None:
    """Delete points matching a filter."""

    if qmodels is None:
        return
    client.delete(
        collection_name=collection,
        points_selector=qfilter,
    )


def warm_qdrant(*, vector_dim: int = 256, settings_obj: Settings | None = None) -> None:
    """Best-effort collection/index initialization."""

    client = get_qdrant_client(settings_obj)
    if client is None:
        return
    cfg = _build_config(settings_obj)
    try:
        ensure_collection(client, cfg.collection, vector_dim=vector_dim)
    except Exception as exc:
        _logger.warning("qdrant warmup failed: %s", exc)


def build_filter(
    *,
    org_id: str | None = None,
    workspace_id: str | None = None,
    user_id: int | None = None,
    vector_type: str | None = None,
) -> qmodels.Filter | None:
    """Build a Qdrant filter for org/workspace/user scope."""

    if qmodels is None:
        return None
    must = []
    if org_id is not None:
        must.append(qmodels.FieldCondition(key="org_id", match=qmodels.MatchValue(value=org_id)))
    if workspace_id is not None:
        must.append(
            qmodels.FieldCondition(key="workspace_id", match=qmodels.MatchValue(value=workspace_id))
        )
    if user_id is not None:
        must.append(qmodels.FieldCondition(key="user_id", match=qmodels.MatchValue(value=user_id)))
    if vector_type:
        must.append(
            qmodels.FieldCondition(key="vector_type", match=qmodels.MatchValue(value=vector_type))
        )
    if not must:
        return None
    return qmodels.Filter(must=must)
