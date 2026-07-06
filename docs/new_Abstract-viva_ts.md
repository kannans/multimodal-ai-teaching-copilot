Slide 1 — Title Slide

Good morning, respected examiners. My name is Kannan S. I am pursuing M.Tech in Artificial Intelligence and Machine Learning at BITS Pilani WILP, and I work at PowerSchool India, which is an education technology company. My work there gave me a direct understanding of the challenges teachers face every day, and that is what inspired this dissertation. Today I will present the outline of my work titled — Multimodal AI Teaching Copilot for Lesson Plan Generation, Intelligent Pedagogical Review, and Voice-Based Teaching Assistant.

Slide 2 — Agenda
 ===
My presentation is structured around four sections — Objectives and Scope, Methodology, Progress and Key Findings, and Future Work. I will walk through each one briefly.

Slide 3 — Problem Statement
The core problem I am addressing is this — teachers today still prepare lesson plans manually, which is time-consuming and leads to inconsistent quality across institutions. While EdTech platforms exist, they focus mostly on administration and content management. They do not offer intelligent support for lesson generation or quality review. Generic AI tools can produce content, but they lack curriculum grounding and structured evaluation. That gap is exactly what this dissertation is designed to fill.

Slide 4 — Objectives
My dissertation has eight objectives. I will study how Generative AI, NLP, and RAG are being applied in education today. I will design a copilot that accepts both text and voice from teachers and generates structured, curriculum-aligned lesson plans using LLMs and RAG. I will build a review engine that evaluates lesson plans on seven dimensions — objective clarity, curriculum alignment, Bloom's taxonomy, learner engagement, assessment readiness, inclusiveness, and sequencing. I will also support conversational refinement, where teachers can modify the plan naturally. Finally, I will evaluate the entire system on generation quality, speech accuracy, usability, and time saved.

Slide 5 — Scope
The scope is a working web-based prototype. Teachers can provide input through text, voice, or an uploaded document. The system processes the request using NLP, retrieves curriculum references through RAG, and generates the lesson plan using an LLM. Every plan is automatically reviewed and the scorecard is shown on the dashboard. The prototype is being developed at PowerSchool India, Bengaluru, and will be evaluated on six parameters including generation relevance, usability, and reduction in preparation time.

Slide 6 — Technical Domains
My dissertation sits at the intersection of seven technical domains. NLP handles teacher input understanding. LLMs generate the lesson plans. RAG grounds the outputs in actual curriculum data. Speech Processing enables voice interaction. Conversational AI handles back-and-forth refinement. The Pedagogical Review component scores lesson quality. And Human-AI Interaction design ensures the teacher always stays in control — the AI is a copilot, not a replacement.

Slide 7 — System Architecture
The workflow is straightforward. The teacher provides input, NLP extracts the intent, RAG retrieves relevant references, and the LLM generates the lesson plan. The review engine then scores it across the seven dimensions and the teacher sees the plan, scorecard, and suggestions on the dashboard. If they want changes, they speak or type their request and the cycle continues. Every output is grounded, reviewed, and refinable.

Slide 8 — Key Technologies
Lesson generation uses an LLM combined with RAG — this is what makes it curriculum-specific rather than generic. Review uses NLP-based rubric scoring. Voice input uses Automatic Speech Recognition. Conversational refinement uses a dialogue management layer on top of the LLM. The frontend is a web dashboard, and evaluation uses BLEU, ROUGE, SUS usability scores, and time-saving measurements.

Slide 8A — 7 Dimensions
The review engine evaluates any lesson plan — AI-generated or manually written — on all seven dimensions and produces a scorecard with specific improvement suggestions. This is what makes the review structured, transparent, and meaningful rather than just a generic AI comment.

Slide 9 — Progress
In terms of progress, the foundation work is fully complete. The problem is defined, the architecture is finalized, the technology stack is selected, curriculum data sources for RAG are identified, the rubric is designed, and the evaluation metrics are set. My supervisor has reviewed and approved the outline, confirming it is appropriate for an M.Tech dissertation and achievable within this semester.

Slide 10 — Design Decisions
I want to highlight a few key design decisions. I chose LLM with RAG over plain prompting because curriculum-grounded output is significantly better in quality. I chose a seven-dimension rubric to make review objective rather than opinion-based. I designed the system so the teacher stays in control at every step. I included voice input because speaking is more natural than form-filling for most teachers. And I chose a web prototype as the most practical and deliverable option within this semester.

Slide 11 — Future Work
The remaining work is organized into three phases. In Phase 1, I will build the full system — the generation module, the review engine, the voice interface, and the integrated dashboard. In Phase 2, I will run evaluation — testing generation quality, speech accuracy, usability, and teacher satisfaction. In Phase 3, I will document all findings and submit the dissertation. All three phases are planned to complete within this semester.

Closing Statement
That brings me to the end of my outline presentation. I am building a Multimodal AI Teaching Copilot that generates curriculum-aligned lesson plans, reviews them intelligently, and supports voice-based teacher interaction. The design is ready, and I have a clear plan to build, test, and deliver the prototype. Thank you — I am happy to take your questions.
