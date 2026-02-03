# KBio API (v1)

This document describes the current KBio HTTP API as implemented in the backend. Use it to integrate frontend clients and SDKs.

## Overview

- **Base URL:** `{BASE_URL}`
- **Version prefix:** `/v1` (configurable via `API_V1_PREFIX`)
- **OpenAPI UI:** `{BASE_URL}/docs`
- **OpenAPI JSON:** `{BASE_URL}/openapi.json`
- **Content type:** `application/json` for all `/v1` endpoints
- **Request ID header:** `X-Request-Id` (configurable via `REQUEST_ID_HEADER`)
  - If provided, it is echoed back in the response.
  - If omitted, the server generates one and returns it.
- **Rate limiting:** 120 requests/minute per client IP by default (`RATE_LIMIT_PER_MINUTE`).
  - Excluded paths: `/v1/health`, `/v1/ready`, `/metrics`

### Error responses

Common error shapes:

```json
{
  "detail": "Human-readable message"
}
```

- **404** Not found: resource does not exist.
- **409** Conflict: unique constraint or duplication error.
- **422** Validation error: request payload or params invalid (FastAPI standard).
- **429** Rate limit exceeded:

```json
{
  "detail": "Rate limit exceeded. Please retry shortly.",
  "limit_per_minute": 120
}
```

- **500** Unhandled error:

```json
{
  "detail": "Unexpected server error"
}
```

### Pagination

List endpoints support:

- `skip` (default: 0)
- `limit` (default: 100)

### Timestamps

All `created_at` and `updated_at` fields are ISO 8601 timestamps.

### Path parameters

Unless explicitly stated otherwise, `{..._id}` path parameters are **internal integer IDs** (the `id` field returned by `*Read` responses). External identifiers like `user_id` (string) or `session_id` (string) are request body fields, not path params.

### Authentication

No authentication middleware is enforced in code at this time. API keys can be created and managed via `/v1/api-keys`, but requests are not currently validated against those keys.

## Typical flow (recommended)

1. Create an **org**.
2. Create a **workspace** under the org.
3. Create **users** under the workspace.
4. (Optional) Create **user UUID** mappings.
5. Create **devices** under the workspace.
6. Create **sessions** for users; send **session pulses**.
7. Send **metrics events** and **log entries**.
8. Write **audit logs** for key actions.

## Schemas

### Org

**OrgCreate**
- `org_uuid` (string, max 36)
- `org_code` (string, max 64)
- `org_name` (string, max 255)

**OrgUpdate**
- `org_code` (string, optional, max 64)
- `org_name` (string, optional, max 255)

**OrgRead**
- `id` (int)
- `org_uuid` (string)
- `org_code` (string)
- `org_name` (string)
- `created_at` (datetime)
- `updated_at` (datetime)

### Workspace

**WorkspaceCreate**
- `workspace_uuid` (string, max 36)
- `workspace_name` (string, max 255)
- `org_id` (int)

**WorkspaceUpdate**
- `workspace_name` (string, optional, max 255)

**WorkspaceRead**
- `id` (int)
- `workspace_uuid` (string)
- `workspace_name` (string)
- `org_id` (int)
- `created_at` (datetime)
- `updated_at` (datetime)

### API Key

**ApiKeyCreate**
- `name` (string, max 120)
- `org_id` (int)
- `workspace_id` (int, optional)
- `key_metadata` (object, optional)

**ApiKeyRead**
- `id` (int)
- `name` (string)
- `key_prefix` (string)
- `key_hash` (string)
- `key_metadata` (object)
- `org_id` (int)
- `workspace_id` (int, optional)
- `created_at` (datetime)
- `updated_at` (datetime)
- `revoked_at` (datetime, optional)

**ApiKeyCreateResponse**
- All fields from `ApiKeyRead`
- `api_key_plaintext` (string, returned only on creation)

### Device

**DeviceCreate**
- `device_client_id` (string, max 128)
- `device_data` (object, optional)
- `org_id` (int)
- `workspace_id` (int)

**DeviceUpdate**
- `device_data` (object, optional)

**DeviceRead**
- `id` (int)
- `device_client_id` (string)
- `device_data` (object)
- `org_id` (int)
- `workspace_id` (int)
- `created_at` (datetime)
- `updated_at` (datetime)

### User

**UserCreate**
- `user_id` (string, max 128) - external identifier
- `display_name` (string, optional, max 255)
- `org_id` (int)
- `workspace_id` (int)

**UserUpdate**
- `display_name` (string, optional, max 255)

**UserRead**
- `id` (int)
- `user_id` (string)
- `display_name` (string, optional)
- `org_id` (int)
- `workspace_id` (int)
- `created_at` (datetime)
- `updated_at` (datetime)

### User UUID

**UserUUIDCreate**
- `user_id` (int) - internal user ID from `UserRead.id`
- `user_uuid` (string, max 36)

**UserUUIDRead**
- `id` (int)
- `user_id` (int)
- `user_uuid` (string)
- `created_at` (datetime)
- `updated_at` (datetime)

### Session

**SessionCreate**
- `session_id` (string, max 128) - external session identifier
- `user_id` (int) - internal user ID
- `org_id` (int)
- `workspace_id` (int)
- `started_at` (datetime, optional)
- `last_seen_at` (datetime, optional)
- `session_metadata` (object, optional)

**SessionUpdate**
- `last_seen_at` (datetime, optional)
- `session_metadata` (object, optional)

**SessionRead**
- `id` (int)
- `session_id` (string)
- `user_id` (int)
- `org_id` (int)
- `workspace_id` (int)
- `started_at` (datetime, optional)
- `last_seen_at` (datetime, optional)
- `session_metadata` (object)
- `created_at` (datetime)
- `updated_at` (datetime)

### Session Pulse

**SessionPulseCreate**
- `session_id` (int) - internal session ID from `SessionRead.id`
- `event_type` (string, max 120)
- `pulse_payload` (object, optional)

**SessionPulseRead**
- `id` (int)
- `session_id` (int)
- `event_type` (string)
- `pulse_payload` (object)
- `created_at` (datetime)
- `updated_at` (datetime)

### Audit Log

**AuditLogCreate**
- `action` (string, max 120)
- `entity_type` (string, max 120)
- `entity_id` (string, max 128)
- `metadata` (object, optional)
- `org_id` (int)
- `workspace_id` (int)
- `actor_user_id` (int, optional)

**AuditLogRead**
- `id` (int)
- `action` (string)
- `entity_type` (string)
- `entity_id` (string)
- `metadata` (object)
- `org_id` (int)
- `workspace_id` (int)
- `actor_user_id` (int, optional)
- `created_at` (datetime)
- `updated_at` (datetime)

Note: Internally this field is stored as `audit_metadata`, but the API reads/writes it as `metadata`.

### Metrics Event

**MetricsEventCreate**
- `name` (string, max 120)
- `value` (float)
- `tags` (object, optional)
- `org_id` (int)
- `workspace_id` (int)

**MetricsEventRead**
- `id` (int)
- `name` (string)
- `value` (float)
- `tags` (object)
- `org_id` (int)
- `workspace_id` (int)
- `created_at` (datetime)
- `updated_at` (datetime)

### Log Entry

**LogEntryCreate**
- `level` (string, max 32)
- `message` (string, max 500)
- `context` (object, optional)
- `org_id` (int)
- `workspace_id` (int)

**LogEntryRead**
- `id` (int)
- `level` (string)
- `message` (string)
- `context` (object)
- `org_id` (int)
- `workspace_id` (int)
- `created_at` (datetime)
- `updated_at` (datetime)

## Endpoints

### Health

- `GET /v1/health` -> `{ "status": "ok" }`
- `GET /v1/ready` -> `{ "status": "ready" }`

### Metrics

- `GET /metrics` -> Prometheus text format

### Orgs

- `POST /v1/orgs` -> `OrgRead` (201)
- `GET /v1/orgs` -> `list[OrgRead]`
- `GET /v1/orgs/{org_id}` -> `OrgRead`
- `PUT /v1/orgs/{org_id}` -> `OrgRead`
- `DELETE /v1/orgs/{org_id}` -> 200 (empty body)

### Workspaces

- `POST /v1/workspaces` -> `WorkspaceRead` (201)
- `GET /v1/workspaces` -> `list[WorkspaceRead]`
- `GET /v1/workspaces/{workspace_id}` -> `WorkspaceRead`
- `PUT /v1/workspaces/{workspace_id}` -> `WorkspaceRead`
- `DELETE /v1/workspaces/{workspace_id}` -> 200 (empty body)

### API Keys

- `POST /v1/api-keys` -> `ApiKeyCreateResponse` (201)
- `GET /v1/api-keys` -> `list[ApiKeyRead]`
- `GET /v1/api-keys/{api_key_id}` -> `ApiKeyRead`
- `POST /v1/api-keys/{api_key_id}/revoke` -> `ApiKeyRead`
- `DELETE /v1/api-keys/{api_key_id}` -> 200 (empty body)

### Devices

- `POST /v1/devices` -> `DeviceRead` (201)
- `GET /v1/devices` -> `list[DeviceRead]`
- `GET /v1/devices/{device_id}` -> `DeviceRead`
- `PUT /v1/devices/{device_id}` -> `DeviceRead`
- `DELETE /v1/devices/{device_id}` -> 200 (empty body)

### Users

- `POST /v1/users` -> `UserRead` (201)
- `GET /v1/users` -> `list[UserRead]`
- `GET /v1/users/{user_id}` -> `UserRead`
- `PUT /v1/users/{user_id}` -> `UserRead`
- `DELETE /v1/users/{user_id}` -> 200 (empty body)

### User UUIDs

- `POST /v1/user-uuids` -> `UserUUIDRead` (201)
- `GET /v1/user-uuids` -> `list[UserUUIDRead]`
- `GET /v1/user-uuids/{mapping_id}` -> `UserUUIDRead`
- `DELETE /v1/user-uuids/{mapping_id}` -> 200 (empty body)

### Sessions

- `POST /v1/sessions` -> `SessionRead` (201)
- `GET /v1/sessions` -> `list[SessionRead]`
- `GET /v1/sessions/{session_id}` -> `SessionRead`
- `PUT /v1/sessions/{session_id}` -> `SessionRead`
- `DELETE /v1/sessions/{session_id}` -> 200 (empty body)

### Session Pulses

- `POST /v1/session-pulses` -> `SessionPulseRead` (201)
- `GET /v1/session-pulses` -> `list[SessionPulseRead]`
- `GET /v1/session-pulses/{pulse_id}` -> `SessionPulseRead`
- `DELETE /v1/session-pulses/{pulse_id}` -> 200 (empty body)

### Audit Logs

- `POST /v1/audit-logs` -> `AuditLogRead` (201)
- `GET /v1/audit-logs` -> `list[AuditLogRead]`
- `GET /v1/audit-logs/{log_id}` -> `AuditLogRead`
- `DELETE /v1/audit-logs/{log_id}` -> 200 (empty body)

### Metrics Events

- `POST /v1/metrics-events` -> `MetricsEventRead` (201)
- `GET /v1/metrics-events` -> `list[MetricsEventRead]`
- `GET /v1/metrics-events/{event_id}` -> `MetricsEventRead`
- `DELETE /v1/metrics-events/{event_id}` -> 200 (empty body)

### Log Entries

- `POST /v1/log-entries` -> `LogEntryRead` (201)
- `GET /v1/log-entries` -> `list[LogEntryRead]`
- `GET /v1/log-entries/{entry_id}` -> `LogEntryRead`
- `DELETE /v1/log-entries/{entry_id}` -> 200 (empty body)
