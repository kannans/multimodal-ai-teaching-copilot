from pathlib import Path


SUPPORTED_EXTENSIONS = {".md", ".txt", ".pdf"}


def _extract_pdf_text(file_path: Path) -> str:
    try:
        from pypdf import PdfReader
    except ImportError as exc:
        raise RuntimeError(
            "PDF support requires pypdf. Install with: python3 -m pip install pypdf"
        ) from exc

    reader = PdfReader(str(file_path))
    pages: list[str] = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            pages.append(page_text.strip())
    return "\n\n".join(pages).strip()


def _read_file_text(file_path: Path) -> str:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return _extract_pdf_text(file_path)
    return file_path.read_text(encoding="utf-8", errors="ignore").strip()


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
        try:
            text = _read_file_text(file_path)
        except Exception as exc:
            # Skip unreadable PDFs (encrypted/scanned) but keep ingesting other files.
            print(f"Skipping {file_path.name}: {exc}")
            continue
        if text:
            documents.append({"source": str(file_path), "text": text})

    return documents


def load_curriculum_documents(path: str) -> list[dict]:
    return _read_documents(path)
