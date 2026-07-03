# Personalized AI-Driven Language Learning Platform
### Telugu ↔ English Mastery Through Adaptive, Open-Source AI

**Project Document & Technical Specification**
Version: 2.0 (Open-Source Production Track)
Status: Draft — ready for team review

---

## Executive Summary

This document describes a fully **open-source, non-profit, AI-native language learning platform**
built to take Telugu-speaking learners (primarily in rural and semi-urban India) from wherever
they currently stand in English proficiency to real, usable fluency — for free, forever.

Unlike static course apps, the platform generates **personalized content on demand**: every
lesson, story, quiz, and conversation is produced by fine-tuned small language models (SLMs),
graded by an LLM-judge evaluation pipeline, and adapted continuously based on what each learner
actually knows, forgets, and struggles with.

This is a **real production build**, not a class exercise. The team has:
- 4–6 engineers/contributors
- Dedicated on-prem compute: **4× NVIDIA A100 80GB GPUs** (college server room, no external cost cap)
- A **6-month** build-to-public-launch target, followed by an open-ended community roadmap

Key differentiators:
- Fully AI-generated, personalized content per learner — no two curricula are alike
- Hybrid on-device + on-prem/cloud inference (thermal- and bandwidth-aware)
- Adaptive curriculum: difficulty, pacing, and modality shift in real time per learner
- Native-language-aware teaching (Telugu ↔ English), extensible to other language pairs
- 100% free for individual learners — funded by the team's own GPU infra + optional future
  institutional/sponsorship revenue that never gates the core learner experience
- Open-source from day one: public repo, CI/CD, contribution process, transparent data policy

---

## Section 1 — Problem Statement & Motivation

### The Challenge

Over 500 million Indians speak English as a second/foreign language, and English proficiency is
one of the strongest predictors of access to salaried employment, higher education, and the
digital economy in India. Yet existing options fail most learners:

- **Static content** — courses don't adapt to what a specific learner already knows or struggles with
- **Cost** — quality tutoring/apps run ₹500–₹2,000+/month, excluding low-income and rural users
- **No native-language scaffolding** — most apps don't teach *through* Telugu, so early learners
  lose context and confidence
- **Passive learning** — limited real speaking/listening practice, the hardest skills to self-teach
- **No community** — learners study alone with no peer support, accountability, or motivation loop
- **Data extraction** — commercial platforms monetize user data with little transparency or consent
- **On-device inference limits** — most phones can't run capable LLMs locally without heating/battery issues

### Our Approach

An AI-native platform that:
1. Assesses each learner's real starting point (not a generic level selector)
2. Generates every piece of content dynamically, matched to that learner's profile
3. Evaluates every generated artifact and every learner submission with an LLM-judge before it
   ever reaches a user or gets scored
4. Continuously re-profiles the learner from behavior (accuracy, latency, retention, engagement)
   and adjusts pacing/difficulty/modality automatically
5. Runs light tasks on-device and heavy generation on the team's own GPU cluster, falling back to
   cloud burst capacity only if/when the project scales past on-prem capacity
6. Publishes everything as open source, under transparent data-consent terms

---

## Section 2 — Feature Set & Learner Benefits

### 2.1 Adaptive Learning Engine

**Pre-Assessment & Initial Profiling**
On signup, learners complete an assessment grounded in recognized frameworks (CEFR, Cambridge
English, TOEFL-style bands):
- Listening comprehension with native Telugu-English dialogue
- Reading comprehension across difficulty tiers
- Spontaneous spoken responses (transcribed/analyzed via ASR)
- Grammar & vocabulary diagnostics
- Metadata: goals, available study time, professional background, learning-style signals

*Benefit:* learners get an explicit level (A1→C1), a strengths/weaknesses breakdown, and a
personalized roadmap — not a guess.

**Dynamic Curriculum Generation**
- Milestone-based progression (e.g., "Present Tense Mastery → Everyday Conversations")
- Real-time pacing adjustment from live performance signals
- Vocabulary sequencing by frequency, goal-relevance, and retention curves
- Spaced repetition re-introduction of prior content
- Interleaving of old + new material to reinforce retention

**Multi-Modal Content**

| Modality | How It Works | Learner Benefit |
|---|---|---|
| Reading | AI-generated stories/articles at learner's level, with Telugu glosses | Builds comprehension & natural sentence structure |
| Writing | Guided prompts + real-time AI grammar feedback | Builds written confidence with immediate correction |
| Speaking | Conversational simulation with AI partner, transcribed & scored | Judgment-free fluency & pronunciation practice |
| Listening | Native-accent audio clips + comprehension checks | Trains ear for natural speech and accents |
| Interactive Practice | Gamified flashcards, quizzes, role-play | Reinforces vocabulary/grammar through play |

### 2.2 Practice & Reinforcement

- **Daily learning targets** — 3–5 activities scaled to the learner's available time
- **Flashcards with spaced repetition** (Leitner/SM-2 style scheduling), auto-generated from
  content the learner actually engaged with, bilingual (English + Telugu gloss + audio)
- **Quizzes & assessments** — adaptive difficulty, multiple question types, instant bilingual
  feedback, milestone quizzes every 2–3 weeks
- **Speaking practice sessions** — AI conversation partner with context-aware replies, real-time
  pronunciation/fluency/grammar feedback, recording + transcript replay, scenario variety
  (interviews, ordering food, customer service, travel)

### 2.3 Engagement & Motivation

- Daily game with **global** and **peer-segment** leaderboards (Telugu→English learners at similar levels)
- Achievement badges, XP levels, tiered status (Bronze→Platinum) unlocking non-paywalled perks
  (early access to features, extra feedback detail)
- Daily streaks with a 90-day activity heatmap, streak-freeze allowance, milestone rewards
- Personal analytics dashboard: words learned, hours per skill, accuracy trends, percentile
  comparisons, weak-area flags, goal-progress tracking
- Points redeemable in an in-app (non-monetary) reward marketplace: themes, badges, offline packs,
  bonus content — never pay-to-win, never a paywall

### 2.4 Community & Social Features

- Moderated community forum (grammar help, pronunciation, idioms, study tips), bilingual posts,
  AI moderation assistant to flag misinformation and surface existing answers, reputation system
  for trusted peer contributors
- Optional peer language-exchange matching (similar level, structured prompts, safety moderation,
  timezone-aware matching)
- **NGO / Teacher / Institution mode** *(new)* — schools, NGOs, and community learning centers can
  create cohorts, assign milestones, and view aggregated (privacy-preserving) progress dashboards
  for their learners — critical for reaching rural learners who study in group settings

### 2.5 Knowledge Base & Language Rulebook

- Structured, versioned grammar rulebook (tenses, articles, prepositions, sentence structure) —
  **the rulebook is the one part of the system AI does not author**; it's sourced from vetted
  linguistic references and reviewed by the curriculum/linguist lead
- Pronunciation guide with phonetic transcriptions and common Telugu-speaker error patterns
- Frequency-ranked vocabulary lists (1K/2K/5K) with Telugu definitions and usage examples
- Idioms/phrasal verbs database with Telugu equivalents and cultural notes
- Community-suggested clarifications, reviewed before merging into the canonical rulebook
- CEFR level tags on every rule/entry so generation prompts and UI surface the right content

### 2.6 Offline & Low-Connectivity Support

- **Night pre-generation**: while a phone charges overnight, the system pre-generates and caches
  the next 1–2 days of content
- On-device SLMs handle flashcard review, offline quizzes, and basic grammar checks with zero
  network dependency
- Heavy generation (stories, conversations, evaluation) runs on the team's GPU cluster or cloud
  burst capacity, never on-device, to avoid phone heating/battery drain
- Graceful degradation: if connectivity drops, the app falls back to cached content + on-device
  features rather than freezing or erroring

### 2.7 Reach & Accessibility *(new — added ideas)*

Given the target audience (rural/semi-urban, sometimes low-literacy learners), the platform adds:

- **WhatsApp/Telegram bot channel** — a zero-install entry point for learners without reliable app
  access; daily word-of-the-day, short quizzes, and voice-note pronunciation practice over chat,
  syncing back to the same learner profile as the web/PWA app
- **Voice-first mode** — for learners with limited reading fluency, core flows (assessment,
  flashcards, speaking practice) are fully navigable by voice/audio prompts, not just text UI
- **Low-bandwidth mode** — text/audio-only fallback UI for 2G/3G connections
- **Accessibility basics** — screen-reader support, captioned audio, adjustable font sizes/contrast

---

## Section 6 — Research Gap

Existing language-learning applications provide useful exercises, but most are built around a
fixed sequence of lessons, generic difficulty levels, and limited native-language support. They
rarely combine learner diagnosis, dynamically generated content, multimodal practice, and
continuous adaptation in one privacy-conscious system.

The main research gaps addressed by this project are:

- **Limited personalization:** many systems personalize through a level selector or a simple
  recommendation list rather than maintaining a detailed, continuously updated learner model.
- **Weak Telugu-English scaffolding:** Telugu-speaking learners often receive English content
  without explanations that account for Telugu grammar, vocabulary, pronunciation, and cultural
  context.
- **Insufficient productive-skill practice:** reading and multiple-choice activities are common,
  while safe, affordable speaking and writing practice with useful feedback is less available.
- **Disconnected AI components:** content generation, speech processing, assessment, and
  recommendation are often treated as separate features instead of a coordinated learning loop.
- **Quality and reliability concerns:** unrestricted generative AI can produce incorrect grammar
  explanations, unsuitable examples, or content above the learner's level unless it is grounded
  in a reviewed rulebook and evaluated before delivery.
- **Access and privacy constraints:** cloud-only systems are difficult to use with unreliable
  connectivity, while commercial platforms may provide limited transparency about learner data
  and model-training consent.

This project investigates whether a hybrid on-device and self-hosted AI architecture, grounded in
a curated Telugu-English knowledge base and controlled by an evaluation model, can deliver more
relevant, accessible, and measurable language-learning support at low operating cost.

## Section 7 — Research Objectives

### 7.1 General Objective

To design, implement, and evaluate an open-source adaptive language-learning platform that uses
specialized AI models to provide personalized Telugu-English learning content, activities,
feedback, and progression support.

### 7.2 Specific Objectives

1. Develop an onboarding assessment that estimates a learner's initial English proficiency,
   learning goals, available study time, and preferred learning modes.
2. Build a learner model that tracks vocabulary, grammar strengths, recurring errors, retention,
   activity history, and performance across reading, writing, listening, and speaking.
3. Generate lessons, stories, quizzes, flashcards, dialogues, and practice tasks that are matched
   to the learner's level, goals, known vocabulary, and current weaknesses.
4. Provide Telugu-language explanations and contrastive feedback for English grammar,
   pronunciation, vocabulary, and common Telugu-speaker errors.
5. Integrate specialized models for text generation, conversation, speech recognition,
   speech synthesis, grammar correction, personalization, and content evaluation.
6. Establish a retrieval-augmented generation pipeline using a reviewed language rulebook and
   reputable proficiency frameworks as constraints on AI-generated material.
7. Evaluate generated content and learner responses using CEFR-aligned rubrics, automated tests,
   human review, and learner outcome measures.
8. Compare cloud inference with lightweight on-device inference for latency, quality, battery,
   bandwidth, and usability under realistic low-connectivity conditions.
9. Implement explicit consent, data minimization, anonymization, deletion, and transparent
   governance practices suitable for an open-source educational platform.

## Section 8 — Research Specification & Scope

### 8.1 Research Questions

- How accurately can a hybrid AI system estimate a Telugu-speaking learner's English ability and
  identify their highest-priority learning needs?
- Does adaptive, learner-specific content improve activity completion, retention, and skill
  performance compared with a fixed lesson sequence?
- Does Telugu-supported explanation improve comprehension and reduce recurring grammar and
  vocabulary errors?
- Can a rulebook-grounded generation and evaluation pipeline reduce incorrect or unsuitable
  learning content to an acceptable level?
- What balance between on-device and cloud inference provides the best trade-off among quality,
  latency, connectivity, privacy, and device resource usage?

### 8.2 In-Scope Work

- Telugu-to-English and English-to-Telugu learning support, with English proficiency as the first
  primary outcome.
- Web application with PWA capabilities, responsive mobile use, and a reusable FastAPI backend.
- Initial assessment, learner profiles, milestone progression, daily targets, adaptive lessons,
  reading, writing, listening, speaking, quizzes, flashcards, analytics, streaks, achievements,
  and revision of completed activities.
- Telugu-English grammar and vocabulary rulebook, CEFR-aligned level metadata, and retrieval-
  augmented prompts.
- Self-hosted or on-premise model serving, small-model device options, offline caching, and
  cloud fallback for demanding generation tasks.
- Evaluation using automated quality metrics, rubric-based model judging, human spot checks,
  pilot-user feedback, and pre/post learning measurements.

### 8.3 Out-of-Scope or Deferred Work

- Complete coverage of all Indian languages in the first release.
- A replacement for accredited examinations or a claim of official Cambridge/CEFR
  certification.
- Clinical diagnosis of learning disabilities or fully autonomous teacher accreditation.
- High-stakes decisions based solely on AI-generated scores.
- Monetizing learner data, targeted advertising, or paywalling core learning functionality.
- Full federated learning, a native mobile application, and large-scale institutional deployment;
  these remain future extensions after the initial web/PWA release.

### 8.4 Evaluation Criteria

Success will be assessed through content correctness and level-fit, ASR/TTS and pronunciation
quality, recommendation relevance, response latency, offline reliability, device resource use,
learner engagement, vocabulary retention, improvement between pre- and post-assessments, and
privacy/consent compliance. Results will be reported with limitations, failure cases, and human
review rather than relying on a single AI-generated score.

---

## System Architecture & Design

The platform follows a modular hybrid architecture. The web/PWA client manages the learner
experience and local cache; the API coordinates authentication, progress, and generation jobs;
the AI layer selects the smallest suitable model for each task; and the data layer stores the
reviewed rulebook, learner state, generated content, and consent records.

### Architecture Flow

```mermaid
flowchart LR
    U[Learner: Web/PWA or Chat Channel] --> C[Client App and Offline Cache]
    C --> API[FastAPI API Gateway]
    API --> P[Personalization and Learner Model]
    API --> O[LangGraph Orchestrator]
    O --> R[Rulebook and CEFR RAG]
    O --> G[Content / Conversation SLM]
    O --> S[ASR, TTS and Pronunciation Models]
    O --> E[LLM Judge and Quality Rubrics]
    E --> DB[(Postgres / Supabase)]
    E --> V[(Chroma Vector Store)]
    G --> OBJ[(S3-Compatible Object Storage)]
    C -. local tasks .-> D[On-device Grammar and Ranking SLMs]
    API --> OBS[Prometheus, Grafana and Logs]
```

### Core Components and Responsibilities

| Component | Responsibility |
|---|---|
| Client and PWA layer | Presents multilingual learning flows, captures answers/audio, caches approved activities, and supports graceful offline operation. |
| FastAPI gateway | Handles authentication, authorization, profile/progress APIs, rate limits, job status, and validation of client requests. |
| Learner model | Maintains proficiency estimates, mastery by skill, error patterns, vocabulary retention, goals, preferences, and recent behavior. |
| Orchestrator | Converts a learning need into a grounded content specification, calls the appropriate models, retries failed evaluations, and records provenance. |
| Rulebook and RAG layer | Supplies reviewed grammar rules, vocabulary, pronunciation guidance, Telugu-English contrasts, and CEFR constraints. AI can use this material but does not author the canonical rules. |
| Model serving layer | Runs specialized SLMs through vLLM on the GPU cluster; quantized grammar and ranking models handle suitable device tasks. |
| Evaluation layer | Checks correctness, level fit, cultural suitability, instruction adherence, and rubric alignment before content is delivered or scored. |
| Data layer | Stores structured learner state in Postgres, embeddings in Chroma, and audio/generated artifacts in object storage with access controls. |
| Observability and governance | Tracks latency, GPU usage, failures, model versions, consent state, audit events, and human-review outcomes. |

### Personalization and Content Lifecycle

1. The learner completes an assessment and provides goals, native language, target language, and
   consent choices.
2. The assessment service creates an initial learner profile with uncertainty values rather than
   treating the first estimate as permanent.
3. The personalization service selects the next skill, difficulty, modality, and activity type
   using mastery, forgetting risk, recent errors, available time, and learner preference.
4. The orchestrator retrieves relevant rulebook and vocabulary context, then creates a structured
   content specification before asking a generation model for material.
5. The evaluation model checks the generated artifact. Failed artifacts are regenerated with
   feedback up to a configured limit; otherwise, a previously approved cached activity is used.
6. The learner completes the activity. Text, quiz, and speech signals are scored, stored, and
   converted into updated mastery and retention estimates.
7. The next activity is selected from the updated profile, creating a continuous adaptive loop.

### Deployment and Trust Boundaries

The primary deployment uses Docker Compose or k3s on the team's GPU infrastructure, with optional
cloud bursting for capacity. Public client traffic reaches the API gateway; model servers and
databases remain on private networks. Personally identifiable data is separated from training
datasets, audio is access-controlled and anonymized before approved research use, and every model
response includes model/version metadata for auditing. On-device models receive only the minimum
profile features needed for local ranking or correction.

### AI Image Generation Prompt

Use the following prompt to create a clean architecture figure for the report:

> Create a professional academic system architecture diagram for an open-source AI-powered
> personalized Telugu-English language learning platform. Use a clear left-to-right layout on a
> white background with restrained teal, navy, amber, and coral accents, crisp vector-style shapes,
> high contrast, consistent typography, and generous spacing. Show five grouped layers: (1) Learner
> Interfaces containing Web/PWA, offline cache, voice mode, and optional WhatsApp/Telegram channel;
> (2) Application Services containing FastAPI API gateway, authentication, learner profile,
> progress tracking, analytics, and content delivery; (3) Adaptive AI Orchestration containing
> learner model, recommendation engine, LangGraph workflow, RAG retriever, and spaced-repetition
> scheduler; (4) Specialized AI Models containing content generation SLM, conversation SLM,
> grammar correction SLM, personalization/ranking SLM, Whisper ASR, TTS, pronunciation scorer, and
> LLM judge; (5) Knowledge, Data, and Infrastructure containing reviewed Telugu-English rulebook,
> CEFR metadata, Chroma vector database, Supabase/Postgres, S3-compatible storage, on-premise GPU
> cluster with vLLM, optional cloud burst, and monitoring. Add directional arrows showing this
> lifecycle: learner assessment -> learner profile -> personalized content specification -> RAG
> grounding -> content generation -> LLM evaluation -> approved activity -> learner response ->
> updated learner profile. Draw a separate dashed arrow from the client to small on-device models
> for offline grammar checks and activity ranking. Label the architecture "Hybrid Adaptive AI
> Language Learning Platform". No decorative illustrations, no 3D effects, no photorealism, no
> gradients, no tiny unreadable text, no logos, and no extra components. 16:9 landscape, suitable
> for a university project report, export as high-resolution PNG and editable SVG.

---

## Section 3 — Technology Stack

### 3.1 Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Backend | FastAPI (Python), Uvicorn, async | High throughput, first-class async support for AI calls, auto OpenAPI docs |
| Frontend | React 18 + Vite, TypeScript, Tailwind, React Query | Fast iteration, responsive PWA-ready UI |
| LLM Inference | vLLM on the team's on-prem 4× A100 80GB cluster | High-throughput batching/tensor-parallelism, zero marginal GPU cost |
| Model Training | Hugging Face Transformers, DeepSpeed, LoRA/QLoRA, bf16 | Efficient fine-tuning of 1–13B SLMs on available A100s |
| Agentic Orchestration | LangChain, LangGraph, LangSmith tracing | Multi-step content-gen + evaluation + storage workflows with observability |
| RAG / Vector DB | Chroma (self-hosted) | Self-hosted, no external dependency, good enough scale for launch |
| Database | Supabase (self-hosted Postgres) + S3-compatible object storage | Mature SQL + JSONB flexibility, scalable file storage |
| Speech | Self-hosted Whisper (ASR), fine-tuned TTS (e.g., FastPitch/StyleTTS2) | Control over cost, accent fine-tuning for Telugu-accented English |
| Deployment | Docker Compose / k3s on the college GPU server(s); optional cloud burst (AWS/GCP spot GPUs) only if load exceeds on-prem capacity | Zero-cost primary infra; cloud is an overflow valve, not the default |
| CI/CD | GitHub Actions — lint, unit tests, model-eval regression checks, staging deploy on merge | Keeps an open-source contributor base safe from regressions |
| Observability | Prometheus + Grafana, structured logging, GPU utilization dashboards | Track cluster health/utilization across shared college hardware |

### 3.2 AI Model Architecture

Task-specific, independently fine-tuned SLMs (favor smaller open models — Llama 3 8B, Mistral 7B,
Phi-3/3.5 — over one giant generalist model, so each can be quantized/distilled for its target
runtime):

- **Content Generation SLM** (3–8B, on-prem cloud tier) — reading passages, story prompts, quiz
  items, conversation scenarios at a target CEFR level; fine-tuned on curated English-Telugu
  parallel data + synthetic augmentation
- **Conversation SLM** (3–8B, on-prem cloud tier) — natural dialogue, context tracking, scenario
  role-play
- **Grammar & Correction SLM** (~0.5–1B, distilled for on-device) — real-time grammar checks and
  rewrite suggestions, small enough for phone-class inference
- **Evaluation SLM ("LLM Judge")** (3–8B, on-prem cloud tier) — grades essays, speaking
  transcripts, quiz answers against CEFR-aligned rubrics; also scores AI-generated content before
  it's allowed to reach a learner
- **Personalization/Ranking SLM** (~0.3–0.5B, on-device) — scores/ranks next-best-activity
  candidates from the learner's live profile

**Model Distillation Pipeline** *(new)* — larger "teacher" models (the cloud-tier Content/Eval
models) periodically generate labeled training data used to distill smaller "student" models for
on-device deployment, so on-device capability improves over time without retraining from scratch.

### 3.3 Speech & Audio

- **ASR**: self-hosted Whisper, fine-tuned on Telugu-accented English + Telugu speech
- **TTS**: fine-tuned on collected native-speaker samples for natural prosody
- **Pronunciation scoring**: forced alignment + acoustic feature comparison against reference speech
- All audio collection is opt-in, explicitly consented, and anonymized before any training use
  (see Section 8)

### 3.4 Evaluation Pipeline ("LLM Judge")

Every AI-generated artifact and every learner submission passes through an evaluation stage before
being stored or scored:
1. Content spec generated from learner profile + retrieved rulebook context (RAG)
2. Content Generation SLM produces the draft artifact
3. Evaluation SLM scores it against a rubric (level-fit, grammatical correctness, cultural
   relevance, engagement)
4. Below-threshold content is regenerated with feedback (max ~3 retries) before falling back to a
   cached alternative
5. Approved content is tagged and stored (S3 + vector DB) for delivery and reuse
6. Learner submissions (essays, speech transcripts, quiz answers) go through the same evaluator for
   scoring + personalized feedback generation

### 3.5 Repository & Engineering Practices *(new)*

Proposed monorepo layout to keep a 4–6 person team moving fast without cross-repo overhead:

```
/apps
  /web            # React + Vite PWA
/services
  /api            # FastAPI backend
  /inference      # vLLM serving configs, model registry
  /eval           # LLM-judge pipeline, rubric definitions
/packages
  /rulebook       # versioned grammar/vocab rulebook (language-pair configs)
  /shared-types   # shared TS/py schema contracts
/infra
  /docker         # Compose files for on-prem cluster
  /k3s            # lightweight k8s manifests (optional, for scaling out)
/docs
```

- License: recommend a copyleft-friendly OSS license (e.g., **AGPL-3.0** for the core platform, or
  **Apache-2.0** if the team prioritizes maximum adoption/ease of institutional embedding) — needs
  a team decision, see Open Questions
- Contribution process: CONTRIBUTING.md, issue templates, lightweight RFC process for
  architecture-level changes, CI required to pass before merge
- Language-pair extensibility: the rulebook and content-gen prompts are config-driven per language
  pair, so Telugu↔English ships first but Hindi, Tamil, Kannada, etc. can be added without
  rearchitecting

---

## Section 4 — Roadmap (6-Month Build → Public Launch, Then Continuous OSS Development)

> For the detailed sprint-by-sprint breakdown (task assignment per workstream, dependency
> management, MoSCoW prioritization, and testing/pilot phases), see
> [`docs/SPRINT_PLAN.md`](./SPRINT_PLAN.md).

### 4.1 Team (4–6 people)

Given the team size, roles are expected to overlap — this is not a 7-person hiring plan, it's a
mapping of responsibilities across the people already on the team:

| Role | Focus |
|---|---|
| ML/Infra Lead | SLM fine-tuning, vLLM serving, GPU cluster management |
| Backend Engineer(s) (1–2) | FastAPI services, agentic pipelines, DB/RAG |
| Frontend Engineer | React/Vite PWA, offline/PWA support |
| Curriculum/Linguist | Rulebook accuracy, CEFR alignment, prompt/eval rubric design |
| DevOps/Community (can be shared) | CI/CD, observability, moderation, contributor onboarding |

### 4.2 Six-Month Plan

| Phase | Timeframe | Deliverables |
|---|---|---|
| **1. Foundation** | Month 1 | Repo/CI scaffolding, auth, learner profile schema, initial assessment flow, GPU cluster + vLLM serving stood up |
| **2. Core Generation** | Month 2 | Content-Gen SLM v1 fine-tuned, Eval SLM v1, RAG rulebook pipeline, first end-to-end lesson generation |
| **3. Practice Loop** | Month 3 | Flashcards + spaced repetition, quizzes, reading/writing activities, basic analytics dashboard |
| **4. Speaking & Voice** | Month 4 | ASR/TTS integration, speaking practice sessions, pronunciation feedback, on-device grammar SLM (distilled) |
| **5. Engagement & Community** | Month 5 | Streaks, badges, leaderboards, daily game, community forum, WhatsApp bot MVP, offline/PWA caching |
| **6. Hardening & Public Launch** | Month 6 | Closed beta with real Telugu-speaking learners, bug/eval hardening, documentation, public open-source v1.0 release |

### 4.3 Beyond Month 6 (Continuous Roadmap)

Since this is an open-source project, not a project with a fixed end date:
- Institution/NGO cohort dashboards, additional language pairs (Hindi, Tamil, Kannada…)
- Model distillation cycles to keep improving on-device SLMs
- Native mobile app (React Native) reusing the same FastAPI backend
- Federated/on-device incremental personalization (stretch goal, privacy-preserving fine-tuning)
- Community governance transition (RFCs, elected/rotating maintainers) as contributor base grows

---

## Section 5 — Impact & Reach Potential

- ~500M+ Indians speak English as a second/foreign language; a large share are in rural/semi-urban
  areas with limited access to affordable, personalized instruction
- English proficiency correlates strongly with access to salaried employment and further education
  in India
- A free, open-source, native-language-aware platform removes the primary cost and relevance
  barriers that keep existing apps from reaching this population
- Because the core learner experience is free forever, success is measured in **learners reached
  and proficiency gained**, not revenue

*(Note: dollar-denominated market-sizing/TAM-SAM-SOM figures from the original draft were removed
— they implied an investor-pitch framing that doesn't match this project's non-profit, open-source
goal. If useful later for a grant application, this can be reintroduced with sourced data.)*

---

## Section 9 — Open-Source Sustainability & Governance *(replaces "funding" section)*

This project is **free for individual learners, permanently**. It is not seeking investment or
running a profit model. Sustainability comes from:

- **Compute**: primary GPU cost is $0 — the team's 4× A100 80GB college server room covers
  training and inference for the foreseeable scale. Cloud burst capacity is opt-in and only used
  if/when load exceeds on-prem capacity.
- **Operating costs** (domain, object storage, CDN, monitoring, occasional third-party APIs) are
  modest and can be covered by the team directly, university sponsorship, or community donations
  (GitHub Sponsors / Open Collective) — not user payments.
- **Optional future revenue** (explicitly never gating individual learners): institutional
  dashboards for schools/NGOs, white-label deployments, or paid certification-exam partnerships —
  evaluated only if/when maintenance costs grow beyond what donations/sponsorship cover.
- **Governance**: open license (AGPL-3.0 or Apache-2.0 — team to decide), public roadmap, RFC
  process for major changes, CONTRIBUTING guide, and a code of conduct for the community forum and
  contributor base.

---

## Section 10 — Risks & Mitigations

| Risk | Challenge | Mitigation |
|---|---|---|
| Model quality/hallucination | SLMs may generate incorrect or ungrounded content | LLM-judge evaluation + rubric-based rejection/regeneration, periodic human spot-review |
| Shared GPU contention | 4 GPUs shared across training + inference + a 4–6 person team | Scheduling/queueing (Slurm or simple reservation calendar), separate training vs. serving time windows, cloud burst as overflow |
| Speech quality for regional accents | ASR/TTS may not generalize to all Telugu-accented English | Targeted, consented audio collection; iterative fine-tuning; user feedback loop |
| Data quality (Telugu-English parallel corpora) | Limited high-quality parallel data | Synthetic data generation, community/linguist contributions, bias review before training |
| Contributor bandwidth (open source) | Small core team, uncertain community contribution volume | Clear CONTRIBUTING docs, good first issues, modular repo structure to lower entry barrier |
| Learner adoption / habit formation | Competing with established apps (Duolingo, etc.) | Native-language scaffolding, zero cost, WhatsApp entry point, community/NGO partnerships |
| Consent/privacy compliance | Handling audio/behavioral data from real learners | Explicit opt-in consent, data minimization, anonymization before training use (Section 8) |

---

## Section 11 — Data Privacy, Ethics & Consent

- **Data minimization**: collect only what's needed (profile, progress, activity logs, submissions)
- **Explicit consent**: onboarding asks separately whether a learner consents to (a) using the
  product and (b) their data being used for model training/improvement — consent is withdrawable
  at any time from account settings
- **Audio data policy**: speech samples are anonymized before any training use; learners can
  request deletion of their audio at any time
- **Minors**: if the platform is used in school/NGO cohort settings with minors, guardian/institution
  consent is required in addition to platform consent — this needs a documented policy before
  Teacher/Institution mode ships (see Open Questions)
- **Data retention**: account data retained until deletion is requested; intermediate logs purged
  after 90 days
- **Transparency**: privacy policy published in Telugu and English; learners can export their data
- **Self-hosted option**: institutions can deploy on-prem with no data leaving their servers
- **Open source**: the codebase is publicly auditable — no hidden data collection paths

---

## Section 12 — Conclusion & Immediate Next Steps

This is a real, fundable-by-effort (not by investors) production build: a 4–6 person team with
dedicated GPU infrastructure, a 6-month path to public launch, and an intentionally open-ended,
community-driven roadmap after that. The full feature vision from the original concept is kept
intact — nothing has been cut, only the framing has shifted from "startup pitch" to "open-source
production project."

**Immediate next steps:**
1. Resolve the [Open Questions](#open-questions) below as a team
2. Stand up the repo (monorepo layout, CI/CD skeleton, license decision)
3. Provision the GPU cluster for serving (vLLM) and a training environment (HF + DeepSpeed + LoRA)
4. Begin Month 1 deliverables: auth, learner profile schema, initial assessment flow
5. Start sourcing/curating the Telugu↔English rulebook and any existing parallel corpora

---

## Open Questions *(for the team to decide — flagged rather than guessed)*

1. **License**: AGPL-3.0 (stronger copyleft, protects against closed-source forks) vs. Apache-2.0
   (easier institutional adoption)? 
2. **Minors/guardian consent policy** for Teacher/Institution mode — needs a concrete policy before
   that feature ships.
3. **GPU scheduling**: is there a scheduler in place already (Slurm, k8s device plugin) for the
   4× A100 cluster, or does the team need to build a simple reservation process for training vs.
   serving contention?
4. **Vector DB choice**: confirmed self-hosted Chroma, or is a hosted Pinecone tier acceptable for
   convenience during early development?
5. **Beta cohort**: who are the first real Telugu-speaking learners for the Month 6 closed beta —
   an NGO/college partnership, or open signup?

---

*Document version 2.0 — reframed from startup-pitch draft to open-source production project per
team direction (non-profit, 6-month build, 4–6 person team, on-prem 4×A100 80GB GPU cluster).*
