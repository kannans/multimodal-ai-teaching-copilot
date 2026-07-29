# Application Servers Architecture Flow

This document describes how the standalone runtime services connect at deploy time. It maps the dissertation workflow diagram to the concrete services in this repository.

## End-to-End Flow from Teacher Dashboard

All dashboard actions go through the API Gateway. The diagram below connects every UI workflow to the gateway route, downstream service, and local data store.

```mermaid
flowchart TB
    subgraph UI["Teacher Dashboard :5173"]
        A1["Generate Lesson Plan"]
        A2["Review Existing Plan"]
        A3["Voice Transcribe"]
        A4["Refine Lesson"]
        A5["View Conversation History"]
        A6["Generate Teaching Resources"]
    end

    subgraph GW["API Gateway :8000"]
        G1["POST /v1/workflow/preprocess"]
        G2["POST /v1/lesson-plans/generate"]
        G7["POST /v1/lesson-plans/review"]
        G3["POST /v1/voice/transcribe"]
        G4["POST /v1/lesson-plans/refine"]
        G5["GET /v1/conversations/:id"]
        G6["POST /v1/teaching-resources/generate"]
    end

    subgraph LO["Lesson Orchestrator :8001"]
        O1["POST /v1/preprocess"]
        O2["POST /v1/generate"]
        O3["POST /v1/refine"]
        O4["GET /v1/conversations/:id"]
        O5["POST /v1/generate-resources"]
    end

    subgraph RE["Review Engine :8002"]
        R1["POST /v1/review"]
    end

    subgraph VR["Voice Runtime :8003"]
        V1["POST /v1/stt"]
    end

    subgraph Data["Local Data"]
        RAG["RAG Index<br/>rag_index.json"]
        DB["SQLite<br/>orchestrator.db"]
    end

    A1 -->|"1. preprocess input"| G1 --> O1
    A1 -->|"2. generate plan"| G2 --> O2
    G2 -->|"3. score plan"| R1
    O2 --> RAG

    A2 -->|"teacher-authored plan"| G7 --> R1

    A3 -->|"voice draft"| G3 --> V1

    A4 -->|"refinement request"| G4 --> O3
    G4 -->|"re-score plan"| R1
    O3 --> DB

    A5 -->|"load session"| G5 --> O4 --> DB

    A6 -->|"quiz / activity / worksheet"| G6 --> O5
    O5 --> RAG

    R1 -.->|"scorecard + suggestions"| G2
    R1 -.->|"scorecard + suggestions"| G4
    R1 -.->|"scorecard + suggestions"| G7
    V1 -.->|"normalized transcript"| G3
    O1 -.->|"intent + constraints"| G1
    O2 -.->|"lesson_plan + citations"| G2
    O3 -.->|"refined plan + conversation_id"| G4
    O4 -.->|"refinement history"| G5
    O5 -.->|"resources"| G6
```

### Teacher workflow order

| Step | Dashboard action | Gateway | Services touched | Data used |
| --- | --- | --- | --- | --- |
| 1 | Generate Lesson Plan (submit form) | `POST /v1/workflow/preprocess` | Lesson Orchestrator | — |
| 2 | Generate Lesson Plan (continued) | `POST /v1/lesson-plans/generate` | Lesson Orchestrator → Review Engine | RAG Index + optional reference material |
| 3 | Review Existing Plan | `POST /v1/lesson-plans/review` | Review Engine | — |
| 4 | Voice Transcribe | `POST /v1/voice/transcribe` | Voice Runtime | — |
| 5 | Apply Refinement | `POST /v1/lesson-plans/refine` | Lesson Orchestrator → Review Engine | SQLite |
| 6 | View Conversation History | `GET /v1/conversations/:id` | Lesson Orchestrator | SQLite |
| 7 | Generate Teaching Resources | `POST /v1/teaching-resources/generate` | Lesson Orchestrator | RAG Index |

## Runtime Topology

```mermaid
flowchart TB
    subgraph Client["Client Tier"]
        TD["Teacher Dashboard<br/>React + Vite<br/>:5173"]
        AD["Admin Dashboard<br/>Corpus library<br/>:5174"]
    end

    subgraph Gateway["Gateway Tier"]
        AG["API Gateway<br/>Node.js + Express<br/>:8000"]
    end

    subgraph Services["Service Tier (FastAPI)"]
        LO["Lesson Orchestrator<br/>:8001"]
        RE["Review Engine<br/>:8002"]
        VR["Voice Runtime<br/>:8003"]
    end

    subgraph Inference["Inference"]
        OL["Ollama llama3.2<br/>:11434"]
    end

    subgraph Data["Data Tier (Local)"]
        RAG["RAG Index<br/>data/processed/rag_index.json"]
        DB["Conversation Store<br/>data/orchestrator.db"]
        ART["Benchmark artefacts<br/>artifacts/benchmark-results/"]
    end

    subgraph Offline["Offline Pipeline"]
        RI["RAG Indexer<br/>make rag-index"]
        CORPUS["Curriculum, Rubrics,<br/>Templates"]
    end

    TD -->|"REST /v1/*"| AG
    AD -->|"REST /v1/admin/*"| AG

    AG --> LO
    AG --> RE
    AG --> VR
    AG -.-> ART

    LO --> RAG
    LO --> DB
    LO -.-> OL
    RE -.-> OL

    RI --> CORPUS
    RI --> RAG
    AG -->|"POST /v1/admin/corpus/reindex"| RI
```

## Request Flows

### Lesson plan generation

```mermaid
sequenceDiagram
    participant T as Teacher Dashboard
    participant G as API Gateway
    participant O as Lesson Orchestrator
    participant R as Review Engine
    participant I as RAG Index

    T->>G: POST /v1/lesson-plans/generate
    G->>O: POST /v1/generate
    O->>I: retrieve curriculum context
    O-->>G: lesson_plan + citations
    G->>R: POST /v1/review
    R-->>G: scorecard + suggestions
    G-->>T: lesson_plan, citations, scorecard, suggestions
```

### Voice-assisted input

```mermaid
sequenceDiagram
    participant T as Teacher Dashboard
    participant G as API Gateway
    participant V as Voice Runtime

    T->>G: POST /v1/voice/transcribe
    G->>V: POST /v1/stt
    V-->>G: transcript + language metadata
    G-->>T: transcript payload
```

### Refinement loop

```mermaid
sequenceDiagram
    participant T as Teacher Dashboard
    participant G as API Gateway
    participant O as Lesson Orchestrator
    participant R as Review Engine
    participant D as SQLite Store

    T->>G: POST /v1/lesson-plans/refine
    G->>O: POST /v1/refine
    O->>D: persist refinement turn
    O-->>G: refined lesson_plan + conversation_id
    G->>R: POST /v1/review
    R-->>G: updated scorecard + suggestions
    G-->>T: refined plan + review outputs
```

## Gateway Route Map

| Gateway endpoint | Downstream service | Downstream route |
| --- | --- | --- |
| `POST /v1/lesson-plans/generate` | Lesson Orchestrator → Review Engine | `/v1/generate` → `/v1/review` |
| `POST /v1/lesson-plans/refine` | Lesson Orchestrator → Review Engine | `/v1/refine` → `/v1/review` |
| `POST /v1/workflow/preprocess` | Lesson Orchestrator | `/v1/preprocess` |
| `POST /v1/teaching-resources/generate` | Lesson Orchestrator | `/v1/generate-resources` |
| `GET /v1/conversations/:conversationId` | Lesson Orchestrator | `/v1/conversations/:conversationId` |
| `POST /v1/voice/transcribe` | Voice Runtime | `/v1/stt` |
| `GET /health` | API Gateway | local health check |

## Related Diagrams

- [Lesson Plan Generator workflow](../lesson_plan_generator.png) — dissertation-level functional architecture
- [Container view](./container-view.md) — service inventory
- [Sequence flows](./sequence-flows.md) — high-level call order
