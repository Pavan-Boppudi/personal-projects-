# backend/domain/rules_engine/

Deterministic rule evaluator runtime.

Conventions:
- Rules live in `backend/domain/rules/` (one folder per rule).
- Each rule exposes `RULE_ID`, `CATEGORY`, `RELIABILITY_CLASS`, and `evaluate(signals)`.
- Engine output is stable (sorted by rule_id).

