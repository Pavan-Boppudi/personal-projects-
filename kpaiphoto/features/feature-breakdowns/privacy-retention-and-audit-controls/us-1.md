# US-1: Control retention and access to images and derived artifacts

**Feature**: Privacy, Retention, and Audit Controls
**Feature ID**: privacy-retention-and-audit-controls
**Size**: S
**Phase**: MVP
**Dependencies**: None

## Description

As a security/privacy stakeholder at a customer, I want to control retention and access to images and derived artifacts so that we can comply with internal policies and regulations.

## Business Context

This user story addresses critical data governance requirements for organizations handling sensitive visual data. Images may contain PII (personally identifiable information), proprietary information, or regulated data that must be managed according to strict retention policies. Organizations need granular control over:

- How long raw images are stored
- How long derived artifacts (metadata, analysis results, embeddings) are retained
- Who can access stored data
- What data leaves the system boundaries
- Compliance with regulations like GDPR, CCPA, HIPAA, and industry-specific requirements

Without proper retention controls, organizations face:
- Regulatory violations and fines
- Data breach exposure from unnecessary data retention
- Inability to honor data subject requests
- Audit failures
- Loss of customer trust

## Acceptance Criteria

### Core Functionality

- [ ] Tenant can run in no-store mode while still receiving analysis results
  - Images processed entirely in-memory
  - No raw image bytes persisted to disk or object storage
  - Analysis results and metadata still returned in API response
  - Optional: Store only non-sensitive derived results (embeddings, feature vectors)

- [ ] Retention policy is enforced for raw images and derived artifacts
  - Configurable retention periods per data type (images, metadata, embeddings, logs)
  - Automatic deletion after retention period expires
  - Grace period configuration before hard deletion
  - Soft delete capability with recovery window

- [ ] Audit logs capture all sensitive access and config changes, are immutable, and exportable
  - Every access to stored images logged
  - Every configuration change logged
  - Logs are write-only (no updates or deletions)
  - Cryptographic signing for tamper detection
  - Export capability for compliance reviews

- [ ] Supports retention modes:
  - `no-store`: Process in-memory only, zero persistence
  - `ephemeral`: Store temporarily (e.g., 24 hours) for debugging
  - `short-term`: Store for 30-90 days
  - `standard`: Store for 1 year (default)
  - `long-term`: Store for 3-7 years (regulatory compliance)
  - `custom`: Tenant-defined retention period

- [ ] Supports: no-store mode details
  - Process in-memory
  - Store only derived results (configurable)
  - Return full analysis in synchronous response
  - Optional: Store minimal metadata for deduplication

- [ ] Errors are surfaced with stable error codes and remediation hints
  - `ERR_RETENTION_001`: Invalid retention policy configuration
  - `ERR_RETENTION_002`: Retention period exceeds maximum allowed
  - `ERR_RETENTION_003`: Cannot modify retention on protected data
  - `ERR_RETENTION_004`: Deletion job failed
  - `ERR_RETENTION_005`: Access denied due to retention policy

## Data Classification

### Data Types and Sensitivity Levels

**Raw Images**
- Sensitivity: HIGH
- Contains: Potentially PII, proprietary information, regulated data
- Default retention: 90 days
- Encryption: AES-256-GCM at rest, TLS 1.3 in transit
- Access: Restricted to authorized roles only

**Derived Metadata**
- Sensitivity: MEDIUM
- Contains: Image dimensions, format, timestamps, hash
- Default retention: 1 year
- Encryption: AES-256-GCM at rest
- Access: Broader access for operational needs

**Analysis Results**
- Sensitivity: MEDIUM-HIGH
- Contains: Detection results, classifications, scores
- Default retention: 1 year
- Encryption: AES-256-GCM at rest
- Access: Restricted to analysts and API consumers

**Embeddings/Feature Vectors**
- Sensitivity: LOW-MEDIUM
- Contains: Mathematical representations, no direct PII
- Default retention: 2 years
- Encryption: AES-256-GCM at rest
- Access: ML pipeline and similarity search

**Audit Logs**
- Sensitivity: HIGH
- Contains: Who accessed what, when, and why
- Retention: 7 years (regulatory requirement)
- Encryption: AES-256-GCM at rest, cryptographically signed
- Access: Compliance officers and auditors only

## Technical Design

### Retention Policy Schema

```yaml
retention_policy:
  version: "1.0"
  tenant_id: "tenant-12345"
  effective_date: "2026-02-01T00:00:00Z"

  data_classes:
    raw_images:
      retention_days: 90
      grace_period_days: 7
      soft_delete: true
      encryption_required: true
      auto_delete: true

    derived_metadata:
      retention_days: 365
      grace_period_days: 14
      soft_delete: true
      encryption_required: true
      auto_delete: true

    analysis_results:
      retention_days: 365
      grace_period_days: 14
      soft_delete: true
      encryption_required: true
      auto_delete: true

    embeddings:
      retention_days: 730
      grace_period_days: 30
      soft_delete: false
      encryption_required: true
      auto_delete: true

    audit_logs:
      retention_days: 2555  # 7 years
      grace_period_days: 0
      soft_delete: false
      encryption_required: true
      auto_delete: false  # Manual review required

  deletion_schedule:
    cron: "0 2 * * *"  # Daily at 2 AM
    batch_size: 1000
    max_duration_minutes: 120

  exceptions:
    - type: "legal_hold"
      applies_to: ["raw_images", "analysis_results"]
      retention_days: null  # Indefinite
      reason: "Pending litigation case #2024-567"

  notifications:
    deletion_warnings:
      enabled: true
      notify_days_before: [30, 7, 1]
      recipients: ["data-governance@company.com"]
```

### Retention Modes Configuration

```json
{
  "retention_modes": {
    "no-store": {
      "persist_images": false,
      "persist_metadata": false,
      "persist_results": false,
      "persist_embeddings": false,
      "processing_mode": "in_memory",
      "max_image_size_mb": 50,
      "use_case": "Privacy-first processing, ephemeral analysis"
    },
    "ephemeral": {
      "persist_images": true,
      "persist_metadata": true,
      "persist_results": true,
      "persist_embeddings": false,
      "retention_hours": 24,
      "use_case": "Debugging and development"
    },
    "short-term": {
      "persist_images": true,
      "persist_metadata": true,
      "persist_results": true,
      "persist_embeddings": true,
      "retention_days": 30,
      "use_case": "Recent data analysis and investigations"
    },
    "standard": {
      "persist_images": true,
      "persist_metadata": true,
      "persist_results": true,
      "persist_embeddings": true,
      "retention_days": 365,
      "use_case": "Default operational mode"
    },
    "long-term": {
      "persist_images": true,
      "persist_metadata": true,
      "persist_results": true,
      "persist_embeddings": true,
      "retention_days": 2555,
      "use_case": "Regulatory compliance, legal requirements"
    }
  }
}
```

### Database Schema for Retention Tracking

```sql
-- Retention metadata table
CREATE TABLE retention_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id VARCHAR(255) NOT NULL,
    resource_type VARCHAR(50) NOT NULL,  -- 'image', 'metadata', 'result', 'embedding'
    resource_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    retention_until TIMESTAMPTZ NOT NULL,
    deletion_scheduled_at TIMESTAMPTZ,
    deletion_executed_at TIMESTAMPTZ,
    soft_deleted BOOLEAN DEFAULT FALSE,
    soft_deleted_at TIMESTAMPTZ,
    legal_hold BOOLEAN DEFAULT FALSE,
    legal_hold_reason TEXT,
    retention_policy_version VARCHAR(50),
    data_classification VARCHAR(50),
    encryption_key_id VARCHAR(255),
    size_bytes BIGINT,
    checksum VARCHAR(128),
    INDEX idx_retention_until (retention_until) WHERE deletion_executed_at IS NULL,
    INDEX idx_tenant_resource (tenant_id, resource_type, resource_id),
    INDEX idx_scheduled_deletion (deletion_scheduled_at) WHERE deletion_executed_at IS NULL
);

-- Deletion audit table
CREATE TABLE deletion_audit (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    retention_metadata_id UUID REFERENCES retention_metadata(id),
    deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_by VARCHAR(255) NOT NULL,  -- User or system job
    deletion_type VARCHAR(50) NOT NULL,  -- 'automatic', 'manual', 'policy_change'
    resources_deleted JSONB,  -- List of actual files/objects deleted
    verification_hash VARCHAR(128),  -- Hash before deletion for audit
    status VARCHAR(50) NOT NULL,  -- 'success', 'partial', 'failed'
    error_details TEXT,
    INDEX idx_deleted_at (deleted_at)
);
```

### Encryption Specifications

**At-Rest Encryption**

```yaml
encryption_at_rest:
  algorithm: "AES-256-GCM"
  key_management: "AWS KMS / GCP Cloud KMS / Azure Key Vault"

  key_rotation:
    automatic: true
    rotation_period_days: 90
    maintain_old_keys: true
    re_encryption_required: false  # Use envelope encryption

  implementation:
    storage_layer: true
    database_layer: true
    backup_layer: true

  envelope_encryption:
    enabled: true
    data_encryption_key_per_object: true
    master_key_in_kms: true

  key_hierarchy:
    - name: "Master Key"
      location: "KMS"
      rotation: "90 days"

    - name: "Data Encryption Keys"
      location: "Encrypted in metadata"
      generation: "Per-object or per-tenant"

  compliance:
    fips_140_2: true
    common_criteria: true
```

**In-Transit Encryption**

```yaml
encryption_in_transit:
  protocol: "TLS 1.3"
  fallback: "TLS 1.2"
  cipher_suites:
    - "TLS_AES_256_GCM_SHA384"
    - "TLS_CHACHA20_POLY1305_SHA256"
    - "TLS_AES_128_GCM_SHA256"

  certificate_management:
    provider: "Let's Encrypt / ACM / Internal CA"
    auto_renewal: true
    renewal_threshold_days: 30

  mutual_tls:
    enabled: false  # Optional for high-security tenants
    client_cert_required: false

  hsts_header:
    enabled: true
    max_age_seconds: 31536000
    include_subdomains: true
    preload: true
```

### Access Control Matrix

| Role | Read Images | Write Images | Delete Images | Configure Retention | View Audit Logs | Export Data |
|------|-------------|--------------|---------------|---------------------|-----------------|-------------|
| Viewer | No | No | No | No | No | No |
| Analyst | Yes | No | No | No | No | No |
| Operator | Yes | Yes | No | No | No | No |
| Admin | Yes | Yes | Yes (manual) | Yes | Yes | Yes |
| Compliance Officer | No | No | No | No | Yes | Yes |
| System | Yes | Yes | Yes (automatic) | No | Yes | No |

### Retention Job Scheduling

```python
# Pseudocode for retention job scheduler

class RetentionScheduler:
    """
    Manages automatic deletion of expired data according to retention policies.
    """

    def __init__(self, config):
        self.config = config
        self.batch_size = config.get('batch_size', 1000)
        self.max_duration = config.get('max_duration_minutes', 120)

    async def run_daily_retention_job(self):
        """
        Main entry point for scheduled retention job.
        Runs daily at configured time (default 2 AM).
        """
        job_id = generate_job_id()
        start_time = datetime.utcnow()

        await self.audit_log(
            event='retention_job_started',
            job_id=job_id,
            config=self.config
        )

        try:
            # Find all resources past retention period
            expired_resources = await self.find_expired_resources()

            # Group by tenant and data class
            grouped = self.group_by_tenant_and_class(expired_resources)

            # Process each group in batches
            for tenant_id, resources in grouped.items():
                await self.process_tenant_deletions(
                    tenant_id, resources, job_id
                )

            await self.audit_log(
                event='retention_job_completed',
                job_id=job_id,
                duration_seconds=(datetime.utcnow() - start_time).total_seconds(),
                resources_deleted=len(expired_resources)
            )

        except Exception as e:
            await self.audit_log(
                event='retention_job_failed',
                job_id=job_id,
                error=str(e)
            )
            raise

    async def find_expired_resources(self):
        """
        Query database for resources past their retention period.
        Excludes resources under legal hold.
        """
        query = """
            SELECT id, tenant_id, resource_type, resource_id, retention_until
            FROM retention_metadata
            WHERE retention_until < NOW()
              AND deletion_executed_at IS NULL
              AND soft_deleted = FALSE
              AND legal_hold = FALSE
            ORDER BY retention_until ASC
            LIMIT %s
        """
        return await self.db.fetch_all(query, (self.batch_size,))

    async def process_tenant_deletions(self, tenant_id, resources, job_id):
        """
        Delete resources for a specific tenant.
        Implements batching and verification.
        """
        policy = await self.get_retention_policy(tenant_id)

        for batch in self.batch_iterator(resources, self.batch_size):
            try:
                # Soft delete first if configured
                if policy.get('soft_delete'):
                    await self.soft_delete_batch(batch)
                    await self.schedule_hard_delete(
                        batch,
                        grace_period_days=policy.get('grace_period_days', 7)
                    )
                else:
                    # Hard delete immediately
                    await self.hard_delete_batch(batch, job_id)

            except Exception as e:
                await self.audit_log(
                    event='deletion_batch_failed',
                    job_id=job_id,
                    tenant_id=tenant_id,
                    batch_size=len(batch),
                    error=str(e)
                )
                # Continue with next batch
                continue

    async def hard_delete_batch(self, resources, job_id):
        """
        Permanently delete resources and update tracking.
        """
        for resource in resources:
            # Calculate verification hash before deletion
            verification_hash = await self.calculate_hash(resource)

            # Delete from storage
            deleted_locations = await self.delete_from_storage(resource)

            # Update database
            await self.record_deletion(
                resource=resource,
                job_id=job_id,
                verification_hash=verification_hash,
                deleted_locations=deleted_locations
            )

    async def delete_from_storage(self, resource):
        """
        Delete actual files from object storage.
        Returns list of deleted locations for audit.
        """
        deleted = []

        if resource.resource_type == 'image':
            # Delete original image
            await self.s3_client.delete_object(
                Bucket=self.images_bucket,
                Key=resource.resource_id
            )
            deleted.append(f"s3://{self.images_bucket}/{resource.resource_id}")

            # Delete thumbnails
            thumb_key = f"thumbnails/{resource.resource_id}"
            await self.s3_client.delete_object(
                Bucket=self.images_bucket,
                Key=thumb_key
            )
            deleted.append(f"s3://{self.images_bucket}/{thumb_key}")

        elif resource.resource_type == 'embedding':
            # Delete from vector database
            await self.vector_db.delete(resource.resource_id)
            deleted.append(f"vector_db://{resource.resource_id}")

        return deleted
```

### Audit Log Schema for Retention Events

```json
{
  "audit_event_schema": {
    "event_id": "evt_1234567890abcdef",
    "event_type": "retention.deletion.executed",
    "timestamp": "2026-01-31T12:34:56.789Z",
    "tenant_id": "tenant-12345",
    "actor": {
      "type": "system",
      "id": "retention-job-worker-3",
      "ip_address": "10.0.1.45"
    },
    "resource": {
      "type": "image",
      "id": "img_9876543210fedcba",
      "path": "s3://images-prod/tenant-12345/img_9876543210fedcba.jpg",
      "size_bytes": 2457600,
      "checksum": "sha256:a1b2c3d4e5f6..."
    },
    "action": {
      "operation": "delete",
      "reason": "retention_policy_expired",
      "policy_version": "1.0",
      "retention_days": 90,
      "created_at": "2025-11-02T08:15:30.000Z",
      "expired_at": "2026-01-31T08:15:30.000Z"
    },
    "result": {
      "status": "success",
      "deleted_locations": [
        "s3://images-prod/tenant-12345/img_9876543210fedcba.jpg",
        "s3://images-prod/thumbnails/img_9876543210fedcba_thumb.jpg"
      ],
      "verification_hash": "sha256:a1b2c3d4e5f6..."
    },
    "metadata": {
      "job_id": "retention-job-20260131-023000",
      "batch_id": "batch-15",
      "correlation_id": "corr_xyz789"
    },
    "signature": "SHA256-HMAC:1a2b3c4d5e6f..."
  }
}
```

## Technical Tasks

### Core Implementation Tasks

- [ ] **Implement RBAC/authorization checks for all sensitive endpoints/actions** (S)
  - Define role hierarchy and permissions matrix
  - Implement middleware for authorization checks
  - Add tenant scoping to all queries
  - Implement API key and JWT validation
  - Add rate limiting per role

- [ ] **Implement audit logging for config changes and sensitive reads/exports** (S)
  - Design audit log schema with cryptographic signatures
  - Implement write-only audit log storage
  - Add audit logging middleware to all sensitive endpoints
  - Implement log export functionality
  - Add log integrity verification

- [ ] **Implement redaction/retention enforcement for stored artifacts and exports** (S)
  - Build retention policy engine
  - Implement automatic deletion scheduler
  - Add soft delete functionality with recovery window
  - Implement legal hold mechanism
  - Build retention policy validation

- [ ] **Define/confirm public and internal contracts (schema/versioning)** (XS)
  - Document API schemas for retention configuration
  - Version retention policy schema
  - Define audit log format
  - Document error codes and responses

- [ ] **Implement deterministic versioning for outputs and important decisions** (S)
  - Add version fields to all API responses
  - Track retention policy versions
  - Implement configuration versioning
  - Add version compatibility checks

- [ ] **Add structured logging with correlation IDs (request/analysis/case)** (S)
  - Implement correlation ID generation and propagation
  - Add structured logging framework
  - Ensure no PII in logs
  - Add log sampling for high-volume operations

- [ ] **Add unit tests for validation and deterministic behavior** (S)
  - Test retention policy validation
  - Test deletion scheduling logic
  - Test access control enforcement
  - Test audit log generation

- [ ] **Add integration tests for end-to-end behavior and key failure modes** (M)
  - Test complete deletion workflow
  - Test soft delete and recovery
  - Test legal hold enforcement
  - Test retention policy updates
  - Test failure scenarios (storage unavailable, etc.)

- [ ] **Add/update documentation for operators and integrators (contract, configs, runbooks)** (S)
  - Document retention policy configuration
  - Write runbook for retention jobs
  - Document audit log access procedures
  - Create compliance verification checklist

### Encryption Implementation Tasks

- [ ] **Implement at-rest encryption with envelope encryption** (M)
  - Integrate with KMS (AWS/GCP/Azure)
  - Implement per-object data encryption keys
  - Add key rotation support
  - Implement encrypted metadata storage

- [ ] **Configure TLS 1.3 for all API endpoints** (S)
  - Update load balancer configuration
  - Configure cipher suites
  - Enable HSTS headers
  - Implement certificate auto-renewal

- [ ] **Implement key rotation and re-encryption workflows** (M)
  - Build key rotation scheduler
  - Implement lazy re-encryption on access
  - Add key version tracking
  - Build key rotation audit trail

### Storage and Database Tasks

- [ ] **Create retention metadata database schema** (S)
  - Design tables for tracking retention
  - Add indexes for efficient queries
  - Implement partitioning for large datasets
  - Add archival strategy for old records

- [ ] **Implement object storage lifecycle policies** (S)
  - Configure S3/GCS lifecycle rules as backup
  - Implement custom deletion logic
  - Add versioning for accidental deletion protection
  - Configure cross-region replication if needed

## Test Cases

### Happy Path Tests

- **TC-001**: Returns expected schema/outputs with required version fields
  - **Given**: A valid retention policy configuration request
  - **When**: The system processes the request
  - **Then**: Response includes version, tenant_id, and all configured retention periods
  - **Assertions**:
    - Response status is 200
    - Schema version matches current version
    - All required fields are present
    - Retention periods are within valid ranges

- **TC-002**: Is deterministic for the same inputs under pinned versions/config
  - **Given**: Same retention policy configuration submitted twice
  - **When**: Both requests are processed with same version pinned
  - **Then**: Responses are identical (excluding timestamps)
  - **Assertions**:
    - Policy IDs are deterministically generated
    - Configuration hash is identical
    - No random variation in stored values

- **TC-003**: Rejects invalid inputs with stable error code and remediation hint
  - **Given**: Invalid retention configuration (negative days, unknown mode)
  - **When**: System validates the input
  - **Then**: Returns ERR_RETENTION_001 with specific remediation guidance
  - **Assertions**:
    - Error code is stable across versions
    - Error message includes field name
    - Remediation hint provides valid example

- **TC-004**: Applies rate limits and returns 429 with retry guidance
  - **Given**: Excessive retention policy update requests
  - **When**: Rate limit threshold is exceeded
  - **Then**: Returns 429 with Retry-After header
  - **Assertions**:
    - Rate limit enforced per tenant
    - Retry-After value is reasonable
    - Error message explains rate limit

- **TC-005**: Supports retries/idempotency without duplicating side effects
  - **Given**: Duplicate deletion request with same idempotency key
  - **When**: Second request is processed
  - **Then**: Returns success without re-deleting
  - **Assertions**:
    - Audit log shows only one deletion event
    - Storage shows no duplicate deletion attempts
    - Response is identical to first request

- **TC-006**: Enforces tenant scoping (no cross-tenant access)
  - **Given**: User from tenant A requests data from tenant B
  - **When**: Authorization check is performed
  - **Then**: Request is denied with 403 Forbidden
  - **Assertions**:
    - No data from tenant B is returned
    - Audit log records access denial
    - Error message doesn't leak tenant B existence

### Retention Policy Tests

- **TC-007**: No-store mode processes images without persistence
  - **Given**: Tenant configured with no-store mode
  - **When**: Image is submitted for analysis
  - **Then**: Analysis completes and no image is stored
  - **Assertions**:
    - Analysis results are returned
    - No entry in retention_metadata table
    - No object in storage bucket
    - Audit log shows in-memory processing

- **TC-008**: Automatic deletion executes after retention period
  - **Given**: Image stored 91 days ago with 90-day retention
  - **When**: Daily retention job runs
  - **Then**: Image is deleted and audit log is updated
  - **Assertions**:
    - Image removed from storage
    - retention_metadata.deletion_executed_at is set
    - Deletion audit record created
    - Verification hash recorded

- **TC-009**: Soft delete allows recovery within grace period
  - **Given**: Policy with 7-day grace period
  - **When**: Soft delete is executed
  - **Then**: Data is marked deleted but still recoverable
  - **Assertions**:
    - soft_deleted flag is true
    - Data still exists in storage
    - Hard deletion scheduled for 7 days later
    - Recovery endpoint can restore data

- **TC-010**: Legal hold prevents deletion
  - **Given**: Resource with legal hold enabled
  - **When**: Retention period expires
  - **Then**: Resource is not deleted
  - **Assertions**:
    - Retention job skips resource
    - Audit log records skip reason
    - Resource remains accessible
    - Alert sent to compliance team

- **TC-011**: Different retention periods per data class
  - **Given**: Policy with images=90d, metadata=365d
  - **When**: 91 days pass
  - **Then**: Images deleted, metadata retained
  - **Assertions**:
    - Images removed from storage
    - Metadata still in database
    - Relationships maintained
    - Embeddings handled per policy

- **TC-012**: Retention policy updates apply to new data only
  - **Given**: Existing data with 90-day retention
  - **When**: Policy updated to 30 days
  - **Then**: Existing data keeps 90-day retention
  - **Assertions**:
    - Old data retention_until unchanged
    - New data uses 30-day retention
    - Audit log records policy version change
    - No retroactive deletion

### Error Cases

- **TC-013**: Returns correct auth errors (401 vs 403) per auth state
  - **Given**: Various authentication scenarios
  - **When**: Requests are made
  - **Then**: Appropriate error codes returned
  - **Scenarios**:
    - No credentials: 401 Unauthorized
    - Invalid credentials: 401 Unauthorized
    - Valid credentials but insufficient permissions: 403 Forbidden
    - Expired credentials: 401 Unauthorized

- **TC-014**: Handles missing/optional inputs with documented defaults
  - **Given**: Retention policy without grace_period specified
  - **When**: Policy is applied
  - **Then**: Default grace period of 7 days is used
  - **Assertions**:
    - Default value is documented
    - Response shows effective value
    - Audit log records default usage

- **TC-015**: Handles timeouts and dependency failures with safe fallback behavior
  - **Given**: Storage service is slow/unavailable
  - **When**: Deletion job attempts to delete
  - **Then**: Job logs failure and continues with next item
  - **Assertions**:
    - Job doesn't crash
    - Failed items logged for retry
    - Alert sent to operations team
    - Partial success recorded

- **TC-016**: Emits structured logs with correlation IDs and no sensitive payloads
  - **Given**: Any retention operation
  - **When**: Operation is executed
  - **Then**: Logs are structured and safe
  - **Assertions**:
    - Correlation ID present in all related logs
    - No image data in logs
    - No PII in logs
    - Timestamps in ISO-8601 format

- **TC-017**: Emits metrics with safe tags (no PII/secrets)
  - **Given**: Deletion metrics are emitted
  - **When**: Metrics are sent to monitoring
  - **Then**: Tags contain only safe values
  - **Assertions**:
    - Tenant ID is hashed or pseudonymized
    - No resource IDs in tags
    - Only aggregate counts exposed
    - Data class included as dimension

- **TC-018**: Handles concurrency safely (no races, consistent status transitions)
  - **Given**: Two concurrent deletion requests for same resource
  - **When**: Both attempt to delete
  - **Then**: Only one deletion succeeds, other recognizes already deleted
  - **Assertions**:
    - Database uses optimistic locking
    - Second request returns success (idempotent)
    - Single audit log entry
    - No corruption of metadata

- **TC-019**: Handles boundary values (large payloads, long strings, extreme numeric values)
  - **Given**: Retention period set to maximum allowed (10 years)
  - **When**: Policy is saved
  - **Then**: System accepts and correctly calculates retention_until
  - **Assertions**:
    - No integer overflow
    - Timestamp calculated correctly
    - Database stores value correctly
    - Deletion scheduled correctly

- **TC-020**: Handles special characters and unicode safely in text fields
  - **Given**: Legal hold reason contains emoji and unicode
  - **When**: Reason is saved
  - **Then**: Unicode is preserved correctly
  - **Assertions**:
    - UTF-8 encoding used
    - No truncation of multi-byte characters
    - Display correctly in UI
    - Export preserves encoding

### Edge Cases

- **TC-021**: Handles malformed JSON / invalid content types correctly
  - **Given**: API request with invalid JSON
  - **When**: Request is parsed
  - **Then**: Returns 400 Bad Request with specific error
  - **Assertions**:
    - Error indicates JSON parse failure
    - Line/column of error if available
    - No server error (500)

- **TC-022**: Maintains backward compatibility within the versioned contract
  - **Given**: Client using old API version
  - **When**: Retention policy is retrieved
  - **Then**: Response is compatible with old schema
  - **Assertions**:
    - New fields not included in old version
    - Old fields still populated
    - Version header indicates schema version
    - Documentation shows migration path

- **TC-023**: Prevents injection via validation and parameterized queries
  - **Given**: Retention policy with SQL injection attempt in reason field
  - **When**: Policy is saved
  - **Then**: Injection is prevented
  - **Assertions**:
    - Parameterized queries used
    - Input validation rejects dangerous patterns
    - Audit log shows sanitized value
    - No database error

- **TC-024**: Does not leak secrets via error messages, logs, or exports
  - **Given**: Encryption key rotation fails
  - **When**: Error is logged and returned
  - **Then**: No key material in error or logs
  - **Assertions**:
    - Error shows key ID only
    - Logs redact sensitive values
    - Stack traces sanitized
    - Exports don't include internal details

- **TC-025**: Supports replay/regression testing via fixtures under pinned versions
  - **Given**: Saved test fixtures with retention scenarios
  - **When**: Tests run against fixtures
  - **Then**: Results are reproducible
  - **Assertions**:
    - Fixtures include version pinning
    - Results match expected outputs
    - Deterministic behavior verified
    - Configuration captured in fixture

- **TC-026**: Supports configuration rollbacks and reproducible investigations
  - **Given**: Retention policy version history
  - **When**: Incident requires investigation
  - **Then**: Historical configuration can be retrieved
  - **Assertions**:
    - All versions stored
    - Version ID in audit logs
    - Can recreate state at any point
    - Rollback mechanism available

### Non-Functional Tests

- **TC-027**: Behaves correctly under partial outages (degraded-but-safe behavior)
  - **Given**: Audit log service is down
  - **When**: Deletion is attempted
  - **Then**: Deletion is blocked until audit is available
  - **Assertions**:
    - Fail-safe mode activated
    - Deletions queued for retry
    - Alert sent to operations
    - No data loss occurs

- **TC-028**: Enforces bounded resource usage (no unbounded memory/CPU growth) under stress
  - **Given**: 1 million resources to delete
  - **When**: Deletion job runs
  - **Then**: Memory and CPU stay within bounds
  - **Assertions**:
    - Batch processing limits memory
    - Streaming queries used
    - Configurable batch size
    - Job can be paused/resumed

- **TC-029**: Ensures outputs are bounded in size (arrays truncated and noted per contract)
  - **Given**: Query for retention metadata returns 100k results
  - **When**: Results are returned to client
  - **Then**: Response is paginated
  - **Assertions**:
    - Maximum 1000 items per page
    - Pagination links provided
    - Total count included
    - Documentation specifies limits

### Security / Abuse Tests

- **TC-030**: Ensures enums use documented values only (no unexpected free-text)
  - **Given**: Retention mode field in API
  - **When**: Invalid mode is submitted
  - **Then**: Request is rejected
  - **Assertions**:
    - Only documented values accepted
    - Error lists valid options
    - Database enforces enum constraint
    - No SQL injection via enum

- **TC-031**: Ensures timestamps/ids vary without affecting substantive determinism
  - **Given**: Two identical policy configurations
  - **When**: Both are created
  - **Then**: IDs and timestamps differ but policies are functionally identical
  - **Assertions**:
    - UUIDs are unique
    - Timestamps reflect actual creation time
    - Policy hash is identical
    - Behavior is deterministic

### Data Lifecycle Scenario Tests

- **TC-032**: Complete lifecycle: Upload -> Store -> Retain -> Soft Delete -> Hard Delete
  - **Given**: Image uploaded with standard retention
  - **When**: Lifecycle progresses over 1 year + grace period
  - **Then**: All transitions occur correctly
  - **Assertions**:
    - Upload creates retention metadata
    - Retention period enforced
    - Soft delete after expiry
    - Hard delete after grace period
    - Audit trail complete

- **TC-033**: Lifecycle with recovery: Upload -> Store -> Soft Delete -> Recover -> Retain
  - **Given**: Image soft deleted within grace period
  - **When**: Recovery is requested
  - **Then**: Image is restored successfully
  - **Assertions**:
    - Soft deleted flag cleared
    - Retention period recalculated
    - Hard deletion cancelled
    - Audit log records recovery

- **TC-034**: Lifecycle with legal hold: Upload -> Store -> Legal Hold -> Retention Expires -> Still Retained
  - **Given**: Legal hold placed on resource
  - **When**: Retention period expires
  - **Then**: Resource is not deleted
  - **Assertions**:
    - Deletion job skips resource
    - Legal hold reason recorded
    - Compliance notification sent
    - Manual review required

- **TC-035**: No-store lifecycle: Upload -> Process -> Return Results -> No Storage
  - **Given**: Tenant in no-store mode
  - **When**: Image is processed
  - **Then**: Results returned but nothing persisted
  - **Assertions**:
    - Analysis results in response
    - No retention metadata created
    - No storage footprint
    - Audit log shows ephemeral processing

## Implementation Notes

### General Principles

- Keep outputs deterministic for the same inputs under the same versions/config
- Prefer explicit applicability/"not applicable" semantics over silent omission
- Use stable error codes and avoid leaking sensitive internal details
- Default to fail-safe: when in doubt, don't delete data
- Audit everything: every access, every change, every deletion
- Encrypt everything: at-rest and in-transit
- Validate everything: inputs, configurations, state transitions

### Performance Considerations

- Use batch processing for deletion jobs (max 1000 items per batch)
- Implement pagination for large result sets (max 1000 items per page)
- Use streaming queries to avoid loading entire datasets into memory
- Index retention_until and deletion_scheduled_at for efficient queries
- Partition retention_metadata table by tenant_id for large deployments
- Use database connection pooling with appropriate limits
- Implement circuit breakers for external dependencies (KMS, audit log service)
- Cache retention policies to reduce database queries

### Monitoring and Alerting

**Key Metrics**
- `retention.deletion.executed.count` (by tenant, data_class)
- `retention.deletion.failed.count` (by tenant, reason)
- `retention.deletion.duration_ms` (p50, p95, p99)
- `retention.soft_delete.recovery.count`
- `retention.legal_hold.active.count`
- `retention.policy.update.count`
- `retention.job.duration_seconds`
- `retention.job.resources_processed.count`

**Alerts**
- Deletion job duration exceeds threshold (>2 hours)
- Deletion failure rate >1%
- Deletion backlog exceeds 10,000 items
- Legal hold count increases unexpectedly
- Audit log ingestion lag >5 minutes
- Storage usage doesn't decrease after deletion job
- KMS throttling errors
- Certificate expiring within 30 days

### Operational Runbook

**Daily Retention Job Execution**
1. Job starts at 2 AM UTC via cron
2. Query for expired resources (batch of 1000)
3. For each batch:
   - Check legal hold status
   - Execute soft delete if configured
   - Schedule hard delete
   - Update retention metadata
   - Write audit log
4. Monitor metrics and logs
5. Alert on failures

**Handling Deletion Failures**
1. Check job logs for error details
2. Verify storage service availability
3. Check KMS availability for encrypted resources
4. Verify audit log service availability
5. Manually retry failed deletions if safe
6. Escalate if persistent failures

**Legal Hold Procedures**
1. Verify legal hold request authenticity
2. Document reason and case number
3. Update retention metadata with legal_hold=true
4. Notify compliance team
5. Review monthly for expired holds
6. Remove hold only with legal approval
7. Resume normal retention after hold lifted

**Data Recovery Procedures**
1. Verify recovery request is within grace period
2. Authenticate requestor
3. Check soft_deleted flag in retention_metadata
4. Restore from soft delete state
5. Recalculate retention_until
6. Cancel scheduled hard deletion
7. Audit log recovery action
8. Notify requestor of success

## GDPR Compliance Checklist

### Article 6: Lawfulness of Processing
- [ ] Document lawful basis for processing (legitimate interest, consent, contract, legal obligation)
- [ ] Record basis in retention policy metadata
- [ ] Review basis annually

### Article 13/14: Information to Data Subjects
- [ ] Provide retention periods in privacy notice
- [ ] Explain retention rationale
- [ ] Inform about automated deletion

### Article 15: Right of Access
- [ ] Implement data export functionality
- [ ] Include all stored data (images, metadata, analysis results)
- [ ] Provide in machine-readable format (JSON)
- [ ] Respond within 30 days

### Article 16: Right to Rectification
- [ ] Implement update endpoints for correctable data
- [ ] Audit log all corrections
- [ ] Notify data subject of corrections

### Article 17: Right to Erasure (Right to be Forgotten)
- [ ] Implement on-demand deletion endpoint
- [ ] Delete all data associated with subject
- [ ] Verify deletion completion
- [ ] Provide deletion confirmation
- [ ] Retain minimal audit trail as legally required
- [ ] Honor deletion within 30 days

### Article 18: Right to Restriction of Processing
- [ ] Implement processing restriction flag
- [ ] Prevent automated processing while restricted
- [ ] Maintain data for legal claims
- [ ] Notify subject before lifting restriction

### Article 20: Right to Data Portability
- [ ] Export data in structured, commonly used format (JSON, CSV)
- [ ] Include all personal data
- [ ] Provide transmission to another controller if requested

### Article 25: Data Protection by Design and Default
- [ ] Default to minimal data collection
- [ ] Implement no-store mode
- [ ] Encrypt all personal data
- [ ] Pseudonymize where possible
- [ ] Implement automatic deletion

### Article 30: Records of Processing Activities
- [ ] Maintain processing register
- [ ] Document purposes of processing
- [ ] Document categories of data
- [ ] Document retention periods
- [ ] Document security measures

### Article 32: Security of Processing
- [ ] Implement encryption at-rest (AES-256-GCM)
- [ ] Implement encryption in-transit (TLS 1.3)
- [ ] Implement access controls (RBAC)
- [ ] Implement audit logging
- [ ] Test security regularly
- [ ] Maintain certifications (ISO 27001, SOC 2)

### Article 33/34: Data Breach Notification
- [ ] Implement breach detection mechanisms
- [ ] Document breach response procedures
- [ ] Notify supervisory authority within 72 hours
- [ ] Notify affected data subjects if high risk
- [ ] Maintain breach register

### Article 35: Data Protection Impact Assessment
- [ ] Conduct DPIA for high-risk processing
- [ ] Review DPIA annually
- [ ] Update DPIA when processing changes
- [ ] Document DPIA findings

## Related Stories

- Blocks: US-2, US-4, US-5, US-6, US-7
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec

## Appendix: Configuration Examples

### Example 1: Healthcare Provider (HIPAA Compliance)

```yaml
tenant_id: "healthcare-provider-001"
retention_policy:
  mode: "long-term"
  data_classes:
    raw_images:
      retention_days: 2555  # 7 years
      encryption_required: true
      legal_basis: "legal_obligation"
    phi_metadata:
      retention_days: 2555
      encryption_required: true
      redaction_on_export: true
  audit_requirements:
    log_retention_years: 7
    integrity_verification: true
    export_format: "encrypted_json"
```

### Example 2: Privacy-First SaaS (Minimal Retention)

```yaml
tenant_id: "privacy-saas-002"
retention_policy:
  mode: "no-store"
  data_classes:
    raw_images:
      persist: false
    analysis_results:
      retention_days: 30
      encryption_required: true
  gdpr_compliance:
    right_to_erasure: true
    automated_deletion: true
    data_minimization: true
```

### Example 3: E-Commerce (Balanced Approach)

```yaml
tenant_id: "ecommerce-003"
retention_policy:
  mode: "standard"
  data_classes:
    product_images:
      retention_days: 365
      soft_delete: true
      grace_period_days: 14
    user_generated_content:
      retention_days: 730
      consent_based: true
  deletion_schedule:
    cron: "0 3 * * *"
    notifications_enabled: true
```
