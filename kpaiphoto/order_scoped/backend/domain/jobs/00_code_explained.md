# backend/domain/jobs/

In-process queue + worker thread (dev baseline).

This satisfies the milestone "async lifecycle works" without adding external dependencies.
Replace with a real queue (SQS/RQ/Celery) later without changing API shapes.

