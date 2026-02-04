import os
from pathlib import Path

from datasets import load_dataset

# Always store Hugging Face datasets inside this repo.
repo_root = Path(__file__).resolve().parent
image_datasets_dir = repo_root / "image_datasets"
image_datasets_dir.mkdir(parents=True, exist_ok=True)
hf_cache_dir = image_datasets_dir / "huggingface"
hf_cache_dir.mkdir(parents=True, exist_ok=True)

os.environ.setdefault("HF_HOME", str(hf_cache_dir))
os.environ.setdefault("HF_DATASETS_CACHE", str(hf_cache_dir / "datasets"))

dataset = load_dataset(
    "Parveshiiii/AI-vs-Real",
    cache_dir=str(hf_cache_dir),
    verification_mode="no_checks",
)

print(dataset)
print(dataset["train"][0])
