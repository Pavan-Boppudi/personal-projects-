# US-1: I want stable behavior with explicit versioning and evidence

**Feature**: Model Training, Calibration, and Serving (Production ML Stack)
**Feature ID**: model-training-calibration-and-serving
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a risk manager, I want stable behavior with explicit versioning and evidence so that I can track model lineage, reproduce predictions, audit model decisions, and ensure compliance with regulatory requirements. Every production model must have complete traceability from training data through deployment, with versioned artifacts, evaluation reports, and calibration evidence stored in a central model registry.

## Acceptance Criteria

- [ ] Every production model has a unique `model_version` with a stored evaluation report
- [ ] Probabilities returned are calibrated and tracked per workflow
- [ ] Rollout supports shadow mode and canary by tenant/workflow
- [ ] Supports: **Model registry** with complete lineage tracking
- [ ] Supports: store model artifacts + metadata (weights, configs, hyperparameters)
- [ ] Model versions are immutable once registered
- [ ] All predictions include model version metadata
- [ ] Calibration metrics are computed and stored for each model version
- [ ] Model performance metrics meet minimum thresholds before promotion
- [ ] A/B test results are tracked and statistically significant
- [ ] Model artifacts are cryptographically signed and verified
- [ ] Errors are surfaced with stable error codes and remediation hints

## Functional Requirements

### FR-1: Model Registry

**Description**: Central repository for all ML model artifacts, metadata, and lineage information.

**Components**:
- Model artifact storage (weights, checkpoints, ONNX exports)
- Metadata storage (hyperparameters, training config, dataset versions)
- Lineage tracking (training data, feature engineering, parent models)
- Version management (semantic versioning, immutability)
- Model lifecycle states (development, staging, production, archived)
- Evaluation metrics storage (accuracy, precision, recall, AUC, calibration)
- Model signatures (input/output schemas, data types)

**Requirements**:
- Support multiple ML frameworks (PyTorch, TensorFlow, Scikit-learn, XGBoost)
- Store models up to 10GB in size
- Support model families with shared components
- Track model dependencies (feature extractors, preprocessors, ensembles)
- Provide model comparison across versions
- Support tagging and search by metadata
- Enforce access controls by team/project
- Audit all model registry operations

### FR-2: Model Versioning

**Description**: Semantic versioning system for ML models with immutability guarantees.

**Version Format**: `{major}.{minor}.{patch}-{build}+{metadata}`
- Major: Breaking changes to model signature or behavior
- Minor: Backward-compatible improvements (better accuracy, new features)
- Patch: Bug fixes, calibration updates
- Build: Training run identifier (timestamp, commit hash)
- Metadata: Framework version, dataset version, training environment

**Requirements**:
- Generate unique version identifiers automatically
- Prevent modification of registered model versions
- Support version aliases (latest, production, canary)
- Track version lineage (retrained from, fine-tuned from)
- Support rollback to previous versions
- Enforce version constraints in deployments
- Validate version compatibility with serving infrastructure

### FR-3: Model Evaluation and Validation

**Description**: Comprehensive evaluation framework to validate model quality before promotion.

**Evaluation Metrics**:
- Classification: accuracy, precision, recall, F1, AUC-ROC, AUC-PR
- Calibration: Brier score, expected calibration error (ECE), reliability diagram
- Fairness: demographic parity, equalized odds, disparate impact
- Performance: inference latency p50/p95/p99, throughput
- Robustness: adversarial examples, out-of-distribution detection

**Validation Gates**:
- Minimum accuracy threshold (configurable per model type)
- Maximum calibration error (ECE < 0.05)
- Fairness constraints (disparate impact > 0.8)
- Performance requirements (p95 latency < 100ms)
- Statistical significance tests vs baseline model

**Requirements**:
- Run evaluation on holdout test sets
- Support stratified evaluation (by tenant, workflow, data segment)
- Generate evaluation reports with visualizations
- Store evaluation results with model version
- Support custom evaluation metrics
- Validate against production data distribution
- Detect data drift and distribution shift

### FR-4: Model Calibration

**Description**: Probability calibration to ensure predicted probabilities match empirical frequencies.

**Calibration Methods**:
- Platt scaling (logistic regression on validation set)
- Isotonic regression (non-parametric, monotonic)
- Temperature scaling (single parameter for neural networks)
- Beta calibration (generalization of Platt scaling)

**Calibration Workflow**:
1. Train base model on training set
2. Hold out calibration set (separate from validation)
3. Fit calibration model on base model outputs
4. Evaluate calibration quality (ECE, reliability diagram)
5. Store calibration parameters with model version
6. Apply calibration in serving pipeline

**Requirements**:
- Support multiple calibration methods per model
- Track calibration performance separately
- Validate calibration on multiple data segments
- Re-calibrate when data distribution shifts
- Store calibration artifacts with model version
- Apply calibration consistently in all serving paths

### FR-5: Training Data Pipeline and Versioning

**Description**: Versioned data pipeline for model training with lineage tracking.

**Data Pipeline Components**:
- Raw data ingestion from production databases
- Data quality validation (schema, ranges, nulls)
- Feature engineering (transformations, aggregations)
- Train/validation/test splitting (stratified, time-based)
- Data versioning and snapshotting
- Data documentation and statistics

**Requirements**:
- Version all training datasets with unique identifiers
- Track data lineage from source to training set
- Store data statistics and distributions
- Validate data quality before training
- Support incremental data updates
- Maintain data privacy (PII removal, anonymization)
- Track dataset drift over time
- Store dataset metadata (size, date range, filters)

### FR-6: Model Artifact Management

**Description**: Storage and retrieval of all model artifacts and associated files.

**Artifact Types**:
- Model weights (PyTorch .pt, TensorFlow SavedModel, ONNX)
- Training checkpoints (intermediate states)
- Preprocessors (scalers, encoders, tokenizers)
- Feature definitions (feature names, types, statistics)
- Configuration files (hyperparameters, training config)
- Code snapshots (training scripts, commit hash)
- Docker images (reproducible training environment)
- Evaluation reports (metrics, plots, confusion matrices)

**Requirements**:
- Store artifacts in object storage (S3, GCS, Azure Blob)
- Support large artifacts (multi-GB models)
- Compress artifacts to reduce storage costs
- Cryptographically sign artifacts for integrity
- Support partial artifact downloads (streaming)
- Implement artifact retention policies
- Track artifact dependencies
- Support artifact promotion across environments

## API Specifications

### API-1: Model Registry API

**Base URL**: `/api/v1/models`

#### Register Model

```http
POST /api/v1/models/register
Content-Type: application/json
Authorization: Bearer {token}

{
  "model_name": "fraud_detection_v2",
  "version": "2.1.0-20260131T153000+py39",
  "framework": "pytorch",
  "framework_version": "2.1.0",
  "artifact_uri": "s3://models/fraud_detection_v2/2.1.0/model.pt",
  "metadata": {
    "dataset_version": "20260125",
    "training_commit": "a1b2c3d4",
    "hyperparameters": {
      "learning_rate": 0.001,
      "batch_size": 256,
      "epochs": 50,
      "optimizer": "adam"
    },
    "training_duration_seconds": 3600,
    "training_samples": 1000000
  },
  "signature": {
    "inputs": [
      {"name": "transaction_amount", "type": "float32"},
      {"name": "merchant_category", "type": "string"},
      {"name": "user_history_features", "type": "float32", "shape": [128]}
    ],
    "outputs": [
      {"name": "fraud_probability", "type": "float32"},
      {"name": "fraud_label", "type": "string"}
    ]
  },
  "tags": {
    "team": "ml-platform",
    "project": "fraud-detection",
    "environment": "staging"
  }
}

Response: 201 Created
{
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "model_name": "fraud_detection_v2",
  "version": "2.1.0-20260131T153000+py39",
  "status": "registered",
  "created_at": "2026-01-31T15:30:00Z",
  "created_by": "user_123",
  "artifact_uri": "s3://models/fraud_detection_v2/2.1.0/model.pt",
  "signature_hash": "sha256:a1b2c3d4e5f6...",
  "registry_url": "/api/v1/models/mdl_9k8j7h6g5f4d3s2a"
}
```

#### Get Model Version

```http
GET /api/v1/models/{model_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "model_name": "fraud_detection_v2",
  "version": "2.1.0-20260131T153000+py39",
  "status": "production",
  "framework": "pytorch",
  "framework_version": "2.1.0",
  "artifact_uri": "s3://models/fraud_detection_v2/2.1.0/model.pt",
  "artifact_size_bytes": 524288000,
  "signature": { /* ... */ },
  "metadata": { /* ... */ },
  "evaluation_metrics": {
    "accuracy": 0.9542,
    "precision": 0.9123,
    "recall": 0.8876,
    "f1_score": 0.8998,
    "auc_roc": 0.9765,
    "brier_score": 0.0234,
    "expected_calibration_error": 0.0156
  },
  "performance_metrics": {
    "inference_latency_p50_ms": 12.3,
    "inference_latency_p95_ms": 45.6,
    "inference_latency_p99_ms": 78.9,
    "throughput_rps": 1200
  },
  "lineage": {
    "parent_model_id": "mdl_8h7g6f5d4s3a2z1x",
    "training_dataset_version": "20260125",
    "feature_pipeline_version": "1.5.2"
  },
  "deployment": {
    "production_endpoints": ["endpoint_prod_a", "endpoint_prod_b"],
    "canary_endpoints": ["endpoint_canary_a"],
    "traffic_split": {"production": 90, "canary": 10}
  },
  "created_at": "2026-01-31T15:30:00Z",
  "updated_at": "2026-01-31T16:45:00Z",
  "created_by": "user_123"
}
```

#### List Model Versions

```http
GET /api/v1/models?name={model_name}&status={status}&limit={limit}&offset={offset}
Authorization: Bearer {token}

Response: 200 OK
{
  "models": [
    {
      "model_id": "mdl_9k8j7h6g5f4d3s2a",
      "model_name": "fraud_detection_v2",
      "version": "2.1.0-20260131T153000+py39",
      "status": "production",
      "created_at": "2026-01-31T15:30:00Z"
    }
  ],
  "total": 42,
  "limit": 20,
  "offset": 0,
  "next": "/api/v1/models?name=fraud_detection_v2&limit=20&offset=20"
}
```

#### Update Model Status

```http
PATCH /api/v1/models/{model_id}/status
Content-Type: application/json
Authorization: Bearer {token}

{
  "status": "production",
  "reason": "Passed A/B test with 2.3% improvement in F1 score",
  "approved_by": "user_456"
}

Response: 200 OK
{
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "status": "production",
  "previous_status": "canary",
  "updated_at": "2026-01-31T17:00:00Z",
  "updated_by": "user_123"
}
```

#### Delete Model Version (Archive)

```http
DELETE /api/v1/models/{model_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "status": "archived",
  "archived_at": "2026-01-31T17:30:00Z"
}
```

### API-2: Model Evaluation API

**Base URL**: `/api/v1/evaluations`

#### Submit Evaluation Job

```http
POST /api/v1/evaluations
Content-Type: application/json
Authorization: Bearer {token}

{
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "evaluation_dataset": "s3://datasets/fraud_detection/test_20260131.parquet",
  "metrics": ["accuracy", "precision", "recall", "auc_roc", "ece"],
  "stratify_by": ["merchant_category", "transaction_amount_bucket"],
  "generate_plots": true,
  "callback_url": "https://app.example.com/webhooks/evaluation-complete"
}

Response: 202 Accepted
{
  "evaluation_id": "eval_5d4c3b2a1z9y8x7w",
  "status": "queued",
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "created_at": "2026-01-31T18:00:00Z",
  "estimated_completion": "2026-01-31T18:15:00Z"
}
```

#### Get Evaluation Results

```http
GET /api/v1/evaluations/{evaluation_id}
Authorization: Bearer {token}

Response: 200 OK
{
  "evaluation_id": "eval_5d4c3b2a1z9y8x7w",
  "status": "completed",
  "model_id": "mdl_9k8j7h6g5f4d3s2a",
  "dataset_info": {
    "uri": "s3://datasets/fraud_detection/test_20260131.parquet",
    "num_samples": 50000,
    "date_range": "2026-01-01 to 2026-01-31"
  },
  "metrics": {
    "overall": {
      "accuracy": 0.9542,
      "precision": 0.9123,
      "recall": 0.8876,
      "f1_score": 0.8998,
      "auc_roc": 0.9765,
      "auc_pr": 0.9456,
      "brier_score": 0.0234,
      "expected_calibration_error": 0.0156,
      "log_loss": 0.1234
    },
    "stratified": {
      "merchant_category": {
        "retail": {"accuracy": 0.9623, "precision": 0.9234, "recall": 0.9012},
        "online": {"accuracy": 0.9487, "precision": 0.9078, "recall": 0.8765},
        "travel": {"accuracy": 0.9512, "precision": 0.9145, "recall": 0.8834}
      },
      "transaction_amount_bucket": {
        "0-100": {"accuracy": 0.9678, "precision": 0.9345, "recall": 0.9123},
        "100-1000": {"accuracy": 0.9534, "precision": 0.9156, "recall": 0.8898},
        "1000+": {"accuracy": 0.9412, "precision": 0.9023, "recall": 0.8734}
      }
    }
  },
  "confusion_matrix": {
    "true_positive": 4456,
    "false_positive": 389,
    "true_negative": 44876,
    "false_negative": 279
  },
  "calibration": {
    "reliability_diagram_url": "s3://evaluations/eval_5d4c3b2a1z9y8x7w/reliability.png",
    "calibration_curve": [
      {"predicted_prob": 0.1, "empirical_freq": 0.098, "count": 5234},
      {"predicted_prob": 0.2, "empirical_freq": 0.203, "count": 4567}
    ]
  },
  "plots": {
    "roc_curve": "s3://evaluations/eval_5d4c3b2a1z9y8x7w/roc.png",
    "pr_curve": "s3://evaluations/eval_5d4c3b2a1z9y8x7w/pr.png",
    "confusion_matrix": "s3://evaluations/eval_5d4c3b2a1z9y8x7w/confusion.png"
  },
  "validation_gates": {
    "min_accuracy": {"threshold": 0.95, "value": 0.9542, "passed": true},
    "max_ece": {"threshold": 0.05, "value": 0.0156, "passed": true},
    "min_auc_roc": {"threshold": 0.90, "value": 0.9765, "passed": true}
  },
  "comparison": {
    "baseline_model_id": "mdl_8h7g6f5d4s3a2z1x",
    "improvements": {
      "accuracy": "+0.0042",
      "precision": "+0.0023",
      "recall": "+0.0056"
    },
    "statistical_significance": {
      "test": "mcnemar",
      "p_value": 0.0123,
      "significant": true
    }
  },
  "created_at": "2026-01-31T18:00:00Z",
  "completed_at": "2026-01-31T18:12:34Z"
}
```

### API-3: Model Serving API

**Base URL**: `/api/v1/predict`

#### Predict (Single)

```http
POST /api/v1/predict
Content-Type: application/json
Authorization: Bearer {token}
X-Model-Version: 2.1.0-20260131T153000+py39
X-Request-ID: req_abc123def456

{
  "instances": [
    {
      "transaction_amount": 1250.50,
      "merchant_category": "online",
      "user_history_features": [0.123, 0.456]
    }
  ]
}

Response: 200 OK
X-Model-Version: 2.1.0-20260131T153000+py39
X-Request-ID: req_abc123def456
X-Inference-Time-Ms: 23.4

{
  "predictions": [
    {
      "fraud_probability": 0.8234,
      "fraud_label": "fraud",
      "confidence": 0.8234,
      "explanation": {
        "top_features": [
          {"name": "user_history_features[42]", "importance": 0.234},
          {"name": "transaction_amount", "importance": 0.156}
        ]
      }
    }
  ],
  "model_metadata": {
    "model_id": "mdl_9k8j7h6g5f4d3s2a",
    "version": "2.1.0-20260131T153000+py39",
    "calibrated": true,
    "calibration_method": "platt_scaling"
  }
}
```

#### Predict (Batch)

```http
POST /api/v1/predict/batch
Content-Type: application/json
Authorization: Bearer {token}

{
  "model_version": "2.1.0-20260131T153000+py39",
  "input_uri": "s3://batch-inputs/fraud_batch_20260131.parquet",
  "output_uri": "s3://batch-outputs/fraud_predictions_20260131.parquet",
  "callback_url": "https://app.example.com/webhooks/batch-complete"
}

Response: 202 Accepted
{
  "batch_job_id": "batch_7w6v5u4t3s2r1q0p",
  "status": "queued",
  "num_instances": 1000000,
  "estimated_completion": "2026-01-31T19:30:00Z"
}
```

## Database Schema

### Table: models

```sql
CREATE TABLE models (
    model_id VARCHAR(32) PRIMARY KEY,
    model_name VARCHAR(255) NOT NULL,
    version VARCHAR(128) NOT NULL,
    major_version INT NOT NULL,
    minor_version INT NOT NULL,
    patch_version INT NOT NULL,
    build_identifier VARCHAR(128),
    framework VARCHAR(64) NOT NULL,
    framework_version VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    artifact_uri TEXT NOT NULL,
    artifact_size_bytes BIGINT,
    artifact_hash VARCHAR(128),
    signature JSONB NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by VARCHAR(128) NOT NULL,
    updated_by VARCHAR(128),
    archived_at TIMESTAMP,
    INDEX idx_model_name_version (model_name, version),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    UNIQUE INDEX uniq_name_version (model_name, version)
);
```

### Table: model_lineage

```sql
CREATE TABLE model_lineage (
    lineage_id VARCHAR(32) PRIMARY KEY,
    model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    parent_model_id VARCHAR(32) REFERENCES models(model_id),
    lineage_type VARCHAR(32) NOT NULL,
    dataset_version VARCHAR(128),
    feature_pipeline_version VARCHAR(64),
    training_commit_hash VARCHAR(64),
    training_config JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    INDEX idx_model_id (model_id),
    INDEX idx_parent_model_id (parent_model_id)
);
```

### Table: training_runs

```sql
CREATE TABLE training_runs (
    run_id VARCHAR(32) PRIMARY KEY,
    model_id VARCHAR(32) REFERENCES models(model_id),
    run_name VARCHAR(255),
    status VARCHAR(32) NOT NULL,
    dataset_version VARCHAR(128) NOT NULL,
    num_training_samples BIGINT,
    num_validation_samples BIGINT,
    hyperparameters JSONB NOT NULL,
    training_config JSONB,
    environment JSONB,
    started_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP,
    duration_seconds INT,
    gpu_hours DECIMAL(10,2),
    created_by VARCHAR(128) NOT NULL,
    INDEX idx_model_id (model_id),
    INDEX idx_status (status),
    INDEX idx_started_at (started_at)
);
```

### Table: training_metrics

```sql
CREATE TABLE training_metrics (
    metric_id VARCHAR(32) PRIMARY KEY,
    run_id VARCHAR(32) NOT NULL REFERENCES training_runs(run_id),
    epoch INT NOT NULL,
    step INT,
    metric_name VARCHAR(128) NOT NULL,
    metric_value DECIMAL(15,8),
    metric_type VARCHAR(32) NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT NOW(),
    INDEX idx_run_id (run_id),
    INDEX idx_metric_name (metric_name)
);
```

### Table: model_evaluations

```sql
CREATE TABLE model_evaluations (
    evaluation_id VARCHAR(32) PRIMARY KEY,
    model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    evaluation_type VARCHAR(64) NOT NULL,
    dataset_uri TEXT NOT NULL,
    dataset_version VARCHAR(128),
    num_samples BIGINT,
    metrics JSONB NOT NULL,
    confusion_matrix JSONB,
    calibration_metrics JSONB,
    stratified_metrics JSONB,
    plots JSONB,
    validation_gates JSONB,
    passed_validation BOOLEAN NOT NULL,
    comparison_baseline_id VARCHAR(32) REFERENCES models(model_id),
    statistical_significance JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    created_by VARCHAR(128),
    INDEX idx_model_id (model_id),
    INDEX idx_evaluation_type (evaluation_type),
    INDEX idx_created_at (created_at)
);
```

### Table: calibration_data

```sql
CREATE TABLE calibration_data (
    calibration_id VARCHAR(32) PRIMARY KEY,
    model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    calibration_method VARCHAR(64) NOT NULL,
    calibration_dataset_uri TEXT NOT NULL,
    num_calibration_samples INT NOT NULL,
    calibration_parameters JSONB NOT NULL,
    calibration_metrics JSONB NOT NULL,
    expected_calibration_error DECIMAL(8,6),
    brier_score DECIMAL(8,6),
    reliability_diagram_uri TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by VARCHAR(128),
    INDEX idx_model_id (model_id),
    INDEX idx_calibration_method (calibration_method)
);
```

### Table: model_deployments

```sql
CREATE TABLE model_deployments (
    deployment_id VARCHAR(32) PRIMARY KEY,
    model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    endpoint_name VARCHAR(255) NOT NULL,
    deployment_type VARCHAR(32) NOT NULL,
    traffic_percentage INT,
    tenant_filter JSONB,
    workflow_filter JSONB,
    environment VARCHAR(64) NOT NULL,
    instance_type VARCHAR(64),
    num_replicas INT NOT NULL DEFAULT 1,
    auto_scaling_config JSONB,
    status VARCHAR(32) NOT NULL,
    deployed_at TIMESTAMP,
    deactivated_at TIMESTAMP,
    deployed_by VARCHAR(128),
    INDEX idx_model_id (model_id),
    INDEX idx_endpoint_name (endpoint_name),
    INDEX idx_status (status)
);
```

### Table: inference_logs

```sql
CREATE TABLE inference_logs (
    log_id VARCHAR(32) PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    deployment_id VARCHAR(32) REFERENCES model_deployments(deployment_id),
    tenant_id VARCHAR(64),
    workflow_id VARCHAR(64),
    input_hash VARCHAR(128),
    prediction_result JSONB,
    calibrated_probability DECIMAL(8,6),
    inference_latency_ms DECIMAL(8,2),
    model_load_time_ms DECIMAL(8,2),
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    INDEX idx_request_id (request_id),
    INDEX idx_model_id (model_id),
    INDEX idx_timestamp (timestamp),
    INDEX idx_tenant_workflow (tenant_id, workflow_id)
);
```

### Table: ab_test_experiments

```sql
CREATE TABLE ab_test_experiments (
    experiment_id VARCHAR(32) PRIMARY KEY,
    experiment_name VARCHAR(255) NOT NULL,
    control_model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    treatment_model_id VARCHAR(32) NOT NULL REFERENCES models(model_id),
    traffic_split JSONB NOT NULL,
    tenant_filter JSONB,
    workflow_filter JSONB,
    status VARCHAR(32) NOT NULL,
    success_metric VARCHAR(128) NOT NULL,
    minimum_sample_size INT NOT NULL,
    minimum_duration_hours INT NOT NULL,
    statistical_power DECIMAL(4,3),
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    results JSONB,
    decision VARCHAR(32),
    created_by VARCHAR(128),
    INDEX idx_status (status),
    INDEX idx_started_at (started_at)
);
```

### Table: dataset_versions

```sql
CREATE TABLE dataset_versions (
    dataset_version_id VARCHAR(32) PRIMARY KEY,
    dataset_name VARCHAR(255) NOT NULL,
    version VARCHAR(128) NOT NULL,
    dataset_uri TEXT NOT NULL,
    dataset_type VARCHAR(64) NOT NULL,
    num_samples BIGINT NOT NULL,
    date_range_start DATE,
    date_range_end DATE,
    feature_schema JSONB NOT NULL,
    statistics JSONB,
    data_quality_checks JSONB,
    lineage JSONB,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    created_by VARCHAR(128),
    INDEX idx_dataset_name_version (dataset_name, version),
    INDEX idx_created_at (created_at),
    UNIQUE INDEX uniq_dataset_version (dataset_name, version)
);
```

## Infrastructure Specifications

### INF-1: GPU Training Cluster

**Cluster Configuration**:
- Kubernetes cluster with GPU node pools
- Node types: NVIDIA A100 (80GB), V100 (32GB), T4 (16GB)
- Auto-scaling: 0-20 nodes per pool
- GPU sharing: NVIDIA MPS for multi-tenant usage
- Storage: NFS/Lustre for shared datasets (10TB+)

**Training Job Scheduler**:
- Kubeflow Pipelines for workflow orchestration
- MLflow for experiment tracking
- Ray or Horovod for distributed training
- Priority queues for production vs experimental jobs

**Resource Quotas**:
- Per-team GPU hour limits
- Job priority levels (critical, high, normal, low)
- Preemption policies for low-priority jobs
- Cost tracking and chargeback

**Monitoring**:
- GPU utilization (compute, memory)
- Training throughput (samples/sec)
- Job queue depth and wait times
- Training job success/failure rates

### INF-2: Model Registry Storage

**Object Storage**:
- S3/GCS/Azure Blob for model artifacts
- Bucket structure: `{environment}/{model_name}/{version}/`
- Versioning enabled for artifact immutability
- Lifecycle policies: archive after 90 days, delete after 2 years
- Encryption: Server-side encryption (SSE-KMS)

**Metadata Database**:
- PostgreSQL 14+ with JSONB support
- Read replicas for query scaling
- Point-in-time recovery enabled
- Automated backups (daily, retained 30 days)
- Connection pooling (PgBouncer)

**Artifact Registry**:
- Docker registry for training images
- Artifact cleanup policies (keep last 10 versions)
- Vulnerability scanning for base images
- Multi-region replication

### INF-3: Model Serving Infrastructure

**Serving Framework Options**:
- TorchServe for PyTorch models
- TensorFlow Serving for TensorFlow models
- Triton Inference Server for multi-framework
- ONNX Runtime for cross-platform

**Deployment Architecture**:
- Kubernetes Deployment with HPA
- Service mesh (Istio) for traffic management
- Ingress controller (Nginx/Envoy) with TLS
- Load balancer with health checks

**Instance Configuration**:
- CPU instances: 8 vCPU, 16GB RAM (latency-sensitive)
- GPU instances: T4 GPU (batch processing)
- Auto-scaling: CPU 70%, request rate 1000 RPS
- Min replicas: 2, Max replicas: 20

**Caching Layer**:
- Redis for prediction caching (TTL 5 minutes)
- Cache key: hash(model_version + input_features)
- Cache hit rate target: >60%

**Model Loading**:
- Lazy loading from object storage
- Model warm-up on pod startup
- Rolling updates with zero downtime
- Circuit breaker for failed model loads

### INF-4: Monitoring and Observability

**Metrics Collection**:
- Prometheus for metrics scraping
- Grafana for visualization
- Custom metrics: prediction distribution, drift score
- SLI/SLO tracking (latency, availability, accuracy)

**Logging**:
- Structured JSON logs
- Log aggregation (ELK stack or CloudWatch)
- Sampling for high-volume endpoints (1% sample rate)
- Retention: 7 days hot, 90 days cold

**Tracing**:
- OpenTelemetry for distributed tracing
- Jaeger for trace visualization
- Trace sampling: 1% of requests
- Span tags: model_id, version, tenant, workflow

**Alerting**:
- PagerDuty integration for critical alerts
- Alert rules: p95 latency > 100ms, error rate > 1%, prediction drift
- Alert routing by severity and team

## Performance Requirements

### PERF-1: Inference Latency

**Target SLOs**:
- p50 latency: < 20ms (including network)
- p95 latency: < 100ms
- p99 latency: < 250ms
- Max latency: < 1000ms (timeout)

**Optimization Strategies**:
- Model quantization (FP32 to INT8/FP16)
- ONNX export for optimized inference
- Batch inference for throughput
- GPU inference for large models
- Model distillation for smaller footprint

### PERF-2: Throughput

**Target Capacity**:
- Single instance: 100 RPS (synchronous)
- Cluster capacity: 1000+ RPS
- Batch processing: 10,000 samples/sec
- Auto-scaling response time: < 60 seconds

**Load Testing**:
- Sustained load: 1000 RPS for 1 hour
- Burst load: 5000 RPS for 5 minutes
- Stress test: Increase until failure
- Soak test: Sustained load for 24 hours

### PERF-3: Training Performance

**Training Time Targets**:
- Small models (<100M params): < 1 hour
- Medium models (100M-1B params): < 8 hours
- Large models (>1B params): < 24 hours
- Distributed training speedup: Linear to 8 GPUs

**Optimization**:
- Mixed precision training (FP16/BF16)
- Gradient checkpointing for memory efficiency
- Data loading pipeline optimization
- Multi-GPU data parallelism

### PERF-4: Model Registry Performance

**Query Performance**:
- Model lookup by ID: < 10ms
- Model search: < 100ms
- Artifact download start: < 500ms
- Metadata update: < 50ms

**Concurrency**:
- Concurrent model registrations: 100/sec
- Concurrent model queries: 1000/sec
- Concurrent artifact downloads: 50/sec

## Test Cases

### Happy Path Tests

**TC-001: Register new model version**
- Given: Valid model artifacts and metadata
- When: POST /api/v1/models/register
- Then: Returns 201 with model_id, artifacts stored, metadata indexed
- Verify: Model queryable, artifacts downloadable, version unique

**TC-002: Retrieve model version**
- Given: Registered model with ID mdl_123
- When: GET /api/v1/models/mdl_123
- Then: Returns 200 with complete model metadata
- Verify: All fields present, lineage tracked, metrics included

**TC-003: List model versions with filters**
- Given: Multiple model versions in registry
- When: GET /api/v1/models?name=fraud_detection&status=production
- Then: Returns 200 with filtered list, pagination metadata
- Verify: Correct filtering, sorted by created_at desc

**TC-004: Update model status to production**
- Given: Model in canary status with passing validation
- When: PATCH /api/v1/models/mdl_123/status with status=production
- Then: Returns 200, status updated, audit log created
- Verify: Status transition logged, deployment triggered

**TC-005: Run model evaluation**
- Given: Model mdl_123 and test dataset
- When: POST /api/v1/evaluations with model and dataset
- Then: Returns 202 with evaluation_id, job queued
- Verify: Evaluation completes, metrics stored, plots generated

**TC-006: Calibrate model probabilities**
- Given: Trained model and calibration dataset
- When: Submit calibration job with method=platt_scaling
- Then: Calibration parameters computed and stored
- Verify: ECE improved, calibrated model registered

**TC-007: Single prediction request**
- Given: Production model mdl_123
- When: POST /api/v1/predict with valid input
- Then: Returns 200 with prediction, model metadata
- Verify: Latency < 100ms p95, correct model version used

**TC-008: Batch prediction request**
- Given: Production model and batch input file
- When: POST /api/v1/predict/batch
- Then: Returns 202 with batch_job_id
- Verify: Predictions generated for all inputs, output file created

**TC-009: Deploy model to canary**
- Given: Model passed validation gates
- When: Create deployment with type=canary, traffic=10%
- Then: Model deployed to canary endpoints
- Verify: 10% of traffic routed to canary, metrics tracked

**TC-010: A/B test experiment**
- Given: Control model mdl_123, treatment model mdl_456
- When: Create A/B test with 50/50 split
- Then: Experiment starts, traffic split applied
- Verify: Equal traffic distribution, metrics collected

### Error Handling Tests

**TC-011: Register model with duplicate version**
- Given: Model version 2.1.0 already registered
- When: POST /api/v1/models/register with version 2.1.0
- Then: Returns 409 Conflict with error code MODEL_VERSION_EXISTS
- Verify: Error message includes remediation hint

**TC-012: Register model with invalid artifact**
- Given: Artifact URI pointing to non-existent file
- When: POST /api/v1/models/register
- Then: Returns 400 Bad Request with error code INVALID_ARTIFACT_URI
- Verify: No partial registration, rollback completed

**TC-013: Get non-existent model**
- Given: Model ID mdl_nonexistent not in registry
- When: GET /api/v1/models/mdl_nonexistent
- Then: Returns 404 Not Found with error code MODEL_NOT_FOUND
- Verify: Error message stable, no internal details leaked

**TC-014: Update status with invalid transition**
- Given: Model in archived status
- When: PATCH status to production (invalid transition)
- Then: Returns 400 with error code INVALID_STATUS_TRANSITION
- Verify: Valid transitions documented in error message

**TC-015: Evaluation with corrupted dataset**
- Given: Dataset with schema mismatch
- When: POST /api/v1/evaluations
- Then: Returns 400 with error code INVALID_DATASET_SCHEMA
- Verify: Schema differences detailed in error

**TC-016: Prediction with invalid input**
- Given: Input missing required features
- When: POST /api/v1/predict
- Then: Returns 400 with error code INVALID_INPUT_SCHEMA
- Verify: Missing fields listed, expected schema provided

**TC-017: Prediction request timeout**
- Given: Model inference takes > 1000ms
- When: POST /api/v1/predict
- Then: Returns 504 Gateway Timeout
- Verify: Timeout logged, request marked for investigation

**TC-018: Model artifact download failure**
- Given: Network error during artifact download
- When: Model deployment attempts to load artifact
- Then: Deployment fails with error code ARTIFACT_DOWNLOAD_FAILED
- Verify: Retry logic attempted, fallback to previous version

**TC-019: Insufficient GPU resources**
- Given: All GPU nodes at capacity
- When: Submit training job
- Then: Job queued with status pending_resources
- Verify: User notified of queue position, ETA provided

**TC-020: Model calibration failure**
- Given: Calibration dataset too small (<100 samples)
- When: Submit calibration job
- Then: Returns 400 with error code INSUFFICIENT_CALIBRATION_DATA
- Verify: Minimum sample size documented in error

### Edge Cases

**TC-021: Concurrent model registrations**
- Given: Two clients registering same model version simultaneously
- When: Both POST /api/v1/models/register
- Then: One succeeds (201), one fails (409)
- Verify: No race condition, consistent state

**TC-022: Large model artifact (5GB)**
- Given: Model weights file 5GB in size
- When: Register and deploy model
- Then: Artifact uploaded successfully, deployment times out gracefully
- Verify: Chunked upload, progress tracking, timeout extended

**TC-023: Model with 1000+ input features**
- Given: Model with high-dimensional input
- When: Predict request with all features
- Then: Prediction succeeds within latency SLO
- Verify: Payload size validated, compression applied

**TC-024: Unicode and special characters in metadata**
- Given: Model name with emoji and non-ASCII characters
- When: Register model
- Then: Metadata stored correctly, searchable
- Verify: UTF-8 encoding, no corruption

**TC-025: Model version with extreme semver**
- Given: Model version 999.999.999
- When: Register and retrieve model
- Then: Version parsed correctly, comparisons work
- Verify: Version ordering correct

**TC-026: Evaluation on imbalanced dataset (99:1 ratio)**
- Given: Test set with 99% negative, 1% positive
- When: Run evaluation
- Then: Metrics computed correctly, class imbalance noted
- Verify: Precision/recall per class, F1 macro/micro

**TC-027: Prediction with out-of-distribution input**
- Given: Input features outside training distribution
- When: POST /api/v1/predict
- Then: Prediction returned with uncertainty flag
- Verify: OOD detection triggered, logged for monitoring

**TC-028: Model rollback during production deployment**
- Given: New model deployed, showing high error rate
- When: Rollback triggered
- Then: Previous version restored within 60 seconds
- Verify: Traffic shifted back, no dropped requests

**TC-029: A/B test with statistical tie**
- Given: A/B test with no significant difference
- When: Test completes minimum duration
- Then: Result marked as inconclusive
- Verify: Confidence intervals reported, recommendations provided

**TC-030: Training run interrupted mid-epoch**
- Given: Training job running on preemptible node
- When: Node preempted after 30 minutes
- Then: Checkpoint saved, job restarted from checkpoint
- Verify: No data loss, minimal time wasted

### Non-Functional Tests

**TC-031: Model version immutability**
- Given: Registered model version mdl_123
- When: Attempt to update artifact or metadata
- Then: Returns 403 Forbidden
- Verify: Original artifact and metadata unchanged

**TC-032: Model artifact cryptographic verification**
- Given: Model artifact with stored hash
- When: Download artifact for deployment
- Then: Hash verified before loading
- Verify: Tampered artifact rejected

**TC-033: Deterministic predictions**
- Given: Same input and model version
- When: Multiple prediction requests
- Then: Identical predictions returned
- Verify: No randomness in inference path

**TC-034: Audit logging for model operations**
- Given: Model registration, status change, deployment
- When: Operations completed
- Then: Audit logs created with user, timestamp, action
- Verify: Logs immutable, queryable, retention enforced

**TC-035: RBAC enforcement**
- Given: User without model_admin role
- When: Attempt to delete model
- Then: Returns 403 Forbidden
- Verify: Permission checked, action denied, audit logged

**TC-036: PII redaction in logs**
- Given: Prediction request with PII in input
- When: Request logged
- Then: PII fields redacted in logs
- Verify: Input hash stored, original data not logged

**TC-037: Model registry backup and restore**
- Given: Model registry with 1000 models
- When: Database restored from backup
- Then: All models accessible, artifact links valid
- Verify: Metadata consistent, lineage intact

**TC-038: High concurrency prediction load**
- Given: 1000 concurrent prediction requests
- When: Load applied for 5 minutes
- Then: All requests succeed, latency within SLO
- Verify: No errors, no resource exhaustion

**TC-039: Model metadata size limits**
- Given: Metadata JSON exceeding 1MB
- When: Register model
- Then: Returns 400 with error code METADATA_TOO_LARGE
- Verify: Size limit documented, compression suggested

**TC-040: Prediction output bounded**
- Given: Model with variable output length
- When: Prediction generated
- Then: Output truncated to max 10KB, flag set
- Verify: Truncation noted in response

### Security Tests

**TC-041: Prevent model extraction via predictions**
- Given: Attacker sending crafted inputs
- When: 1000s of prediction requests
- Then: Rate limited, suspicious pattern detected
- Verify: User flagged, requests throttled

**TC-042: Prevent SQL injection in model search**
- Given: Search query with SQL injection attempt
- When: GET /api/v1/models?name=' OR '1'='1
- Then: Query escaped, no injection
- Verify: Parameterized queries used

**TC-043: Prevent path traversal in artifact download**
- Given: Artifact URI with ../../../etc/passwd
- When: Attempt to download artifact
- Then: Request rejected with error code INVALID_ARTIFACT_PATH
- Verify: Path sanitized, whitelist enforced

**TC-044: API authentication required**
- Given: Request without Authorization header
- When: Any API endpoint accessed
- Then: Returns 401 Unauthorized
- Verify: All endpoints protected

**TC-045: API token expiration**
- Given: Expired JWT token
- When: Request with expired token
- Then: Returns 401 with error code TOKEN_EXPIRED
- Verify: Token refresh mechanism documented

**TC-046: Cross-tenant data isolation**
- Given: User from tenant A
- When: Attempt to access tenant B's models
- Then: Returns 403 Forbidden or 404 Not Found
- Verify: Tenant ID validated on all queries

**TC-047: Model artifact encryption at rest**
- Given: Model artifact stored in S3
- When: Artifact retrieved for deployment
- Then: Decryption handled transparently
- Verify: KMS key used, encryption verified

**TC-048: Secrets not logged**
- Given: API request with Authorization header
- When: Request logged
- Then: Token redacted in logs
- Verify: No secrets in log output

**TC-049: Model evaluation result access control**
- Given: Evaluation results with sensitive metrics
- When: User without analytics_viewer role requests results
- Then: Returns 403 Forbidden
- Verify: RBAC enforced, audit logged

**TC-050: Dependency vulnerability scanning**
- Given: Model with dependencies in metadata
- When: Model registered
- Then: Dependencies scanned for CVEs
- Verify: High/critical vulnerabilities flagged

## Implementation Notes

### Technology Stack
- MLflow Model Registry as base framework
- Custom extensions for calibration tracking
- PostgreSQL for metadata storage
- S3-compatible storage for artifacts
- PyTorch/TensorFlow for model training
- TorchServe/TF Serving for model serving
- Kubeflow Pipelines for workflow orchestration

### Key Design Principles
- Immutable model versions prevent tampering
- Cryptographic signing ensures artifact integrity
- Comprehensive lineage tracking for auditability
- Automated validation gates prevent bad deployments
- Shadow/canary deployments minimize risk
- A/B testing for data-driven decisions

### Calibration Implementation
- Store calibration parameters separately from base model
- Apply calibration as post-processing step in serving
- Re-calibrate when data distribution shifts
- Track calibration quality metrics separately

### Versioning Strategy
- Semantic versioning for clarity
- Build metadata for reproducibility
- Immutable versions prevent confusion
- Version aliases for flexibility

## Related Stories

- Blocks: None
- Blocked By: None
- Related: US-2 (training data controls), US-3 (per-tenant configuration), US-4 (error handling), US-5 (monitoring)

## References

- MLflow Model Registry: https://mlflow.org/docs/latest/model-registry.html
- TorchServe: https://pytorch.org/serve/
- Kubeflow Pipelines: https://www.kubeflow.org/docs/components/pipelines/
- Model Calibration: Guo et al., "On Calibration of Modern Neural Networks" (ICML 2017)
- Expected Calibration Error: Naeini et al., "Obtaining Well Calibrated Probabilities Using Bayesian Binning" (AAAI 2015)
