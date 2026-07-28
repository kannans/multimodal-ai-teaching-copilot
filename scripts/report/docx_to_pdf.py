"""Convert .docx files to PDF using Microsoft Word (macOS) via docx2pdf.

Word refreshes fields (TOC, page numbers) when opening the document, which is
required before exporting the final report.

Usage:
    python3 scripts/report/docx_to_pdf.py path/to/file.docx
    python3 scripts/report/docx_to_pdf.py path/to/file.docx --output path/to/out.pdf
"""

from __future__ import annotations

import argparse
from pathlib import Path

from docx2pdf import convert


def docx_to_pdf(source: Path, output: Path | None = None) -> Path:
    source = source.resolve()
    if not source.exists():
        raise SystemExit(f"Source not found: {source}")
    if source.suffix.lower() != ".docx":
        raise SystemExit(f"Expected a .docx file: {source}")

    target = (output or source.with_suffix(".pdf")).resolve()
    target.parent.mkdir(parents=True, exist_ok=True)
    convert(str(source), str(target))
    size_mb = target.stat().st_size / (1024 * 1024)
    print(f"Wrote {target} ({size_mb:.2f} MB)")
    return target


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert DOCX to PDF via Microsoft Word")
    parser.add_argument("source", type=Path, help="Input .docx file")
    parser.add_argument("--output", "-o", type=Path, help="Output .pdf path")
    args = parser.parse_args()
    docx_to_pdf(args.source, args.output)


if __name__ == "__main__":
    main()
