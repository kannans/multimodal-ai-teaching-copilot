.PHONY: dev dashboard gateway orchestrator review voice rag-index

dev:
	@echo "Start each service in a separate shell:"
	@echo "make orchestrator"
	@echo "make review"
	@echo "make voice"
	@echo "make gateway"
	@echo "make dashboard"

dashboard:
	cd apps/teacher-dashboard && npm run dev

gateway:
	cd apps/api-gateway && npm run dev

orchestrator:
	cd services/lesson-orchestrator && uvicorn src.app:app --reload --port 8001

review:
	cd services/review-engine && uvicorn src.app:app --reload --port 8002

voice:
	cd services/voice-runtime && uvicorn src.app:app --reload --port 8003

rag-index:
	cd services/rag-indexer && python3 -m src.cli.run_ingest --curriculum-path ../../docs --output ../../data/processed/rag_index.json
