from pathlib import Path


SUPPORTED_EXTENSIONS = {".md", ".txt"}


def _read_documents(path: str) -> list[dict]:
    base = Path(path)
    if not base.exists():
        return []

    files: list[Path]
    if base.is_file() and base.suffix.lower() in SUPPORTED_EXTENSIONS:
        files = [base]
    else:
        files = [
            file_path
            for file_path in base.rglob("*")
            if file_path.is_file()
            and file_path.suffix.lower() in SUPPORTED_EXTENSIONS
            and file_path.stem.lower() != "readme"
        ]

    documents: list[dict] = []
    for file_path in files:
        text = file_path.read_text(encoding="utf-8", errors="ignore").strip()
        if text:
            documents.append({"source": str(file_path), "text": text})

    return documents


def load_curriculum_documents(path: str) -> list[dict]:
    return _read_documents(path)
