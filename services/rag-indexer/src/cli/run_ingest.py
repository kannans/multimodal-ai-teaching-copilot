from src.ingest.curriculum_loader import load_curriculum_documents


if __name__ == '__main__':
    docs = load_curriculum_documents('data/curated')
    print(f'Loaded {len(docs)} documents')
