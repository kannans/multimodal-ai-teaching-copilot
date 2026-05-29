import json
import os


def upsert_records(records: list[dict], output_path: str) -> int:
    output_dir = os.path.dirname(output_path)
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)

    with open(output_path, "w", encoding="utf-8") as stream:
        json.dump(records, stream, ensure_ascii=False, indent=2)

    return len(records)
