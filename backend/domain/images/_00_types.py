"""Image types used across the pipeline."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ImageFacts:
    container: str  # jpeg|png|webp|unknown
    width: int | None
    height: int | None

    @property
    def pixels(self) -> int | None:
        if self.width is None or self.height is None:
            return None
        return int(self.width) * int(self.height)

