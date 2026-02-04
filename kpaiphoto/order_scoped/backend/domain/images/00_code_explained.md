# backend/domain/images/

Transport-agnostic image helpers:
- Magic-byte sniffing (trust bytes, not declared MIME).
- Dimension parsing for PNG/JPEG/WebP without heavy dependencies.
- Pillow-backed decode helpers for safe metrics + metadata extraction.
- Deterministic, bounded behavior (no unbounded parsing loops).
