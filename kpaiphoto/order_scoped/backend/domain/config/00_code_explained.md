# backend/domain/config/

Tenant/workflow configuration (in-memory dev store).

This is a placeholder store that supports:
- defaults
- overrides per `{tenant_id, workflow_id}`
- deterministic `config_version` based on stored config values

