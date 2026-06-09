# Ethics and Data Handling

## Scope

This prototype processes teacher lesson-planning inputs locally during development and evaluation. It is not a production multi-tenant deployment.

## Data collected

| Data type | Storage | Retention |
| --- | --- | --- |
| Lesson requests | Transient HTTP payloads | Not persisted by gateway |
| Generated lesson plans | HTTP responses / optional logs | Session-only unless exported manually |
| Refinement history | SQLite (`ORCHESTRATOR_DB_PATH`) | Local file until deleted |
| Voice transcripts (simulator) | Voice runtime session store (in-memory/file) | Session-scoped |
| Benchmark outputs | `artifacts/benchmark-results/` | Committed only if anonymized |

## Personal data policy

- Do not store participant names, email addresses, or school identifiers in repository artifacts.
- Use anonymous participant IDs (`P001`, `P002`) in SUS/time-saved CSV files.
- Redact any accidental PII before committing benchmark or API evidence files.

## Security controls (prototype level)

- Localhost-only service binding during development
- No enterprise credential reuse (see `docs/dissertation/compliance-boundary.md`)
- Environment secrets in `.env` (not committed)

## Teacher input handling

Teacher text, objectives, and refinement prompts are used only to generate lesson outputs and review scores. They are not sent to third-party services unless `LLM_PROVIDER=ollama` or an external API is explicitly configured on the local machine.

## Voice data

Current prototype accepts text transcripts through the voice simulator endpoint. If real microphone/audio capture is added later, require explicit consent and document audio retention/deletion policy.

## Deletion procedure

To reset local runtime data:

```bash
rm -f data/orchestrator.db
rm -rf artifacts/benchmark-results/api-evidence/*
```

Rebuild RAG index with `make rag-index` if corpus files change.

## Dissertation disclosure

State clearly in the thesis:

1. Prototype nature of the system
2. Local evaluation environment
3. Any small-N human pilot limitations
4. Voice simulator vs real ASR/TTS status
