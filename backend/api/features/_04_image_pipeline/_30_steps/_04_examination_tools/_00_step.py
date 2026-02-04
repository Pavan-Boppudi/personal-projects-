"""Step: recommended forensic tools and quick checks."""

from __future__ import annotations


def examination_tools_step(*, image_bytes: bytes, filename: str, content_type: str | None) -> dict:
    _ = image_bytes, filename, content_type
    return {
        "name": "examination_tools",
        "ok": True,
        "details": {
            "suggested_tools": [
                {
                    "name": "FotoForensics",
                    "use": "ELA + metadata review (best for JPEGs).",
                    "url": "https://fotoforensics.com",
                },
                {
                    "name": "Forensically",
                    "use": "Noise, clone, and resampling tests.",
                    "url": "https://29a.ch/photo-forensics/",
                },
                {
                    "name": "PictureForensics",
                    "use": "Bundled tests for quick triage.",
                    "url": "https://pictureforensics.com",
                },
            ],
            "notes": "These are external references; internal signals are still computed in later steps.",
        },
    }
