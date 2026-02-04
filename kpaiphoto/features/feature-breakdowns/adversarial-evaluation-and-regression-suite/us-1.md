# US-1: Performance Dashboard by Workflow and Fraud Pattern Analytics

**Feature**: Adversarial Evaluation and Regression Suite  
**Feature ID**: adversarial-evaluation-and-regression-suite  
**Size**: M (13 story points)  
**Phase**: MVP  
**Priority**: P0 - Critical  
**Dependencies**: None  
**Estimated Effort**: 3-4 weeks  

## User Story

**As a** risk manager or fraud prevention team lead,  
**I want** to view detailed performance metrics segmented by workflow type and specific fraud pattern categories,  
**So that** I can identify detection blind spots, optimize strategies for specific attack vectors, and make data-driven investment decisions about model improvements.

## Business Context

Risk managers need visibility into how KAI Detect performs against different adversarial attacks across various workflows (KYC verification, age verification, document updates, etc.). Different fraud patterns have varying business impacts and require different detection strategies.

**Key Fraud Patterns**:
- **Expiry Date Edits**: Common in age verification bypass (18+ services, alcohol/tobacco sales) - High volume, medium sophistication
- **Defect Insertion**: Sophisticated deepfake/synthetic document creation - Low volume, high sophistication
- **Document Field Edits**: Text manipulation (name, address, ID number changes) - High volume, variable sophistication
- **Photo Substitution**: Face swap attacks in identity documents - Medium volume, high sophistication
- **Template Attacks**: Complete document recreation using stolen templates - Low volume, very high sophistication

**Business Value**: 
- Prioritize model training investments based on performance gaps
- Adjust confidence thresholds per fraud pattern to balance friction vs. fraud catch rate
- Provide evidence-based reporting to compliance officers and executive teams
- Track performance degradation as attackers evolve their techniques
- Benchmark performance across different document types and geographies

## Detailed Functional Requirements

### FR-1: Comprehensive Performance Metrics Calculation

The system shall calculate and display the following metrics for each workflow × fraud pattern combination:

**Core Detection Metrics**:
1. **True Positive Rate (TPR / Recall / Sensitivity)**: `TP / (TP + FN)`
   - Target: ≥95% for high-risk patterns, ≥90% for medium-risk, ≥85% for low-risk
   - Interpretation: Percentage of actual fraud cases correctly identified

2. **False Positive Rate (FPR)**: `FP / (FP + TN)`
   - Target: ≤2% for high-friction workflows, ≤5% for low-friction workflows
   - Interpretation: Percentage of legitimate documents incorrectly flagged as fraud

3. **Precision (Positive Predictive Value)**: `TP / (TP + FP)`
   - Target: ≥85% to minimize wasted analyst review time
   - Interpretation: Percentage of flagged cases that are actual fraud

4. **F1 Score**: `2 × (Precision × Recall) / (Precision + Recall)`
   - Balanced harmonic mean of precision and recall
   
5. **F2 Score**: `5 × (Precision × Recall) / (4 × Precision + Recall)`
   - Weighted F-score favoring recall over precision (fraud detection priority)

6. **AUC-ROC**: Area under the Receiver Operating Characteristic curve
   - Target: ≥0.95 for high-risk patterns
   - Requires plotting TPR vs. FPR at various confidence thresholds

7. **AUC-PR**: Area under the Precision-Recall curve
   - More informative than AUC-ROC for imbalanced datasets

**Volume and Distribution Metrics**:
- Total Evaluations (count)
- Total Fraud Cases (confirmed fraud attempts)
- Total Legitimate Cases (confirmed genuine documents)
- Fraud Prevalence Rate (%)
- Cases Under Review (awaiting analyst verification)
- Mean Confidence Score (0-100)
- Median Confidence Score
- Confidence Score Percentiles: P50, P75, P90, P95, P99
- Confidence Distribution Histogram (10-point bins: 0-10, 10-20, ..., 90-100)

**Temporal Trend Metrics**:
- Daily, Weekly, and Monthly time series for all metrics above
- Rolling 7-day and 30-day moving averages
- Week-over-week percentage change
- Month-over-month percentage change
- Year-over-year percentage change (when sufficient history exists)

### FR-2: Multi-Dimensional Filtering and Segmentation

The dashboard shall support filtering across these dimensions:

**Workflow Dimension** (7 types):
1. KYC Onboarding - New customer identity verification
2. Age Verification - 18+/21+ age gate checks
3. Document Update - Customer-initiated document changes
4. Compliance Audit - Periodic re-verification
5. High-Risk Transaction - Transaction-triggered verification
6. Manual Review Escalation - Cases escalated by automated systems
7. Batch Processing - Bulk verification jobs

**Fraud Pattern Dimension** (hierarchical taxonomy):
- **Expiry Date Edits**
  - Day-only change
  - Month-only change
  - Year-only change
  - Complete date replacement
  
- **Defect Insertion**
  - Copy-move attacks
  - Splicing attacks
  - Inpainting artifacts
  - Noise injection
  
- **Document Field Edits**
  - Name change only
  - Address change only
  - ID number change only
  - Multiple simultaneous field edits
  
- **Photo Substitution**
  - Face swap (deepfake)
  - Complete photo replacement
  - Photo region manipulation
  
- **Template Attacks**
  - Fake ID generation from scratch
  - Stolen template reuse
  - Cross-document template mixing
  
- **Print-Scan-Photo Attacks**
  - Screen capture and re-photograph
  - Printout photography
  - Multiple generation cycles
  
- **AI-Generated Documents**
  - GAN-generated IDs
  - Diffusion model outputs
  - LLM-assisted text generation
  
- **Composite Attacks**
  - Multiple manipulation types on single document

**Document Type Dimension**:
- Drivers License: US (all 50 states individually), International (by country)
- Passport: Country-specific (195+ countries)
- National ID Card: Country-specific
- Residence Permit, Birth Certificate, Social Security Card
- Utility Bill, Bank Statement, Proof of Address

**Geographic Dimension**:
- Document Issuing Country (ISO 3166-1 alpha-3)
- Document Issuing State/Province
- Tenant Operating Region
- End-User Location (if available from IP geolocation)

**Temporal Dimension**:
- Predefined ranges: Last 7/14/30/60/90 days, MTD, QTD, YTD, Last Year
- Custom date range picker (min: 1 day, max: 2 years)
- Hour of Day (0-23) for intraday analysis
- Day of Week (Mon-Sun) for weekly pattern analysis
- Business Hours vs. Off-Hours segmentation

**Confidence Threshold Dimension**:
- Interactive slider (0-100) to simulate different operating points
- View how metrics change at different threshold settings
- Compare current threshold vs. alternative thresholds side-by-side

### FR-3: Interactive Dashboard UI Components

**Header Section**:
- Title: "Adversarial Evaluation Performance Analytics"
- Last Data Update timestamp (e.g., "Last updated: 2025-01-31 14:35 UTC")
- Auto-refresh toggle (ON/OFF) with 5-minute default interval
- Manual "Refresh Data" button
- Export dropdown: [CSV Export, PDF Report, PNG Charts, Excel Workbook]
- Settings gear icon for dashboard customization
- Date range selector (quick picks + custom range)
- Tenant selector (for multi-tenant admins)
- Workflow scope selector (single or multi-select)

**Primary KPI Cards** (4 large cards at top):
Each card displays:
- Metric name and current value (large font)
- Trend indicator: ↑ Green (improving), → Yellow (stable), ↓ Red (degrading)
- Percentage change from previous period
- Inline sparkline chart showing 30-day trend
- Target threshold indicator (horizontal line on sparkline)
- Color coding:
  - Green: Meeting or exceeding target
  - Yellow: Within 5% of target (warning)
  - Red: Below target by >5% (critical)

Cards:
1. Overall Detection Rate (TPR): 94.3% ↑ (+1.2% vs. last week)
2. Overall False Positive Rate: 1.8% → (0.0% vs. last week)
3. Overall Precision: 87.2% ↑ (+2.1% vs. last week)
4. Total Evaluations (30d): 125,840 ↑ (+8.5% vs. prior 30d)

**Filter Panel** (left sidebar, 300px wide, collapsible):
- Workflow filter: Multi-select dropdown with "Select All" option
- Fraud Pattern filter: Hierarchical tree view with expand/collapse
- Document Type filter: Multi-select with search/autocomplete
- Geographic Region filter: Multi-select dropdown grouped by continent
- Date Range picker: Calendar widget with preset buttons
- Confidence Threshold slider: 0-100 with current value display
- "Apply Filters" button (primary CTA)
- "Reset to Defaults" button (secondary)
- "Save Current Filters as Preset" button
- Saved Presets dropdown (load previously saved filter combinations)
- Active Filters summary: Pills showing currently applied filters with × to remove

**Performance by Fraud Pattern Table** (main content area):
Columns (all sortable):
- Fraud Pattern Name (with expand/collapse icon for subcategories)
- Total Cases (#)
- True Positives (#)
- False Positives (#)
- False Negatives (#)
- True Negatives (#)
- TPR (%)
- FPR (%)
- Precision (%)
- F1 Score
- Mean Confidence
- 7-Day Trend (% change with ↑↓→ icon)

Features:
- Click row to expand subcategories
- Click fraud pattern name to drill-down to case list view
- Right-click row for context menu: [View Examples, Export Row Data, Create Alert Rule]
- Pagination: 25/50/100/250 rows per page selector
- Global search/filter box above table
- Column show/hide selector (gear icon)
- Export table as CSV button
- Conditional formatting: Color-code cells below threshold in red

**Performance by Workflow Chart** (below table):
- Grouped bar chart
- X-axis: Workflow names (7 bars)
- Y-axis: Percentage (0-100%)
- 3 bars per workflow: TPR (blue), FPR (red), Precision (green)
- Legend with toggle checkboxes to show/hide metrics
- Hover tooltip: Exact values + case counts
- Click workflow bar to filter dashboard to that workflow

**Fraud Pattern vs. Workflow Heatmap** (right panel):
- 2D heatmap grid
- Rows: Workflows (7 rows)
- Columns: Fraud Patterns (8 columns for top-level patterns)
- Cell color intensity: F1 score (dark green = 0.95-1.0, light green = 0.85-0.95, yellow = 0.70-0.85, orange = 0.50-0.70, red = <0.50)
- Cell displays: F1 score value (e.g., "0.92")
- Hover tooltip: Full breakdown (TPR, FPR, Precision, F1, case count)
- Click cell to apply both workflow and fraud pattern filters
- Export heatmap as PNG button

**Confidence Distribution Histogram** (bottom left panel):
- Histogram with 10 bins (0-10, 10-20, ..., 90-100 confidence scores)
- Stacked bars: True Positives (green) and False Positives (red)
- Y-axis: Count of cases (or percentage if toggled)
- X-axis: Confidence score bins
- Toggle switch: Count view vs. Percentage view
- Vertical line indicating current confidence threshold
- Hover tooltip: Exact counts for TP and FP in each bin

**Trend Line Chart** (bottom right panel):
- Multi-line time series chart
- Y-axis: Metric value (%), dual Y-axis if mixing rates and counts
- X-axis: Time (daily, weekly, or monthly granularity selector)
- Lines (toggle visibility):
  - TPR (blue solid line)
  - FPR (red solid line)
  - Precision (green solid line)
  - F1 Score (purple solid line)
- Date range: Last 90 days by default (adjustable)
- Anomaly markers: Red dots on dates with significant drops (>10% decline)
- Shaded confidence interval bands (± 1 standard deviation)
- Hover tooltip: Date, metric values, case counts
- Zoom controls: Pan and zoom timeline
- Export chart as PNG/SVG button

**Case Examples Panel** (expandable drawer, slides from right):
- Triggered by clicking "View Examples" on fraud pattern row
- Shows 5-10 representative cases for selected fraud pattern + workflow
- Grid layout (2 columns on desktop, 1 on mobile)
- Each example card displays:
  - Thumbnail image (150x100px, PII redacted/blurred)
  - True Label badge: "Fraud" (red) or "Legitimate" (green)
  - Predicted Label badge: "Fraud" or "Legitimate"
  - Confidence score: Large percentage (e.g., "92%") with progress bar
  - Fraud pattern tags (multi-select chips)
  - Top 3 detection signals that triggered (e.g., "EXIF mismatch", "Face morph detected")
  - "View Full Details" link (opens case detail modal)
- Filter tabs: [All Examples, True Positives, False Positives, False Negatives, True Negatives]
- Pagination: 10 examples per page
- "Export Examples" button (CSV with case IDs and metadata)

### FR-4: Data Aggregation and Query Performance

**Data Storage Architecture**:
- Time-series database: TimescaleDB (PostgreSQL extension) for time-series data
- Aggregation tables:
  - `performance_metrics_hourly`: Raw hourly aggregations
  - `performance_metrics_daily`: Daily rollups
  - `performance_metrics_monthly`: Monthly rollups
- Data retention policy:
  - Hourly data: 90 days
  - Daily rollups: 2 years
  - Monthly rollups: Indefinite (with archival to cold storage after 5 years)
- Partitioning strategy:
  - Partition by time (monthly partitions)
  - Sub-partition by tenant_id (hash partitioning, 16 sub-partitions)
- Indexing strategy:
  - Composite index: (tenant_id, workflow_id, fraud_pattern, timestamp DESC)
  - BRIN index on timestamp for range queries
  - Partial indexes on high-cardinality filters (document_type, country)

**Query Performance Targets** (95th percentile):
- Dashboard initial load (30-day default view): <2 seconds
- Filter application (client-side if <1000 rows, otherwise server-side): <1 second
- Drill-down to case list (first page of 50 cases): <1.5 seconds
- Export generation:
  - CSV up to 10,000 rows: <5 seconds
  - PDF report with charts: <10 seconds
  - Excel workbook: <8 seconds
- Auto-refresh query (incremental data since last fetch): <500 ms

**Caching Strategy**:
- L1 Cache: Browser localStorage for user filter presets (no sensitive data)
- L2 Cache: Redis for frequently accessed aggregations
  - TTL: 60 seconds for summary metrics
  - TTL: 300 seconds for detailed breakdowns
  - Cache key format: `perf_metrics:{tenant_id}:{workflow}:{fraud_pattern}:{date_range_hash}`
- Cache warming: Pre-populate cache for top 10 tenants' default views at 00:00 UTC daily
- Cache invalidation: Invalidate on data pipeline completion (hourly aggregation job)

**Concurrent User Support**:
- Target: 50+ concurrent users viewing dashboards without degradation
- Target: 10+ concurrent users actively changing filters
- Strategy: Connection pooling (50 PostgreSQL connections), read replicas (2x), query result caching

### FR-5: Automated Alerts and Threshold Monitoring

Risk managers shall be able to configure automated alert rules:

**Alert Rule Types**:

1. **Performance Degradation Alert**
   - Trigger condition: TPR drops below configurable threshold for specific fraud pattern
   - Threshold example: TPR < 90% for high-risk patterns, <85% for medium-risk
   - Time window: Sustained for configurable duration (default: 24 hours)
   - Evaluation frequency: Every hour
   - Notification channels: Email, Slack webhook, PagerDuty

2. **False Positive Rate Spike Alert**
   - Trigger condition: FPR exceeds configurable threshold
   - Threshold example: FPR > 5% for any workflow
   - Time window: Any single hour exceeds threshold (no sustained requirement)
   - Evaluation frequency: Every hour
   - Notification channels: Email, Slack

3. **Volume Anomaly Alert**
   - Trigger condition: Total evaluations or fraud case count deviates significantly from expected
   - Statistical threshold: >3 standard deviations from 30-day rolling mean
   - Time window: Any single day
   - Evaluation frequency: Daily at 01:00 UTC
   - Notification channels: Email

4. **New Attack Pattern Emergence Alert**
   - Trigger condition: Sudden increase in specific fraud pattern prevalence
   - Threshold: >50% increase in 7-day rolling average vs. prior 30-day baseline
   - Evaluation frequency: Daily at 02:00 UTC
   - Notification channels: Email, Slack

5. **Model Confidence Drift Alert**
   - Trigger condition: Mean confidence score shifts significantly
   - Threshold: >10% absolute change in mean confidence (e.g., from 75% to 65%)
   - Time window: 7-day rolling average vs. prior 30-day baseline
   - Evaluation frequency: Daily at 03:00 UTC
   - Notification channels: Email

**Alert Configuration UI**:
- Alert Rules Management page (/settings/alert-rules)
- "Create New Alert Rule" button opens rule builder modal
- Rule builder form fields:
  - Rule Name (text input, max 100 chars)
  - Description (textarea, max 500 chars)
  - Rule Type (dropdown: Performance Degradation, FPR Spike, Volume Anomaly, etc.)
  - Scope filters: Workflow(s), Fraud Pattern(s), Document Type(s)
  - Threshold configuration (dynamic form based on rule type)
  - Time window (duration selector: hours/days)
  - Notification channels (multi-select checkboxes with configuration):
    - Email: Enter email addresses (comma-separated, max 10)
    - Slack: Select webhook from configured integrations
    - PagerDuty: Select service from configured integrations
  - Active toggle (enabled/disabled)
  - "Test Alert" button: Simulates alert with sample data, sends test notification
  - "Save Rule" button

- Alert Rules Table:
  - Columns: Rule Name, Type, Scope, Threshold, Status (Active/Inactive), Last Triggered, Actions
  - Row actions: Edit (pencil icon), Duplicate, Delete (trash icon), View History
  - Search and filter by rule type, status

- Alert History Log:
  - Table showing past 30 days of triggered alerts
  - Columns: Rule Name, Triggered At, Metric Value, Threshold Value, Notification Sent (✓/✗), Acknowledged By, Acknowledged At
  - Click row to view full context (workflow, fraud pattern, affected time period, link to dashboard filtered view)
  - Export history as CSV

**Alert Notification Format**:

Email template:
```
Subject: [KAI Detect Alert] Performance Degradation - Expiry Date Edits (TPR: 87.3%)

Alert Rule: High-Risk Pattern Performance Monitor
Alert Type: Performance Degradation
Triggered At: 2025-01-31 14:30 UTC

Details:
- Workflow: KYC Onboarding
- Fraud Pattern: Expiry Date Edits
- Metric: True Positive Rate (TPR)
- Current Value: 87.3%
- Threshold: >90%
- Time Window: Sustained for 24 hours
- Affected Period: 2025-01-30 14:00 UTC to 2025-01-31 14:00 UTC

Impact:
- 28 fraud cases missed (false negatives) in past 24 hours
- Represents 12.7% of all fraud attempts in this category

Recommended Actions:
1. Review recent model deployments or configuration changes
2. Investigate case examples: [Link to filtered dashboard view]
3. Check for new attack techniques in fraud pattern subcategories
4. Consider lowering confidence threshold temporarily

View Dashboard: https://app.kaidetect.com/evaluation/performance?workflow=kyc_onboarding&pattern=expiry_date_edits&range=7d
Acknowledge Alert: https://app.kaidetect.com/alerts/12345/acknowledge
Snooze for 4 hours: https://app.kaidetect.com/alerts/12345/snooze
```

Slack notification (formatted message):
```
🚨 Performance Degradation Alert
━━━━━━━━━━━━━━━━━━━━━
Rule: High-Risk Pattern Performance Monitor
Workflow: KYC Onboarding
Fraud Pattern: Expiry Date Edits
━━━━━━━━━━━━━━━━━━━━━
TPR: 87.3% (Target: >90%)
28 fraud cases missed in 24h
━━━━━━━━━━━━━━━━━━━━━
[View Dashboard] [Acknowledge] [Snooze]
```

### FR-6: Comprehensive Export and Reporting

**Scheduled Reports** (automated generation):

1. **Weekly Performance Summary Report**
   - Schedule: Every Monday at 9:00 AM (tenant-configured timezone)
   - Format: PDF (8 pages)
   - Content:
     - Executive summary (1 page): Top-line metrics, week-over-week changes
     - Performance by workflow (2 pages): Table + charts for all workflows
     - Performance by fraud pattern (2 pages): Top 10 patterns, worst performers
     - Trend analysis (2 pages): 12-week trend charts for TPR, FPR, Precision
     - Alert summary (1 page): Alerts triggered in past week with resolutions
   - Distribution: Email to configurable distribution list (max 20 recipients)
   - Retention: Stored in tenant document library for 2 years

2. **Monthly Executive Summary Report**
   - Schedule: 1st day of each month at 8:00 AM (tenant-configured timezone)
   - Format: PowerPoint (.pptx) or PDF (10-15 slides)
   - Content:
     - Title slide with date range and KPI summary
     - Month-over-month comparison: Key metrics side-by-side
     - Strategic insights: AI-generated narrative highlighting significant changes
     - Top performers: Best-performing workflows and patterns
     - Areas of concern: Worst-performing patterns with root cause analysis suggestions
     - Volume trends: Total evaluations and fraud prevalence over time
     - Geographic breakdown: Performance by document issuing country (top 10)
     - Recommendations: 3-5 actionable recommendations based on data
   - Distribution: Email to executive stakeholders (configurable list)
   - Customization: Tenant-specific branding (logo, color scheme)

**On-Demand Exports**:

1. **CSV Export** (raw data table)
   - Scope: Current filtered view of performance table
   - Columns: All table columns plus additional metadata (config_version, last_updated)
   - Row limit: Up to 50,000 rows (pagination for larger exports)
   - Encoding: UTF-8 with BOM for Excel compatibility
   - Filename format: `performance_export_{tenant}_{date}_{timestamp}.csv`
   - Download mechanism: Immediate download for <5000 rows, email link for larger files

2. **PDF Report** (dashboard snapshot)
   - Scope: Current dashboard view (all visible charts and tables)
   - Layout: Portrait orientation, A4/Letter size
   - Content:
     - Header: Dashboard title, date range, applied filters
     - KPI cards summary
     - Performance table (first 50 rows, paginated across pages if needed)
     - Charts: Workflow chart, heatmap, histogram, trend chart (embedded as vector graphics)
     - Footer: Page numbers, generated timestamp, KAI Detect logo
   - Generation time: <10 seconds
   - Filename format: `performance_dashboard_{tenant}_{date}.pdf`

3. **Excel Workbook** (multi-sheet export)
   - Format: .xlsx (Excel 2007+)
   - Sheets:
     - Sheet 1 "Summary": KPI cards data + summary statistics
     - Sheet 2 "Performance by Pattern": Full performance table
     - Sheet 3 "Performance by Workflow": Workflow-aggregated data
     - Sheet 4 "Confidence Distribution": Histogram bin data
     - Sheet 5 "Trends": Time series data (daily granularity)
     - Sheet 6 "Metadata": Export metadata (config version, filters applied, timestamp)
   - Formatting: Header row bold, freeze panes, auto-column width
   - Filename format: `performance_export_{tenant}_{date}.xlsx`

4. **PNG/SVG Chart Exports** (individual charts)
   - Charts available: Workflow bar chart, heatmap, histogram, trend line chart
   - Format: PNG (300 DPI for print quality) or SVG (vector, scalable)
   - Dimensions: Configurable (default 1200x800 px for PNG)
   - Filename format: `{chart_name}_{tenant}_{date}.{png|svg}`
   - Use case: Embedding in presentations or external reports

**RESTful API for Programmatic Access**:
- Endpoint: `GET /api/v1/adversarial-evaluation/performance`
- Authentication: API key or OAuth 2.0 token
- Rate limiting: 100 requests per minute per tenant
- Response format: JSON (see API Specification section)
- Pagination: Cursor-based for large result sets
- Use case: Integration with external BI tools (Tableau, Looker, Power BI)

### FR-7: Role-Based Access Control (RBAC)

The system shall enforce granular permissions based on user roles:

**Role: Risk Manager** (Full Access)
- **Dashboards**: View all workflows and fraud patterns across tenant
- **Filters**: Apply any filter combination
- **Drill-down**: Access case-level details and raw images (redacted)
- **Exports**: Export all data formats (CSV, PDF, Excel, charts)
- **Configuration**: Create, edit, delete alert rules
- **Configuration**: Modify dashboard settings, save filter presets
- **Reports**: Access all scheduled reports, create custom on-demand reports
- **Administrative**: Manage user permissions for their team (delegate analyst access)

**Role: Fraud Analyst** (Limited Access)
- **Dashboards**: View only assigned workflows (configured per user)
- **Filters**: Apply filters within assigned workflows only
- **Drill-down**: Access case-level details for assigned workflows only
- **Exports**: Export data for assigned workflows only (CSV, PDF)
- **Configuration**: Cannot create or modify alert rules (read-only view of alerts)
- **Configuration**: Cannot modify dashboard settings (can save personal filter presets)
- **Reports**: Receive scheduled reports for assigned workflows only

**Role: Executive** (Summary Access)
- **Dashboards**: View high-level KPI cards and summary charts only
- **Filters**: Limited to date range and workflow (no fraud pattern drill-down)
- **Drill-down**: Cannot access individual case details or raw images
- **Exports**: Cannot export raw data (can download PDF summary reports only)
- **Configuration**: Cannot configure alerts or settings
- **Reports**: Receive scheduled weekly and monthly executive summary reports only

**Role: Compliance Auditor** (Read-Only Full Access)
- **Dashboards**: View all workflows and fraud patterns (read-only)
- **Filters**: Apply any filter combination (read-only)
- **Drill-down**: View case metadata and detection signals (cannot view raw images for privacy)
- **Exports**: Full export access (CSV, Excel with audit trail logged)
- **Configuration**: Cannot create or modify alert rules or settings (view-only)
- **Reports**: Access all reports (scheduled and on-demand)
- **Auditing**: All export actions logged with user ID, timestamp, scope for compliance audits

**Permission Enforcement**:
- Every API request validates user permissions via middleware
- Database row-level security (RLS) policies enforce tenant and workflow scoping
- UI elements hidden/disabled based on user role (defense in depth)
- Audit log captures all access attempts (successful and denied) with user context

## API Specification

### Endpoint: GET /api/v1/adversarial-evaluation/performance

Retrieves performance metrics for adversarial evaluation across workflows and fraud patterns.

**Request**:

**Headers**:
```
Authorization: Bearer <access_token>
Content-Type: application/json
X-Tenant-ID: <tenant_id>
```

**Query Parameters**:
```
tenant_id          string    required   Tenant identifier (validated against token)
workflow_ids       string[]  optional   Comma-separated workflow IDs (e.g., "kyc_onboarding,age_verification")
fraud_patterns     string[]  optional   Comma-separated fraud pattern IDs (e.g., "expiry_date_edits,defect_insertion")
document_types     string[]  optional   Comma-separated document type IDs
start_date         string    required   ISO8601 datetime (e.g., "2025-01-01T00:00:00Z")
end_date           string    required   ISO8601 datetime (e.g., "2025-01-31T23:59:59Z") (max range: 2 years)
confidence_threshold number  optional   Confidence threshold 0-100 (default: 50)
group_by           string    optional   Dimension to group by: "workflow" | "fraud_pattern" | "document_type" | "day" | "week" | "month"
include_confidence_distribution bool optional Default: false. Include histogram data.
include_trends     bool      optional   Default: false. Include time series data.
page               number    optional   Page number for pagination (default: 1)
page_size          number    optional   Results per page (default: 50, max: 1000)
```

**Response** (200 OK):

```json
{
  "data": {
    "summary": {
      "total_evaluations": 125840,
      "total_fraud_cases": 3175,
      "total_legitimate_cases": 122665,
      "fraud_prevalence_rate": 2.52,
      "overall_metrics": {
        "tpr": 94.3,
        "fpr": 1.8,
        "precision": 87.2,
        "f1_score": 90.6,
        "f2_score": 92.7,
        "auc_roc": 0.973,
        "auc_pr": 0.891
      },
      "confidence_stats": {
        "mean": 78.4,
        "median": 82.0,
        "p50": 82.0,
        "p75": 91.2,
        "p90": 96.5,
        "p95": 98.1,
        "p99": 99.3
      }
    },
    "performance_by_group": [
      {
        "group_key": "expiry_date_edits",
        "group_label": "Expiry Date Edits",
        "total_cases": 8450,
        "true_positives": 420,
        "false_positives": 152,
        "false_negatives": 28,
        "true_negatives": 7850,
        "metrics": {
          "tpr": 93.75,
          "fpr": 1.90,
          "precision": 73.43,
          "f1_score": 82.35,
          "f2_score": 87.12,
          "auc_roc": 0.965,
          "auc_pr": 0.842
        },
        "confidence_stats": {
          "mean": 78.4,
          "median": 82.0
        },
        "trend_7day_change_percent": {
          "tpr": -1.2,
          "fpr": 0.3,
          "precision": -0.8
        }
      }
    ],
    "confidence_distribution": {
      "bins": [
        {"range": "0-10", "tp_count": 5, "fp_count": 2, "fn_count": 3, "tn_count": 50},
        {"range": "10-20", "tp_count": 12, "fp_count": 8, "fn_count": 5, "tn_count": 120},
        {"range": "20-30", "tp_count": 28, "fp_count": 15, "fn_count": 7, "tn_count": 210}
        // ... bins 30-100
      ]
    },
    "trends": [
      {
        "date": "2025-01-15",
        "total_evaluations": 4250,
        "metrics": {
          "tpr": 94.1,
          "fpr": 1.9,
          "precision": 86.8,
          "f1_score": 90.3
        }
      }
      // ... more daily data points
    ]
  },
  "metadata": {
    "config_version": "2.3.1",
    "model_version": "detection_v4.2.0",
    "query_execution_time_ms": 487,
    "cache_hit": false,
    "filters_applied": {
      "workflows": ["kyc_onboarding"],
      "fraud_patterns": ["expiry_date_edits"],
      "date_range": "2025-01-01 to 2025-01-31",
      "confidence_threshold": 50
    },
    "pagination": {
      "page": 1,
      "page_size": 50,
      "total_pages": 3,
      "total_records": 142
    },
    "generated_at": "2025-01-31T14:35:22Z"
  }
}
```

**Error Responses**:

```json
// 400 Bad Request - Invalid Parameters
{
  "error": {
    "code": "EVAL_002",
    "message": "Invalid date range: end_date must be after start_date and range cannot exceed 2 years",
    "details": {
      "start_date": "2025-01-31",
      "end_date": "2023-01-01",
      "max_range_days": 730
    },
    "remediation": "Adjust date range to be valid and within 2-year maximum span"
  }
}

// 401 Unauthorized - Invalid or Missing Token
{
  "error": {
    "code": "AUTH_001",
    "message": "Authentication required: Invalid or missing access token",
    "remediation": "Include valid Bearer token in Authorization header"
  }
}

// 403 Forbidden - Insufficient Permissions
{
  "error": {
    "code": "EVAL_003",
    "message": "Unauthorized workflow access: User does not have permission for workflow 'high_risk_transaction'",
    "details": {
      "user_role": "fraud_analyst",
      "allowed_workflows": ["kyc_onboarding", "age_verification"],
      "requested_workflow": "high_risk_transaction"
    },
    "remediation": "Request access from Risk Manager or filter to allowed workflows"
  }
}

// 429 Too Many Requests - Rate Limit Exceeded
{
  "error": {
    "code": "RATE_001",
    "message": "Rate limit exceeded: 100 requests per minute",
    "details": {
      "retry_after_seconds": 42
    },
    "remediation": "Wait 42 seconds before retrying or reduce request frequency"
  }
}

// 504 Gateway Timeout - Query Timeout
{
  "error": {
    "code": "EVAL_004",
    "message": "Query timeout: Request exceeded 30 second limit",
    "details": {
      "execution_time_ms": 30124,
      "timeout_limit_ms": 30000
    },
    "remediation": "Narrow date range, apply more specific filters, or reduce page_size"
  }
}

// 422 Unprocessable Entity - Insufficient Data
{
  "error": {
    "code": "EVAL_005",
    "message": "Insufficient data for metrics calculation: Minimum 30 samples required",
    "details": {
      "total_samples": 12,
      "minimum_required": 30
    },
    "remediation": "Expand date range or remove filters to include more data"
  }
}
```

**Error Codes Reference**:
- `EVAL_001`: Invalid tenant_id
- `EVAL_002`: Invalid date range (end before start, exceeds max 2-year span)
- `EVAL_003`: Unauthorized workflow access (RBAC violation)
- `EVAL_004`: Query timeout (>30 seconds execution time)
- `EVAL_005`: Insufficient data (<30 samples for statistical validity)
- `EVAL_006`: Invalid fraud_pattern ID
- `EVAL_007`: Invalid document_type ID
- `EVAL_008`: Invalid confidence_threshold (must be 0-100)
- `EVAL_009`: Invalid pagination parameters (page < 1 or page_size > 1000)

## Database Schema

### Table: performance_metrics_hourly

Stores hourly aggregated performance metrics for adversarial evaluation.

```sql
CREATE TABLE performance_metrics_hourly (
  id BIGSERIAL PRIMARY KEY,
  tenant_id VARCHAR(50) NOT NULL,
  workflow_id VARCHAR(100) NOT NULL,
  fraud_pattern VARCHAR(100) NOT NULL,
  document_type VARCHAR(50),
  issuing_country VARCHAR(3), -- ISO 3166-1 alpha-3
  hour_timestamp TIMESTAMPTZ NOT NULL,
  
  -- Volume metrics
  total_evaluations INT NOT NULL CHECK (total_evaluations >= 0),
  total_fraud_cases INT NOT NULL CHECK (total_fraud_cases >= 0),
  total_legitimate_cases INT NOT NULL CHECK (total_legitimate_cases >= 0),
  
  -- Confusion matrix
  true_positives INT NOT NULL CHECK (true_positives >= 0),
  false_positives INT NOT NULL CHECK (false_positives >= 0),
  false_negatives INT NOT NULL CHECK (false_negatives >= 0),
  true_negatives INT NOT NULL CHECK (true_negatives >= 0),
  
  -- Confidence score statistics
  confidence_sum DECIMAL(15,2) NOT NULL,
  confidence_squared_sum DECIMAL(20,2) NOT NULL, -- For variance calculation
  confidence_distribution JSONB, -- {bins: [{range: "0-10", tp: 5, fp: 2, fn: 1, tn: 20}, ...]}
  
  -- Versioning and metadata
  config_version VARCHAR(20) NOT NULL,
  model_version VARCHAR(50) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT valid_confusion_matrix CHECK (
    true_positives + false_positives + false_negatives + true_negatives = total_evaluations
  ),
  CONSTRAINT valid_fraud_legitimate_split CHECK (
    total_fraud_cases + total_legitimate_cases = total_evaluations
  )
) PARTITION BY RANGE (hour_timestamp);

-- Indexes
CREATE INDEX idx_perf_hourly_tenant_workflow_pattern 
  ON performance_metrics_hourly (tenant_id, workflow_id, fraud_pattern, hour_timestamp DESC);
CREATE INDEX idx_perf_hourly_timestamp 
  ON performance_metrics_hourly (hour_timestamp DESC);
CREATE INDEX idx_perf_hourly_document_type 
  ON performance_metrics_hourly (tenant_id, document_type, hour_timestamp DESC);
CREATE INDEX idx_perf_hourly_country 
  ON performance_metrics_hourly (tenant_id, issuing_country, hour_timestamp DESC);

-- Row-level security
ALTER TABLE performance_metrics_hourly ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON performance_metrics_hourly
  FOR SELECT
  USING (tenant_id = current_setting('app.current_tenant_id')::VARCHAR);

-- Monthly partitions (example for January 2025)
CREATE TABLE performance_metrics_hourly_2025_01 PARTITION OF performance_metrics_hourly
  FOR VALUES FROM ('2025-01-01 00:00:00+00') TO ('2025-02-01 00:00:00+00');
```

### Table: performance_metrics_daily

Stores daily rollups for faster querying of long time ranges.

```sql
CREATE TABLE performance_metrics_daily (
  id BIGSERIAL PRIMARY KEY,
  tenant_id VARCHAR(50) NOT NULL,
  workflow_id VARCHAR(100) NOT NULL,
  fraud_pattern VARCHAR(100) NOT NULL,
  document_type VARCHAR(50),
  issuing_country VARCHAR(3),
  day_date DATE NOT NULL,
  
  -- Aggregated metrics (same structure as hourly)
  total_evaluations INT NOT NULL,
  total_fraud_cases INT NOT NULL,
  total_legitimate_cases INT NOT NULL,
  true_positives INT NOT NULL,
  false_positives INT NOT NULL,
  false_negatives INT NOT NULL,
  true_negatives INT NOT NULL,
  confidence_sum DECIMAL(15,2) NOT NULL,
  confidence_squared_sum DECIMAL(20,2) NOT NULL,
  confidence_distribution JSONB,
  
  -- Pre-calculated metrics (denormalized for performance)
  tpr DECIMAL(5,2), -- True Positive Rate percentage
  fpr DECIMAL(5,2), -- False Positive Rate percentage
  precision_score DECIMAL(5,2),
  f1_score DECIMAL(5,2),
  f2_score DECIMAL(5,2),
  mean_confidence DECIMAL(5,2),
  median_confidence DECIMAL(5,2),
  
  config_version VARCHAR(20) NOT NULL,
  model_version VARCHAR(50) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE (tenant_id, workflow_id, fraud_pattern, document_type, issuing_country, day_date)
) PARTITION BY RANGE (day_date);

CREATE INDEX idx_perf_daily_tenant_workflow 
  ON performance_metrics_daily (tenant_id, workflow_id, day_date DESC);
```

### Table: alert_rules

Stores user-configured alert rules for performance monitoring.

```sql
CREATE TABLE alert_rules (
  id BIGSERIAL PRIMARY KEY,
  tenant_id VARCHAR(50) NOT NULL,
  rule_name VARCHAR(200) NOT NULL,
  description TEXT,
  rule_type VARCHAR(50) NOT NULL CHECK (rule_type IN (
    'performance_degradation', 
    'fpr_spike', 
    'volume_anomaly', 
    'new_attack_pattern',
    'confidence_drift'
  )),
  
  -- Scope filters (JSONB for flexibility)
  workflow_ids VARCHAR(100)[], -- NULL means "all workflows"
  fraud_patterns VARCHAR(100)[], -- NULL means "all patterns"
  document_types VARCHAR(50)[],
  
  -- Threshold configuration (JSONB for rule-specific parameters)
  threshold_config JSONB NOT NULL,
  /* Example threshold_config structures:
     Performance degradation: {"metric": "tpr", "operator": "<", "value": 90, "duration_hours": 24}
     FPR spike: {"metric": "fpr", "operator": ">", "value": 5, "duration_hours": 1}
     Volume anomaly: {"metric": "total_evaluations", "statistical_threshold": "3_sigma", "baseline_days": 30}
  */
  
  -- Notification configuration
  notification_channels JSONB NOT NULL,
  /* Example: [
       {"type": "email", "addresses": ["risk@example.com", "ops@example.com"]},
       {"type": "slack", "webhook_url": "https://hooks.slack.com/..."},
       {"type": "pagerduty", "service_key": "abc123"}
     ]
  */
  
  is_active BOOLEAN DEFAULT TRUE,
  created_by VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(100),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_rule_name_per_tenant UNIQUE (tenant_id, rule_name)
);

CREATE INDEX idx_alert_rules_tenant_active 
  ON alert_rules (tenant_id, is_active);
```

### Table: alert_history

Stores historical record of triggered alerts.

```sql
CREATE TABLE alert_history (
  id BIGSERIAL PRIMARY KEY,
  alert_rule_id BIGINT NOT NULL REFERENCES alert_rules(id) ON DELETE CASCADE,
  tenant_id VARCHAR(50) NOT NULL,
  
  triggered_at TIMESTAMPTZ NOT NULL,
  metric_name VARCHAR(50) NOT NULL,
  metric_value DECIMAL(10,2) NOT NULL,
  threshold_value DECIMAL(10,2) NOT NULL,
  
  -- Context about what triggered the alert
  context JSONB NOT NULL,
  /* Example: {
       "workflow": "kyc_onboarding",
       "fraud_pattern": "expiry_date_edits",
       "affected_period_start": "2025-01-30T14:00:00Z",
       "affected_period_end": "2025-01-31T14:00:00Z",
       "case_ids_sample": ["case_123", "case_456", "case_789"],
       "missed_fraud_count": 28
     }
  */
  
  notification_sent BOOLEAN DEFAULT FALSE,
  notification_sent_at TIMESTAMPTZ,
  notification_channels_used JSONB, -- ["email", "slack"]
  
  acknowledged_by VARCHAR(100),
  acknowledged_at TIMESTAMPTZ,
  acknowledgement_note TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
) PARTITION BY RANGE (triggered_at);

CREATE INDEX idx_alert_history_tenant_triggered 
  ON alert_history (tenant_id, triggered_at DESC);
CREATE INDEX idx_alert_history_rule 
  ON alert_history (alert_rule_id, triggered_at DESC);
CREATE INDEX idx_alert_history_unacknowledged 
  ON alert_history (tenant_id, triggered_at DESC) 
  WHERE acknowledged_by IS NULL;
```

## Acceptance Criteria

### Functional Acceptance Criteria

**AC-1: Metrics Calculation Accuracy**
- **Given** a dataset with known confusion matrix values (TP=950, FP=50, FN=100, TN=9900)
- **When** the system calculates performance metrics
- **Then** the following metrics must be accurate to 2 decimal places:
  - TPR = 90.48% (950 / 1050)
  - FPR = 0.50% (50 / 9950)
  - Precision = 95.00% (950 / 1000)
  - F1 Score = 92.68%
  - F2 Score = 91.35%

**AC-2: Multi-Dimensional Filtering**
- **Given** a user applies filters for Workflow="KYC Onboarding" AND Fraud Pattern="Expiry Date Edits"
- **When** the dashboard re-renders
- **Then** all tables, charts, and KPI cards display data filtered to only KYC Onboarding + Expiry Date Edits cases
- **And** the active filters section shows pills for both filters
- **And** the URL updates to include filter parameters for sharing/bookmarking

**AC-3: Drill-Down Navigation**
- **Given** a user clicks on a fraud pattern row in the performance table
- **When** the drill-down action is triggered
- **Then** the system navigates to a case list view filtered to that fraud pattern
- **And** the case list displays the first 50 cases with pagination
- **And** each case shows thumbnail, labels, confidence, and link to full details

**AC-4: Real-Time Filter Application**
- **Given** a user adjusts the confidence threshold slider from 50 to 80
- **When** the slider value changes
- **Then** all metrics recalculate based on the new threshold within 1 second
- **And** TP/FP/FN/TN counts update to reflect cases above/below new threshold
- **And** charts and visualizations update accordingly

**AC-5: Export Functionality**
- **Given** a user clicks "Export CSV" with 3,482 rows in the current filtered view
- **When** the export is generated
- **Then** a CSV file downloads within 5 seconds
- **And** the CSV contains all 3,482 rows with correct data
- **And** the CSV includes headers and is UTF-8 encoded with BOM

**AC-6: Scheduled Report Generation**
- **Given** it is Monday at 9:00 AM (tenant timezone)
- **When** the weekly report job executes
- **Then** a PDF report is generated with past 7 days of data
- **And** the PDF contains all required sections (summary, workflows, patterns, trends, alerts)
- **And** the PDF is emailed to all addresses in the distribution list
- **And** the report is saved to the tenant document library

**AC-7: Alert Rule Triggering**
- **Given** an alert rule configured with TPR < 90% for Expiry Date Edits, sustained for 24 hours
- **When** the hourly evaluation job runs and TPR has been 87% for the past 24 hours
- **Then** an alert is triggered and logged in alert_history table
- **And** email notification is sent to configured recipients
- **And** Slack notification is sent to configured webhook
- **And** the alert includes context (workflow, pattern, metric value, affected period)

**AC-8: RBAC Permission Enforcement**
- **Given** a user with role "Fraud Analyst" assigned to only "KYC Onboarding" workflow
- **When** the user attempts to view data for "High-Risk Transaction" workflow
- **Then** the API returns 403 Forbidden error with code EVAL_003
- **And** the UI does not display "High-Risk Transaction" in the workflow selector dropdown
- **And** an audit log entry is created recording the unauthorized access attempt

### Data Quality Acceptance Criteria

**AC-9: Metric Determinism**
- **Given** the same input dataset with config_version "2.3.1" and model_version "detection_v4.2.0"
- **When** metrics are calculated twice
- **Then** all metric values must be identical across both calculations (bitwise deterministic)

**AC-10: Hourly Aggregation Completeness**
- **Given** the hourly aggregation job runs at 01:05 (5 minutes after hour boundary)
- **When** the job processes the previous hour's data (00:00-01:00)
- **Then** the aggregation must complete within 5 minutes (by 01:10)
- **And** the sum of all hourly records for a day must equal the daily rollup record
- **And** no evaluations are double-counted or missed

**AC-11: Confidence Distribution Accuracy**
- **Given** a dataset with 1,000 cases distributed across confidence bins
- **When** the confidence distribution histogram is calculated
- **Then** the sum of all bin counts (TP + FP + FN + TN across all bins) must equal 1,000
- **And** each case must be in exactly one bin based on its confidence score

### Performance Acceptance Criteria

**AC-12: Dashboard Load Time**
- **Given** a user with default 30-day date range view
- **When** the dashboard initially loads
- **Then** the page must be fully rendered and interactive within 2 seconds (95th percentile)
- **And** all KPI cards, tables, and charts must display data (no empty states due to slow loading)

**AC-13: Filter Application Latency**
- **Given** a user applies a new filter (e.g., selects "Expiry Date Edits" fraud pattern)
- **When** the "Apply Filters" button is clicked
- **Then** the dashboard must update with filtered data within 1 second (95th percentile)
- **And** the UI shows a loading indicator during the update

**AC-14: Concurrent User Support**
- **Given** 50 concurrent users viewing dashboards simultaneously
- **When** all users perform typical actions (load dashboard, apply filters, drill down)
- **Then** the median response time must remain <1.5 seconds
- **And** the 95th percentile response time must remain <3 seconds
- **And** no requests fail due to connection pool exhaustion

**AC-15: Export Generation Time**
- **Given** a user requests a CSV export of 10,000 rows
- **When** the export is generated
- **Then** the file must be ready for download within 5 seconds
- **And** the file size must be reasonable (<10 MB) with proper compression

### Security & Compliance Acceptance Criteria

**AC-16: Tenant Data Isolation**
- **Given** two tenants (Tenant A and Tenant B) with data in the same database
- **When** Tenant A user makes API requests with manipulated tenant_id parameter attempting to access Tenant B data
- **Then** the request must be rejected with 403 Forbidden error
- **And** row-level security policies must prevent data leakage at the database layer
- **And** an audit log entry must be created for the attempted violation

**AC-17: PII Redaction in Case Examples**
- **Given** a case example panel displaying fraud case thumbnails
- **When** the thumbnails are rendered
- **Then** all faces must be blurred (Gaussian blur, radius ≥20px)
- **And** all text fields containing PII (names, addresses, ID numbers) must be masked (e.g., "John Doe" → "J*** D**")
- **And** no raw, unredacted images are accessible via browser dev tools or network inspection

**AC-18: Audit Trail for Sensitive Actions**
- **Given** a user performs a sensitive action (configure alert, export large dataset, modify dashboard settings)
- **When** the action completes
- **Then** an audit log entry must be created with:
  - User ID
  - Action type
  - Timestamp (UTC)
  - Resource affected (e.g., alert_rule_id, export scope)
  - Result (success/failure)
  - IP address and User-Agent
- **And** audit logs must be immutable (append-only, no updates or deletes)

**AC-19: Config Version Tracking**
- **Given** any API response or exported data
- **When** the data is generated
- **Then** the response/export must include `config_version` and `model_version` fields
- **And** these versions must match the versions used during metric calculation
- **And** version changes must trigger re-calculation of affected metrics

### Error Handling Acceptance Criteria

**AC-20: Graceful Degradation for Low Sample Size**
- **Given** a filter combination resulting in only 12 cases (below 30-sample minimum)
- **When** the dashboard attempts to calculate metrics
- **Then** the UI must display a warning banner: "Insufficient data (12 cases). Metrics may be unreliable. Minimum 30 cases recommended."
- **And** metrics must still be displayed with reduced precision or "N/A" for statistically invalid metrics
- **And** the API response must include a warning in the metadata section

**AC-21: Query Timeout Handling**
- **Given** a complex query that exceeds the 30-second timeout limit
- **When** the query times out
- **Then** the API must return 504 Gateway Timeout with error code EVAL_004
- **And** the error message must include remediation guidance: "Narrow date range or apply more specific filters"
- **And** the partial results computed before timeout must NOT be returned (avoid inconsistent data)

**AC-22: Invalid Filter Combination**
- **Given** a user applies filters that result in zero matching cases
- **When** the dashboard attempts to load data
- **Then** the UI must display an empty state message: "No data found for selected filters. Try adjusting your filter criteria."
- **And** the empty state must include suggestions (e.g., "Try expanding the date range or removing some filters")
- **And** no error is thrown (zero results is valid, not an error)

## Technical Tasks

### Backend Development (8 tasks)

- [ ] **BACKEND-1**: Design and implement database schema (performance_metrics_hourly, performance_metrics_daily, alert_rules, alert_history) with partitioning, indexes, and row-level security policies **(Size: S, 3 days)**

- [ ] **BACKEND-2**: Build hourly aggregation job (cron: 0 5 * * * = every hour at 5 minutes past) using SQL window functions and UPSERT logic to populate performance_metrics_hourly from raw evaluation data **(Size: M, 5 days)**

- [ ] **BACKEND-3**: Build daily and monthly rollup jobs to aggregate hourly data into performance_metrics_daily and performance_metrics_monthly tables **(Size: S, 2 days)**

- [ ] **BACKEND-4**: Implement metrics calculation engine (TPR, FPR, Precision, F1, F2, AUC-ROC, AUC-PR) with confidence interval calculations using Wilson score interval **(Size: M, 5 days)**

- [ ] **BACKEND-5**: Create GET /api/v1/adversarial-evaluation/performance endpoint with request validation, multi-dimensional filtering logic (SQL query builder), pagination, and RBAC enforcement **(Size: M, 6 days)**

- [ ] **BACKEND-6**: Implement alert evaluation job (runs every 5 minutes, checks all active alert rules, triggers notifications for threshold breaches) with notification dispatch to email/Slack/PagerDuty **(Size: M, 5 days)**

- [ ] **BACKEND-7**: Implement export functionality (CSV, PDF, Excel, PNG/SVG charts) with async generation for large exports (email download link when ready) **(Size: M, 5 days)**

- [ ] **BACKEND-8**: Implement scheduled report generation (weekly, monthly) with PDF/PowerPoint templating, chart embedding, and email distribution **(Size: M, 6 days)**

### Frontend Development (7 tasks)

- [ ] **FRONTEND-1**: Build dashboard layout (header, KPI cards, filter panel, main content area) with responsive grid using React + Tailwind CSS **(Size: S, 3 days)**

- [ ] **FRONTEND-2**: Build filter panel component with multi-select dropdowns, date range picker, confidence threshold slider, and filter preset save/load functionality **(Size: M, 4 days)**

- [ ] **FRONTEND-3**: Build performance table component with sortable columns, expandable rows for subcategories, pagination, drill-down navigation, and CSV export **(Size: M, 5 days)**

- [ ] **FRONTEND-4**: Integrate charting library (Recharts or Chart.js) and build chart components: workflow bar chart, fraud pattern heatmap, confidence histogram, trend line chart **(Size: M, 6 days)**

- [ ] **FRONTEND-5**: Build case examples panel (expandable drawer) with thumbnail grid, filter tabs (TP/FP/FN/TN), and case detail modal **(Size: S, 3 days)**

- [ ] **FRONTEND-6**: Build alert rule configuration UI: rule builder form, alert rules table, alert history log, test alert functionality **(Size: M, 5 days)**

- [ ] **FRONTEND-7**: Implement RBAC UI logic: hide/disable elements based on user role, show permission denied messages, handle 403 errors gracefully **(Size: S, 2 days)**

### Infrastructure & DevOps (5 tasks)

- [ ] **INFRA-1**: Set up TimescaleDB (PostgreSQL + TimescaleDB extension) with partitioning strategy, configure monthly partition auto-creation, set up retention policies **(Size: S, 2 days)**

- [ ] **INFRA-2**: Set up Redis cache cluster for query result caching, configure TTL policies (60s for summary metrics, 300s for detailed breakdowns), implement cache warming cron job **(Size: S, 2 days)**

- [ ] **INFRA-3**: Configure database read replicas (2x) for query load distribution, set up connection pooling (PgBouncer with 50 connections), monitor replication lag **(Size: S, 3 days)**

- [ ] **INFRA-4**: Set up monitoring and alerting: Prometheus metrics for API latency/error rates, Grafana dashboards for query performance, PagerDuty integration for critical alerts **(Size: S, 3 days)**

- [ ] **INFRA-5**: Implement structured logging with correlation IDs (request_id, tenant_id, user_id) using structured JSON logs, integrate with log aggregation (e.g., Elasticsearch, Datadog) **(Size: S, 2 days)**

### Testing & QA (4 tasks)

- [ ] **TEST-1**: Write unit tests for metrics calculation engine: edge cases (zero TP, zero FP, zero samples), boundary values (confidence 0/100), determinism tests **(Size: M, 4 days)**

- [ ] **TEST-2**: Write integration tests for API endpoint: test all filter combinations, pagination, error responses (400/401/403/504), RBAC enforcement **(Size: M, 5 days)**

- [ ] **TEST-3**: Write UI component tests (React Testing Library): filter interactions, chart rendering, drill-down navigation, export functionality **(Size: M, 4 days)**

- [ ] **TEST-4**: Perform load testing: simulate 50+ concurrent users, 1000+ req/min, measure p95 latency, identify bottlenecks, optimize query performance **(Size: S, 3 days)**

**Total Estimated Effort**: 24 tasks, ~90 developer-days (~3-4 months with 2-3 engineers)

## Implementation Notes

### Architecture Decisions

**Decision 1: TimescaleDB for Time-Series Data**
- **Rationale**: TimescaleDB provides automatic partitioning, compression, and optimized time-series queries while maintaining full PostgreSQL compatibility
- **Alternative Considered**: InfluxDB (rejected due to limited SQL support and complex migration from existing PostgreSQL infrastructure)
- **Trade-offs**: Requires PostgreSQL extension installation, adds operational complexity vs. vanilla PostgreSQL

**Decision 2: Pre-Aggregation at Hourly Granularity**
- **Rationale**: Raw evaluation data is too large to query on-demand (100M+ rows/month), hourly pre-aggregation reduces query time from minutes to seconds
- **Trade-offs**: Slight data freshness lag (up to 1 hour), additional storage cost (~20% of raw data size), aggregation job complexity

**Decision 3: Redis Caching with Short TTL**
- **Rationale**: Frequently accessed metrics (default 30-day view) benefit from caching, but TTL must be short (60s) to ensure data freshness
- **Trade-offs**: Cache warming overhead, Redis infrastructure cost, risk of serving stale data if TTL misconfigured

**Decision 4: Client-Side Filtering for Small Result Sets**
- **Rationale**: For result sets <1000 rows, filtering is faster client-side (no API round-trip), improves UX responsiveness
- **Implementation**: API returns full dataset (up to 1000 rows), client-side JavaScript applies filters/sorting
- **Trade-offs**: Larger initial payload size, requires careful memory management in browser

### Performance Optimization Strategies

**Optimization 1: Materialized Views for Common Queries**
- Create materialized views for frequently accessed aggregations (e.g., workflow-level summaries, daily fraud prevalence rates)
- Refresh materialized views every 6 hours via cron job
- Estimated speedup: 10-20x faster for common dashboard views

**Optimization 2: Partial Indexes on High-Cardinality Columns**
- Create partial indexes for frequent filter combinations (e.g., `WHERE fraud_pattern = 'expiry_date_edits'`)
- Reduces index size and improves query planning
- Monitor index usage via pg_stat_user_indexes and drop unused indexes

**Optimization 3: Query Result Pagination with Cursor-Based Pagination**
- Use cursor-based pagination instead of offset-based for large result sets (>10k rows)
- Cursor format: `cursor = base64_encode(json_encode({last_id: 12345, last_timestamp: '2025-01-31T14:00:00Z'}))`
- Prevents performance degradation as user navigates to later pages

**Optimization 4: Database Connection Pooling**
- Use PgBouncer with transaction-level pooling (50 connections)
- Configure application to use smaller connection pool size (10 connections) and rely on PgBouncer for multiplexing
- Monitor connection pool saturation and adjust sizing based on load

### Data Quality Assurance

**Assurance 1: Confusion Matrix Validation**
- Add CHECK constraint: `TP + FP + FN + TN = total_evaluations`
- Reject any aggregation job output that fails this constraint
- Log validation failures for debugging and data pipeline monitoring

**Assurance 2: Backfill Job Idempotency**
- Use UPSERT (INSERT ... ON CONFLICT DO UPDATE) for all aggregation writes
- Include unique constraint on (tenant_id, workflow_id, fraud_pattern, hour_timestamp)
- Ensures backfill jobs can be safely re-run without duplicate data

**Assurance 3: Anomaly Detection on Aggregated Metrics**
- Run daily job to detect anomalies in aggregated data (e.g., TPR suddenly drops to 0%, total_evaluations = 0)
- Alert on-call engineer if anomalies detected (likely data pipeline issue)
- Pause dependent jobs (e.g., report generation) until anomalies resolved

### Future Enhancements (Post-MVP)

**Enhancement 1: Multi-Tenant Benchmarking**
- Allow tenants to opt-in to anonymized performance benchmarking
- Display percentile rankings: "Your TPR (94.3%) is at 75th percentile across all tenants"
- Requires privacy-preserving aggregation and tenant consent management

**Enhancement 2: Predictive Alerting with ML**
- Train ML model to predict metric degradation 24-48 hours in advance
- Alert on predicted threshold breaches, not just current breaches
- Requires historical time-series data and anomaly detection model (ARIMA, Prophet, or LSTM)

**Enhancement 3: Custom Metric Definitions**
- Allow risk managers to define custom weighted F-scores (user-defined beta parameter)
- Support custom composite metrics (e.g., weighted combination of TPR and FPR based on business cost)

**Enhancement 4: External BI Tool Integration**
- Provide JDBC/ODBC connector for direct database access (read-only replicas)
- Publish dbt models for Tableau, Looker, Power BI integration
- Maintain semantic layer (metric definitions, business glossary)

**Enhancement 5: Mobile-Responsive Dashboard**
- Build mobile app (React Native or PWA) for on-the-go dashboard access
- Simplified mobile UI focused on KPI cards and high-level trends
- Push notifications for critical alerts

## Related Stories

**Blocks**:
- US-2 (Evaluation Lineage Documentation): Depends on performance data and metrics exposed by this story
- US-4 (Monitor Reliability and Performance): Alert configuration depends on metrics infrastructure built here

**Blocked By**:
- None (foundational story for adversarial evaluation feature)

**Related**:
- US-3 (Configure Feature Settings Per Tenant): Tenant configuration affects which workflows/patterns are available in dashboard filters
- US-5 (Enforce Audit and Access Controls): RBAC and audit logging requirements overlap with this story
- Evidence Reporting Feature: Uses same underlying metrics and data models
- Analyst Review Console: Drill-down links navigate to case review UI in Analyst Console
- Model Training Feature: Performance metrics inform model retraining priorities

## Definition of Done

- [ ] Code reviewed and approved by 2+ senior engineers
- [ ] All unit tests passing with >90% code coverage (backend), >85% code coverage (frontend)
- [ ] All integration tests passing (API endpoint, database aggregation jobs)
- [ ] All acceptance criteria met and verified by QA team
- [ ] API documentation published (OpenAPI 3.0 spec in Swagger UI)
- [ ] Database migration scripts tested in staging environment
- [ ] Performance testing completed: 50+ concurrent users, p95 latency <2s for dashboard load
- [ ] Load testing completed: 1000+ req/min sustained for 30 minutes with <1% error rate
- [ ] Security review completed: RBAC enforcement verified, no cross-tenant data leaks, PII redaction validated
- [ ] Accessibility audit passed: WCAG 2.1 Level AA compliance (keyboard navigation, ARIA labels, color contrast)
- [ ] User acceptance testing completed: 2+ risk managers from pilot customers validated dashboard UX
- [ ] Monitoring dashboards created in Grafana: API latency, error rates, cache hit rate, database query performance
- [ ] Runbook documented for on-call engineers: alert response procedures, troubleshooting guide, escalation paths
- [ ] Feature flag created and tested: `enable_adversarial_eval_dashboard_v1` with gradual rollout plan
- [ ] Beta launch completed: Feature enabled for 3 pilot tenants, feedback collected, critical bugs fixed
- [ ] Documentation published: User guide, API reference, admin configuration guide
- [ ] Training materials created: Video walkthrough, screenshot-based tutorial, FAQ
