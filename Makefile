.PHONY: dev start stop status verify share dashboard admin-dashboard gateway orchestrator review voice rag-index benchmark eval-retrieval eval-stt eval-judge test-python

dev:
	@echo "Use one command to manage all services:"
	@echo "  make start    # start everything"
	@echo "  make stop     # stop everything"
	@echo "  make status   # health checks"
	@echo "  make verify   # health + smoke e2e"

start:
	./scripts/dev.sh start

stop:
	./scripts/dev.sh stop

restart:
	./scripts/dev.sh restart

status:
	./scripts/dev.sh status

verify:
	./scripts/dev.sh verify

share:
	./scripts/dev.sh share

dashboard:
	cd apps/teacher-dashboard && npm run dev

admin-dashboard:
	cd apps/admin-dashboard && npm run dev

gateway:
	cd apps/api-gateway && npm run dev

orchestrator:
	cd services/lesson-orchestrator && uvicorn src.app:app --reload --port 8001

review:
	cd services/review-engine && uvicorn src.app:app --reload --port 8002

voice:
	cd services/voice-runtime && uvicorn src.app:app --reload --port 8003

rag-index:
	cd services/rag-indexer && python3 -m src.cli.run_ingest --curriculum-path ../../data/curated --rubric-path ../../data/curated --template-path ../../data/curated --output ../../data/processed/rag_index.json --chroma-path ../../data/processed/chroma

benchmark:
	BASE_URL=$${BASE_URL:-http://localhost:8000} ./scripts/run_benchmark.sh

eval-retrieval:
	python3 scripts/eval_retrieval.py

eval-stt:
	python3 scripts/eval_stt_wer.py

eval-judge:
	LLM_PROVIDER=ollama python3 scripts/eval_judge_agreement.py

benchmark-vector-scale:
	python3 scripts/benchmark_vector_scale.py

test-python:
	cd services/rag-indexer && python3 -m pytest tests/ -q
	cd services/lesson-orchestrator && python3 -m pytest tests/ -q
	cd services/review-engine && python3 -m pytest tests/ -q
	cd services/voice-runtime && python3 -m pytest tests/ -q

viva-screenshots:
	node scripts/capture_viva_screenshots.mjs

report-diagrams:
	python3 scripts/report/regenerate_diagrams.py

report-assets: report-diagrams viva-screenshots
	python3 scripts/report/build_final_report.py

viva-deck:
	python3 scripts/build_mid_semester_viva_pptx.py

viva-assets: viva-screenshots viva-deck
