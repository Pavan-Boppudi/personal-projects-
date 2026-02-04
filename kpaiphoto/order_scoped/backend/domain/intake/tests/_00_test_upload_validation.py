"""Tests for upload validation."""

from __future__ import annotations

import unittest

from backend.domain.errors._00_api_error import ApiError
from backend.domain.intake._10_upload_validation import validate_upload_bytes


class TestUploadValidation(unittest.TestCase):
    def test_rejects_unknown_container(self) -> None:
        with self.assertRaises(ApiError) as ctx:
            validate_upload_bytes(image_bytes=b"not an image", max_bytes=1000, max_pixels=10_000, max_dimension=100)
        self.assertEqual(ctx.exception.http_status, 415)

