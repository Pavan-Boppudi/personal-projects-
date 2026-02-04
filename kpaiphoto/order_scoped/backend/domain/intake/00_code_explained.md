# backend/domain/intake/

Intake validation and URL ingestion.

This folder owns:
- upload validation (bytes, type sniffing, size, dimensions)
- context JSON validation and bounding
- URL ingestion (https-only default, private IP blocking, bounded redirects, byte/time limits)

