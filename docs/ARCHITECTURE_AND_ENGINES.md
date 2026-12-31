# NEXUS CCEE & CMCE Academy — Architecture & Learning Engines

This document describes the architecture, profile isolation guarantees, and core learning algorithms implemented in the upgraded ITISS Companion codebase.

## 1. High-Level Architecture

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Recharts, Lucide React (zero unnecessary heavyweight packages added).
- **Code Splitting**: All route pages are lazy-loaded via `React.lazy()` and `Suspense` in `src/App.tsx`; Rollup separates `vendor-react`, `vendor-recharts`, and `vendor-icons`.
- **Offline Storage**: IndexedDB (`DB_VERSION = 4`, wrapped with `idb`) for shared read-only question banks and strictly profile-scoped student state, plus a safe versioned Service Worker (`public/sw.js`) and Web App Manifest (`public/manifest.webmanifest`).
- **Optional Cloud Layer**: Dependency-free typed Supabase GoTrue + PostgREST client (`src/services/cloud/supabase.client.ts`) and offline-first sync queue (`src/services/cloud/sync.service.ts`), paired with PostgreSQL Row Level Security schema (`supabase/migrations/0001_nexus_schema.sql`).
- **Local-Only Mode**: When `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not configured, the app stays fully functional offline using IndexedDB + salted SHA-256 local profile gating.

## 2. Profile Isolation & Authentication

Exactly two student profiles exist: `mayur` and `sakshi` (no public registration).

- **Credential Storage**: Plaintext passwords were removed from `src/config/profiles.config.ts` and replaced with salted SHA-256 digests (`src/utils/crypto.ts`).
- **Honest Auth Posture**: Client-side salted hashing prevents casual plaintext inspection of the JavaScript bundle, **not** determined offline cracking or real server-side authorization. For true multi-user confidentiality, enable **Supabase Auth** (`authMode: 'supabase'`).
- **Tab Isolation**: Active profile sessions are stored in `sessionStorage` so two browser tabs can work independently without overwriting each other's active profile.
- **State Reset on Switch**: `AppProvider` and `ExamStageProvider` are keyed by `activeProfileId` in `src/App.tsx`. Switching profiles flushes pending writes, clears profile-scoped React state, guards async loads against stale `profileId` refs, and confirms before leaving an active timed exam.
- **Composite Keys**: Every profile-owned store in IndexedDB scopes records with `${profileId}::${entityId}` or explicit `profileId` ownership checks (`attempts`, `bookmarks`, `revision_schedule`, `mistake_notes`, `personal_notes`, `study_plan_tasks`, `syllabus_progress`, `practice_presets`, `question_issues`, `sync_queue`).

## 3. Evidence-Based Mastery Algorithm (`src/services/learning/mastery.engine.ts`)

Mastery is evaluated across questions, topics, subjects, and papers — never from raw repeated correct clicks alone.

- **Bands**:
  - `not_assessed`: 0 attempts (displayed as `Not assessed`, never `0%`).
  - `beginner`: limited evidence sample.
  - `weak`: score < 50%.
  - `developing`: 50–69%.
  - `proficient`: 70–84%.
  - `strong`: 85–94%.
  - `mastered`: ≥ 95% **plus** minimum unique coverage (≥ 60%), minimum sample size (5 topic / 20 subject), and delayed retention check.
- **Confidence Weighting**: `confident` correct = 1.0, `unsure` correct = 0.7, `guessed` correct = 0.35, incorrect = 0.
- **Anti-Memorization**: First-attempt accuracy and unique-question coverage damp repeated attempts on memorized questions so re-answering one easy item cannot produce 100% mastery.

## 4. Adaptive Practice Engine (`src/services/learning/adaptive.engine.ts`)

Provides 15 one-click modes (`adaptive`, `weakness_killer`, `unseen`, `mistake_marathon`, `due_revision`, `rapid_revision`, `hard_challenge`, `practical_scenario`, `subject_wise`, `topic_wise`, `session_wise`, `mixed_ccee`, `confidence_recovery`, `mastery_verification`, `custom`).

- **Initial Adaptive Mix**: 35% weak topics, 30% strictly unseen questions, 20% previously incorrect items, 15% previously correct items due for revision.
- **Automatic Redistribution**: Any shortfall in one bucket redistributes cleanly to remaining eligible buckets.
- **Quality Guards**: Recency penalty pushes recently seen items down unless drilling mistakes; normalized stem fingerprinting suppresses near-duplicate variants within the same session; seeded PRNG (`createSeededRandom`) supports deterministic session restoration.

## 5. Spaced Repetition Engine (`src/services/learning/srs.engine.ts`)

Uses local-timezone calendar keys (`YYYY-MM-DD`, `src/utils/dates.ts`) for stable due dates across refreshes and DST transitions.

- Incorrect: `+1` day (resets consecutive correct streak).
- Correct + Guessed: `+1` day.
- Correct + Unsure: `+3` days (scaling up toward 14d on repeat success).
- Correct + Confident: `+7` days → `+14` days → `+28` days → `30–60` days.
- Classifies items into 9 buckets: `overdue`, `due_today`, `upcoming`, `frequently_incorrect`, `recently_learned`, `confidently_answered`, `correctly_guessed`, `forgotten_concepts`, `mastered_refresh`.

## 6. Daily Study Planner (`src/services/learning/planner.engine.ts`)

- Respects configured weekday/weekend minutes, per-day overrides, rest days, exam date, and revision buffer days.
- Estimates realistic workload from remaining unseen questions, recorded average answering speed + ~45s explanation review overhead, scheduled SRS reviews, mistake drills, mock examinations, and a 12% break overhead buffer.
- **Feasibility Warning**: Honestly flags unrealistic targets instead of pretending full bank coverage fits in insufficient days.
- Protects `completed` and manual tasks when regenerating schedules; redistributes overdue `pending` tasks forward onto non-rest days.

## 7. Examination Paper Mapping & Readiness (`src/data/exam-patterns.ts`, `src/services/learning/readiness.engine.ts`)

Configured technical paper structures (timers and personal pass thresholds are configurable and not claimed as official C-DAC requirements):

| Paper | Composition | Total | Readiness Weighting |
|---|---|---:|---|
| **ITISS05** | 30 NDC + 10 Compliance Audit | 40 | 75% NDC + 25% Compliance Audit |
| **ITISS06** | 40 Security Concepts | 40 | 100% Security Concepts |
| **ITISS07** | 20 Cyber Forensics + 20 PKI | 40 | 50% Cyber Forensics + 50% PKI |
| **Full CCEE Simulation** | ITISS05 + ITISS06 + ITISS07 | 120 | Combined weighted readiness |

Readiness strictly separates **Coverage**, **Accuracy**, **Mastery**, and **Readiness** and includes evidence confidence (`none` / `low` / `moderate` / `high`).

## 8. Reserved Unseen Mock Holdout Bank

- Stored in a dedicated IndexedDB store (`reserved_mock_questions`), strictly excluded from `getAllQuestions()`, `getQuestions()` (default `excludeReservedMock: true`), Topic Explorer, adaptive practice, global search, and normal exports.
- Tracks first exposure per profile (`profileMeta.exposedMockSets`) so first-exposure mock scores remain distinct from repeat attempts.
- **Current Status**: Schema, store isolation, and Mock Exam launcher UI are active; Set A (`0/120`) and Set B (`0/120`) remain unpopulated because no verified external 240-question holdout bank was supplied and low-quality placeholders were intentionally avoided.
- **Static Hosting Limitation**: On a static Vercel deployment, any question JSON placed in `public/` is downloadable from the browser. Stronger holdout confidentiality requires server-side delivery via Supabase Edge Functions or an API route.

## 9. Official Syllabus Provenance

No external PGCP-ITISS August 2026 PDF syllabus was found in the workspace. Session-wise rows in `SyllabusTrackerPage` (`src/data/syllabus.data.ts`) are transparently derived from verified `source.section` metadata inside the 1,200 CCEE practice questions. Manual "Studied" checkboxes are decoupled from demonstrated mastery.
