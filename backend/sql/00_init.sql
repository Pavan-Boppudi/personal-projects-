PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS orgs (
  id INTEGER PRIMARY KEY,
  org_uuid UUID NOT NULL UNIQUE,
  org_code TEXT NOT NULL UNIQUE,
  org_name TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id INTEGER PRIMARY KEY,
  workspace_uuid UUID NOT NULL UNIQUE,
  workspace_name TEXT NOT NULL,
  org_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (org_id, workspace_name)
);

CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  key_metadata TEXT NOT NULL,
  revoked_at TEXT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  device_data TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, device_client_id)
);

CREATE TABLE IF NOT EXISTS device_alpha (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  fingerprint_id TEXT NOT NULL,
  device_alpha_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS location_alpha (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  location_client_id TEXT NOT NULL,
  location_alpha_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS network_alpha (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  fingerprint_id TEXT NOT NULL,
  network_alpha_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS keyboard_alpha (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  fingerprint_id TEXT NOT NULL,
  keyboard_alpha_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mouse_alpha (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  fingerprint_id TEXT NOT NULL,
  mouse_alpha_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_batches (
  id INTEGER PRIMARY KEY,
  device_client_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  session_pulse INTEGER NOT NULL,
  mode TEXT NOT NULL,
  action TEXT NULL,
  payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mouse_vectors (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  profile_scope TEXT NOT NULL,
  day_type TEXT NULL,
  time_bucket TEXT NULL,
  model_version TEXT NOT NULL,
  feature_version TEXT NOT NULL,
  vector_dim INTEGER NOT NULL,
  vector BLOB NOT NULL,
  qdrant_id TEXT NULL,
  sample_count INTEGER NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS mouse_vector_profiles (
  id INTEGER PRIMARY KEY,
  profile_scope TEXT NOT NULL,
  day_type TEXT NULL,
  time_bucket TEXT NULL,
  model_version TEXT NOT NULL,
  feature_version TEXT NOT NULL,
  vector_dim INTEGER NOT NULL,
  vector BLOB NOT NULL,
  sample_count INTEGER NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (
    org_id,
    workspace_id,
    user_id,
    profile_scope,
    day_type,
    time_bucket,
    model_version,
    feature_version,
    vector_dim
  )
);

CREATE TABLE IF NOT EXISTS mouse_vector_clusters (
  id INTEGER PRIMARY KEY,
  cluster_index INTEGER NOT NULL,
  profile_scope TEXT NOT NULL,
  day_type TEXT NULL,
  time_bucket TEXT NULL,
  model_version TEXT NOT NULL,
  feature_version TEXT NOT NULL,
  vector_dim INTEGER NOT NULL,
  centroid BLOB NOT NULL,
  sample_count INTEGER NOT NULL,
  distance_sum REAL NOT NULL,
  distance_avg REAL NOT NULL,
  active INTEGER NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (
    org_id,
    workspace_id,
    user_id,
    cluster_index,
    profile_scope,
    day_type,
    time_bucket,
    model_version,
    feature_version,
    vector_dim
  )
);

CREATE TABLE IF NOT EXISTS mouse_vector_cluster_assignments (
  id INTEGER PRIMARY KEY,
  distance REAL NOT NULL,
  vector_id INTEGER NOT NULL,
  cluster_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (vector_id) REFERENCES mouse_vectors(id) ON DELETE CASCADE,
  FOREIGN KEY (cluster_id) REFERENCES mouse_vector_clusters(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_uuid TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  display_name TEXT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, user_id),
  UNIQUE (user_uuid),
  UNIQUE (workspace_id, email),
  UNIQUE (workspace_id, phone_number)
);

CREATE TABLE IF NOT EXISTS user_credentials (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  mpin TEXT NOT NULL,
  security_questions_json TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (workspace_id, username)
);

CREATE TABLE IF NOT EXISTS user_uuids (
  id INTEGER PRIMARY KEY,
  user_uuid TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (user_id, user_uuid)
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  started_at TEXT NULL,
  last_seen_at TEXT NULL,
  session_metadata TEXT NOT NULL,
  anomalous_label INTEGER NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (workspace_id, session_id)
);

CREATE TABLE IF NOT EXISTS session_pulses (
  id INTEGER PRIMARY KEY,
  event_type TEXT NOT NULL,
  pulse_payload TEXT NOT NULL,
  session_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  actor_user_id INTEGER NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS metrics_events (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  value REAL NOT NULL,
  tags TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS log_entries (
  id INTEGER PRIMARY KEY,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  context TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sdk_outputs (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  session_pulse INTEGER NULL,
  output_payload TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_score_summaries (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  session_pulse INTEGER NULL,
  keyboard_bot_score REAL NOT NULL,
  mouse_bot_score REAL NOT NULL,
  device_network_bot_score REAL NOT NULL,
  keyboard_behavior_score REAL NOT NULL,
  mouse_behavior_score REAL NOT NULL,
  behavioral_ensemble_score REAL NOT NULL,
  overall_score_100 REAL NOT NULL,
  overall_score REAL NOT NULL,
  anomaly_level TEXT NOT NULL,
  components_json TEXT NOT NULL,
  org_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
