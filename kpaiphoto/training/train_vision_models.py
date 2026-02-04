from __future__ import annotations

import argparse
import io
import json
import os
import random
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import numpy as np
import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import precision_recall_fscore_support, roc_auc_score
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
from torchvision import models, transforms


IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}


@dataclass(frozen=True)
class Item:
    path: Path
    label: int


class FileDataset(Dataset):
    def __init__(self, items: list[Item], transform: transforms.Compose) -> None:
        self.items = items
        self.transform = transform

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        item = self.items[idx]
        img = Image.open(item.path).convert("RGB")
        return self.transform(img), int(item.label)


class RandomJpegCompression:
    def __init__(self, min_quality: int = 50, max_quality: int = 95, p: float = 0.3) -> None:
        self.min_quality = min_quality
        self.max_quality = max_quality
        self.p = p

    def __call__(self, img: Image.Image) -> Image.Image:
        if random.random() > self.p:
            return img
        quality = random.randint(self.min_quality, self.max_quality)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=quality)
        buf.seek(0)
        return Image.open(buf).convert("RGB")


def _iter_images(root: Path) -> Iterable[Path]:
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def _add_items(items: list[Item], root: Path, label: int) -> None:
    for path in _iter_images(root):
        items.append(Item(path=path, label=label))


def _shuffle(items: list[Item], seed: int) -> list[Item]:
    rng = random.Random(seed)
    rng.shuffle(items)
    return items


def _stratified_split(items: list[Item], val_ratio: float, test_ratio: float, seed: int) -> tuple[list[Item], list[Item], list[Item]]:
    pos = [i for i in items if i.label == 1]
    neg = [i for i in items if i.label == 0]
    rng = random.Random(seed)
    rng.shuffle(pos)
    rng.shuffle(neg)

    def _split(bucket: list[Item]) -> tuple[list[Item], list[Item], list[Item]]:
        n = len(bucket)
        n_test = int(n * test_ratio)
        n_val = int(n * val_ratio)
        test = bucket[:n_test]
        val = bucket[n_test : n_test + n_val]
        train = bucket[n_test + n_val :]
        return train, val, test

    pos_train, pos_val, pos_test = _split(pos)
    neg_train, neg_val, neg_test = _split(neg)
    return (
        _shuffle(pos_train + neg_train, seed),
        _shuffle(pos_val + neg_val, seed),
        _shuffle(pos_test + neg_test, seed),
    )


def _build_ai_generated(repo_root: Path, seed: int) -> dict:
    items: list[Item] = []
    # cashbowman ai vs real
    cashbowman_root = (
        repo_root
        / "image_datasets"
        / "datasets"
        / "cashbowman"
        / "ai-generated-images-vs-real-images"
        / "versions"
        / "1"
    )
    if cashbowman_root.exists():
        _add_items(items, cashbowman_root / "AiArtData", 1)
        _add_items(items, cashbowman_root / "RealArt", 0)

    # shivamardeshna real vs fake (with train/val/test)
    shiv_root = (
        repo_root
        / "image_datasets"
        / "datasets"
        / "shivamardeshna"
        / "real-and-fake-images-dataset-for-image-forensics"
        / "versions"
        / "1"
    )
    if shiv_root.exists():
        for ds in shiv_root.glob("Data Set*"):
            base = ds / ds.name
            if not base.exists():
                continue
            for split in ("train", "validation", "test"):
                split_root = base / split
                if not split_root.exists():
                    continue
                _add_items(items, split_root / "fake", 1)
                _add_items(items, split_root / "real", 0)

    train, val, test = _stratified_split(items, val_ratio=0.1, test_ratio=0.1, seed=seed)
    return {"items": items, "train": train, "val": val, "test": test}


def _build_ai_edited(repo_root: Path, seed: int) -> dict:
    items: list[Item] = []
    casia_root = repo_root / "image_datasets" / "datasets" / "casia-dataset"
    for name in ("CASIA1", "CASIA2"):
        base = casia_root / name
        if not base.exists():
            base = casia_root / "casia" / name
        if not base.exists():
            continue
        _add_items(items, base / "Tp", 1)
        _add_items(items, base / "Sp", 1)
        _add_items(items, base / "Au", 0)
    train, val, test = _stratified_split(items, val_ratio=0.1, test_ratio=0.1, seed=seed)
    return {"items": items, "train": train, "val": val, "test": test}


def _build_photo_of_photo(repo_root: Path, seed: int) -> dict:
    items: list[Item] = []
    base = repo_root / "image_datasets" / "synthetic" / "photo_of_photo" / "v1"
    if base.exists():
        _add_items(items, base / "recaptured", 1)
        _add_items(items, base / "original", 0)
    train, val, test = _stratified_split(items, val_ratio=0.1, test_ratio=0.1, seed=seed)
    return {"items": items, "train": train, "val": val, "test": test}


def _build_manifest(repo_root: Path, workflow: str, seed: int) -> dict:
    if workflow == "ai_generated":
        return _build_ai_generated(repo_root, seed)
    if workflow == "ai_edited":
        return _build_ai_edited(repo_root, seed)
    if workflow == "photo_of_photo":
        return _build_photo_of_photo(repo_root, seed)
    raise ValueError(f"Unknown workflow: {workflow}")


def _build_transforms(image_size: int) -> tuple[transforms.Compose, transforms.Compose]:
    train_tf = transforms.Compose(
        [
            transforms.RandomResizedCrop(image_size, scale=(0.7, 1.0)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomApply([transforms.ColorJitter(0.2, 0.2, 0.2, 0.1)], p=0.5),
            transforms.RandomGrayscale(p=0.1),
            transforms.GaussianBlur(kernel_size=3, sigma=(0.1, 1.0)),
            RandomJpegCompression(min_quality=55, max_quality=95, p=0.35),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )
    val_tf = transforms.Compose(
        [
            transforms.Resize(image_size + 32),
            transforms.CenterCrop(image_size),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )
    return train_tf, val_tf


def _make_loader(items: list[Item], transform: transforms.Compose, batch_size: int, shuffle: bool) -> DataLoader:
    dataset = FileDataset(items, transform)
    if shuffle:
        labels = np.array([i.label for i in items])
        class_counts = np.bincount(labels, minlength=2).astype("float32")
        class_weights = np.where(class_counts > 0, 1.0 / class_counts, 0.0)
        sample_weights = class_weights[labels]
        sampler = WeightedRandomSampler(sample_weights, num_samples=len(sample_weights), replacement=True)
        return DataLoader(dataset, batch_size=batch_size, sampler=sampler, num_workers=2, pin_memory=True)
    return DataLoader(dataset, batch_size=batch_size, shuffle=False, num_workers=2, pin_memory=True)


def _evaluate(model: nn.Module, loader: DataLoader, device: torch.device) -> dict:
    model.eval()
    logits_list: list[float] = []
    labels_list: list[int] = []
    with torch.no_grad():
        for images, labels in loader:
            images = images.to(device)
            labels = labels.to(device)
            logits = model(images).squeeze(1)
            logits_list.extend(logits.detach().cpu().numpy().tolist())
            labels_list.extend(labels.detach().cpu().numpy().tolist())
    probs = torch.sigmoid(torch.tensor(logits_list)).numpy()
    labels_np = np.array(labels_list)
    preds = (probs >= 0.5).astype(int)
    precision, recall, f1, _ = precision_recall_fscore_support(labels_np, preds, average="binary", zero_division=0)
    auc = roc_auc_score(labels_np, probs) if len(np.unique(labels_np)) > 1 else 0.0
    return {
        "precision": round(float(precision), 4),
        "recall": round(float(recall), 4),
        "f1": round(float(f1), 4),
        "auc": round(float(auc), 4),
    }


def _train_one(
    *,
    workflow: str,
    manifest: dict,
    image_size: int,
    batch_size: int,
    epochs: int,
    lr: float,
    output_dir: Path,
    seed: int,
) -> dict:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    torch.manual_seed(seed)
    np.random.seed(seed)

    train_tf, val_tf = _build_transforms(image_size)
    train_loader = _make_loader(manifest["train"], train_tf, batch_size, shuffle=True)
    val_loader = _make_loader(manifest["val"], val_tf, batch_size, shuffle=False)
    test_loader = _make_loader(manifest["test"], val_tf, batch_size, shuffle=False)

    model = models.efficientnet_v2_s(weights=models.EfficientNet_V2_S_Weights.DEFAULT)
    in_features = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(in_features, 1)
    model = model.to(device)

    pos_count = sum(i.label == 1 for i in manifest["train"])
    neg_count = max(1, sum(i.label == 0 for i in manifest["train"]))
    pos_weight = torch.tensor([neg_count / max(1, pos_count)], device=device)
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, epochs))

    best_f1 = 0.0
    best_state = None

    for epoch in range(1, epochs + 1):
        model.train()
        running_loss = 0.0
        for images, labels in train_loader:
            images = images.to(device)
            labels = labels.to(device).float()
            optimizer.zero_grad()
            logits = model(images).squeeze(1)
            loss = criterion(logits, labels)
            loss.backward()
            optimizer.step()
            running_loss += float(loss.item())
        scheduler.step()

        metrics = _evaluate(model, val_loader, device)
        if metrics["f1"] >= best_f1:
            best_f1 = metrics["f1"]
            best_state = {
                "model": model.state_dict(),
                "epoch": epoch,
                "metrics": metrics,
            }
        print(f"[{workflow}] epoch={epoch} loss={running_loss:.4f} val_f1={metrics['f1']:.4f} val_auc={metrics['auc']:.4f}")

    if best_state is None:
        raise RuntimeError("Training failed to produce a model.")

    model.load_state_dict(best_state["model"])
    test_metrics = _evaluate(model, test_loader, device)

    output_dir.mkdir(parents=True, exist_ok=True)
    pt_path = output_dir / f"{workflow}.pt"
    torch.save(model.state_dict(), pt_path)

    onnx_path = output_dir / f"{workflow}.onnx"
    dummy = torch.randn(1, 3, image_size, image_size, device=device)
    model.eval()
    torch.onnx.export(
        model,
        dummy,
        onnx_path,
        input_names=["input"],
        output_names=["logits"],
        opset_version=17,
        dynamic_axes={"input": {0: "batch"}, "logits": {0: "batch"}},
    )

    meta = {
        "workflow": workflow,
        "architecture": "efficientnet_v2_s",
        "image_size": image_size,
        "mean": [0.485, 0.456, 0.406],
        "std": [0.229, 0.224, 0.225],
    }
    (output_dir / f"{workflow}_meta.json").write_text(json.dumps(meta, indent=2))

    return {
        "workflow": workflow,
        "best_epoch": best_state["epoch"],
        "val_metrics": best_state["metrics"],
        "test_metrics": test_metrics,
        "pos_weight": float(pos_weight.item()),
        "pt_path": str(pt_path),
        "onnx_path": str(onnx_path),
    }


def _save_manifest(output_dir: Path, workflow: str, manifest: dict) -> None:
    def _ser(items: list[Item]) -> list[dict]:
        return [{"path": str(i.path), "label": int(i.label)} for i in items]

    payload = {
        "workflow": workflow,
        "counts": {
            "total": len(manifest["items"]),
            "train": len(manifest["train"]),
            "val": len(manifest["val"]),
            "test": len(manifest["test"]),
        },
        "train": _ser(manifest["train"]),
        "val": _ser(manifest["val"]),
        "test": _ser(manifest["test"]),
    }
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / f"{workflow}_manifest.json").write_text(json.dumps(payload, indent=2))


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workflow", type=str, default="all", choices=["all", "ai_generated", "ai_edited", "photo_of_photo"])
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output-dir", type=str, default="order_scoped/backend/domain/models/artifacts/onnx")
    return parser.parse_args()


def main() -> None:
    args = _parse_args()
    repo_root = Path(__file__).resolve().parents[1]
    output_dir = Path(args.output_dir)
    workflows = ["ai_generated", "ai_edited", "photo_of_photo"] if args.workflow == "all" else [args.workflow]

    summary = {"generated_at": time.time(), "workflows": []}
    for workflow in workflows:
        manifest = _build_manifest(repo_root, workflow, seed=args.seed)
        _save_manifest(output_dir, workflow, manifest)
        report = _train_one(
            workflow=workflow,
            manifest=manifest,
            image_size=args.image_size,
            batch_size=args.batch_size,
            epochs=args.epochs,
            lr=args.lr,
            output_dir=output_dir,
            seed=args.seed,
        )
        summary["workflows"].append(report)

    (output_dir / "training_report.json").write_text(json.dumps(summary, indent=2))
    print("Training complete.")


if __name__ == "__main__":
    main()
