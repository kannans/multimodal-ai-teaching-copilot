from src.ingest.curriculum_loader import load_curriculum_documents


def load_rubrics(path: str) -> list[dict]:
    return load_curriculum_documents(path)
