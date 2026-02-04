from __future__ import annotations

import os
import random
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps


REPO_ROOT = Path(__file__).resolve().parents[5]
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp"}


def _iter_images(root: Path):
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def _source_images() -> list[Path]:
    sources = []
    cashbowman_real = (
        REPO_ROOT
        / "image_datasets"
        / "datasets"
        / "cashbowman"
        / "ai-generated-images-vs-real-images"
        / "versions"
        / "1"
        / "RealArt"
        / "RealArt"
    )
    casia_au = REPO_ROOT / "image_datasets" / "datasets" / "casia-dataset" / "casia" / "CASIA2" / "Au"
    for root in (cashbowman_real, casia_au):
        if root.exists():
            sources.extend(list(_iter_images(root)))
    return sources


def _random_quad(w: int, h: int) -> tuple[float, float, float, float, float, float, float, float]:
    dx = w * 0.06
    dy = h * 0.06
    return (
        random.uniform(0, dx),
        random.uniform(0, dy),
        random.uniform(w - dx, w),
        random.uniform(0, dy),
        random.uniform(w - dx, w),
        random.uniform(h - dy, h),
        random.uniform(0, dx),
        random.uniform(h - dy, h),
    )


def _recapture_effect(image: Image.Image) -> Image.Image:
    img = image.convert("RGB")
    w, h = img.size

    quad = _random_quad(w, h)
    img = img.transform((w, h), Image.QUAD, quad, resample=Image.BICUBIC)

    if min(w, h) > 400:
        down = img.resize((int(w * 0.9), int(h * 0.9)), Image.BILINEAR)
        img = down.resize((w, h), Image.BILINEAR)

    img = img.filter(ImageFilter.GaussianBlur(radius=random.uniform(0.4, 1.2)))

    brightness = ImageEnhance.Brightness(img)
    img = brightness.enhance(random.uniform(0.9, 1.08))
    contrast = ImageEnhance.Contrast(img)
    img = contrast.enhance(random.uniform(0.9, 1.12))

    noise = Image.effect_noise((w, h), random.uniform(6, 18))
    noise = ImageOps.colorize(noise, black="black", white="white").convert("RGB")
    img = Image.blend(img, noise, alpha=random.uniform(0.03, 0.07))

    if random.random() < 0.5:
        img = img.filter(ImageFilter.UnsharpMask(radius=1.0, percent=80, threshold=3))

    return img


def main() -> None:
    random.seed(42)
    sources = _source_images()
    if not sources:
        raise SystemExit("No source images found for synthetic dataset generation.")

    out_root = REPO_ROOT / "image_datasets" / "synthetic" / "photo_of_photo" / "v1"
    original_dir = out_root / "original"
    recaptured_dir = out_root / "recaptured"
    original_dir.mkdir(parents=True, exist_ok=True)
    recaptured_dir.mkdir(parents=True, exist_ok=True)

    max_items = int(os.environ.get("PHOTO_OF_PHOTO_MAX", "600"))
    selected = sources[:max_items]

    for idx, path in enumerate(selected, start=1):
        try:
            img = Image.open(path)
        except Exception:  # noqa: BLE001
            continue

        base = path.stem
        original_path = original_dir / f"{base}.jpg"
        recaptured_path = recaptured_dir / f"{base}_recap.jpg"

        try:
            img.convert("RGB").save(original_path, format="JPEG", quality=92, subsampling=2)
        except Exception:  # noqa: BLE001
            continue

        try:
            recaptured = _recapture_effect(img)
            recaptured.save(recaptured_path, format="JPEG", quality=random.randint(65, 90), subsampling=2)
        except Exception:  # noqa: BLE001
            continue

        if idx % 100 == 0:
            print(f"Processed {idx} images...")

    print(f"Saved synthetic dataset to {out_root}")


if __name__ == "__main__":
    main()
