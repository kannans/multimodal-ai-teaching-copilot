# District Standards and Rubric Corpus

Place district teaching standards, rubrics, pacing guides, and exemplar lesson text here as `.md`, `.txt`, or `.pdf` files. PDFs are text-extracted during `make rag-index` / Admin “Process / Re-index” (scanned image-only PDFs are not OCR’d).

## Examples

- `standards-grade6-math.md` — state or district standard statements
- `pedagogical-rubric.md` — coaching rubric language used by instructional leaders
- `pacing-guide-fractions.md` — unit sequencing expectations

## Build index

```bash
make rag-index
make restart
```

The orchestrator retrieves indexed chunks during lesson generation and attaches citations in the API response.

## Production deployment path

In production, this folder is replaced by a scheduled sync from a district standards corpus API per tenant. See [product-integration-roadmap.md](../product/product-integration-roadmap.md).
