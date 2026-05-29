## Plan: Standalone Dissertation Copilot (No Chalk Code Exposure)

Build a fully standalone project in chalk-copilot-agent with independent architecture, data, CI/CD, and deployment. Do not copy, import, or expose any chalk-api/chalk-web source code. Future enterprise integration is adapter-only and post-MVP.

**Exact Standalone Folder Tree**
chalk-copilot-agent/
  README.md
  LICENSE
  .gitignore
  .editorconfig
  .env.example
  docker-compose.yml
  Makefile
  package.json
  pnpm-workspace.yaml

  apps/
    teacher-dashboard/
      package.json
      tsconfig.json
      vite.config.ts
      public/
      src/
        app/
        components/
        features/
          lesson-request/
          lesson-results/
          pedagogical-scorecard/
          voice-console/
          refinement-chat/
        services/
          api-client/
          websocket-client/
        hooks/
        i18n/
        styles/
        tests/

    api-gateway/
      package.json
      src/
        main.ts
        routes/
        middlewares/
        auth/
        validation/
        telemetry/
      tests/

  services/
    lesson-orchestrator/
      pyproject.toml
      src/
        app.py
        domain/
          lesson_request.py
          lesson_plan.py
          pedagogical_score.py
          refinement_turn.py
          citation.py
        workflows/
          generate_lesson.py
          review_lesson.py
          refine_lesson.py
        prompts/
          system/
          task/
          rubric/
        adapters/
          llm/
          retrieval/
          cache/
          storage/
        observability/
      tests/

    rag-indexer/
      pyproject.toml
      src/
        ingest/
          curriculum_loader.py
          rubric_loader.py
          template_loader.py
        transform/
          clean.py
          normalize.py
          chunk.py
          metadata.py
        index/
          embed.py
          upsert.py
          bm25.py
          hybrid.py
        cli/
          run_ingest.py
      tests/

    voice-runtime/
      pyproject.toml
      src/
        stt/
        tts/
        language/
        translation/
        session_state/
        api/
      tests/

    review-engine/
      pyproject.toml
      src/
        dimensions/
          objective_clarity.py
          curriculum_alignment.py
          blooms_taxonomy.py
          learner_engagement.py
          assessment_readiness.py
          inclusiveness.py
          sequencing.py
        scoring/
          aggregate.py
          confidence.py
          suggestions.py
      tests/

    model-serving/
      Dockerfile
      configs/
        mistral.yaml
        llama.yaml
      scripts/
        warmup.sh
        healthcheck.sh

  libs/
    shared-contracts/
      openapi/
        copilot-api.yaml
      schemas/
        lesson-request.schema.json
        lesson-plan.schema.json
        scorecard.schema.json
        refinement.schema.json
      sdk/
        ts/
        py/

    shared-security/
      policies/
      prompt-guard/
      pii-redaction/

    shared-evals/
      metrics/
        bleu.py
        rouge.py
        wer.py
        cer.py
        latency.py
        sus.py
      datasets/
        goldens/
        benchmark/
      reports/

  infra/
    terraform/
      envs/
        dev/
        stage/
        prod/
      modules/
        vpc/
        ecs/
        gpu_inference/
        rds/
        opensearch/
        s3/
        iam/
        secrets_manager/
        monitoring/

    k8s/
      base/
      overlays/
        dev/
        stage/
        prod/

    scripts/
      bootstrap.sh
      plan.sh
      apply.sh
      destroy.sh

  ci/
    github/
      workflows/
        lint.yml
        test.yml
        build.yml
        security-scan.yml
        deploy-dev.yml
        deploy-stage.yml
        deploy-prod.yml

  docs/
    architecture/
      system-context.md
      container-view.md
      sequence-flows.md
      threat-model.md
      adr/
    dissertation/
      methodology.md
      experiment-design.md
      results-template.md
      viva-demo-script.md
      compliance-boundary.md
    operations/
      runbook.md
      incident-response.md
      backup-restore.md

  data/
    raw/
    curated/
    processed/
    fixtures/

  artifacts/
    screenshots/
    recordings/
    benchmark-results/
    release-notes/

**Steps**
1. Sprint 0 - Day 1 setup.
Create the full folder scaffold, initialize repositories/workspaces, baseline linting/formatting, and enforce boundary policy: no imports from internal enterprise repos.

2. Sprint 0 - Day 2 contracts first.
Draft OpenAPI contract and JSON schemas in libs/shared-contracts. Freeze request/response models before feature coding.

3. Sprint 0 - Day 3 vertical skeleton.
Implement minimal happy-path from dashboard to API to orchestrator returning mocked lesson plan + empty scorecard + citation placeholders.

4. Sprint 1 - Week 1 core intelligence.
Implement RAG ingestion/indexing and lesson generation workflow with real model-serving integration.

5. Sprint 1 - Week 2 pedagogical scoring and refine loop.
Implement 7-dimension review engine and conversation memory-based refinement API.

6. Sprint 2 - Week 2-3 multilingual voice runtime.
Integrate STT/TTS, language detection, and translation with confidence/fallback handling.

7. Sprint 2 - Week 3 teacher dashboard completion.
Add full UX for multimodal input, progress states, scorecard visualization, suggestions, and iterative edits.

8. Sprint 3 - Week 3-4 AWS deployment and CI/CD.
Provision infra, connect services, configure observability, and enforce quality/security gates.

9. Sprint 3 - Week 4 evaluation + thesis artifacts.
Run metrics pipeline (BLEU/ROUGE/WER/CER/SUS/latency/time-saved), generate tables/graphs, and prepare viva demonstration pack.

10. Post-MVP integration blueprint.
Specify adapter contracts for future enterprise integration only through external APIs, events, and federated auth.

**Relevant files**
- /Users/kannan.s/projects/chalk-model/chalk-copilot-agent/docs/actualabstract.md - official dissertation scope.
- /Users/kannan.s/projects/chalk-model/chalk-copilot-agent/docs/new_viva_ts.md - phased plan and viva framing.
- /Users/kannan.s/projects/chalk-model/chalk-copilot-agent/docs/qa.txt - module definitions and evaluation language.

**Verification**
1. Boundary compliance: zero code copied/imported from internal repos.
2. Contract compliance: all services pass schema and OpenAPI validation.
3. Functional output: text/voice/doc each returns lesson plan + scorecard + suggestions + citations.
4. Quality evidence: BLEU/ROUGE + rubric consistency + multilingual WER/CER.
5. Reliability and performance: P50/P95 latency and failure fallback tests.
6. Delivery: CI/CD green and reproducible deployment to dev/stage.
7. Dissertation readiness: complete evidence artifacts and methodology traceability.

**Decisions**
- Non-negotiable: no enterprise code exposure or copying.
- Build location: chalk-copilot-agent only.
- Stack: AWS + self-hosted Llama/Mistral + multilingual voice v1.
- Timeline: 4-week accelerated roadmap.

**Further Considerations**
1. Keep language scope to English plus one regional language initially to protect timeline.
2. Finalize dataset licensing and source provenance in week 1.
3. Keep 3-4 day demo hardening buffer for inference latency and stability.
