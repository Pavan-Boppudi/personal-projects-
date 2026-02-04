import kagglehub

# Always store KaggleHub downloads inside this repo.
repo_root = kagglehub.config.Path(__file__).resolve().parent
image_datasets_dir = repo_root / "image_datasets"
image_datasets_dir.mkdir(parents=True, exist_ok=True)
kagglehub.config.os.environ[kagglehub.config.CACHE_FOLDER_ENV_VAR_NAME] = str(image_datasets_dir)

# Download latest version
path = kagglehub.dataset_download("shivamardeshna/real-and-fake-images-dataset-for-image-forensics")

print("Path to dataset files:", path)
