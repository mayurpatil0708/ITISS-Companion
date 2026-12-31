# NEXUS CCEE & CMCE Academy (ITISS Companion)

An intelligent, personalized, offline-capable examination preparation platform for **PGCP-ITISS** candidates preparing for **CCEE** and **CMCE**.

> Built as an incremental enhancement of the existing ITISS Companion repository — preserving all **8,982** existing practice questions, dual student profiles (`Mayur` and `Sakshi`), existing routes, dark/light visual identity, and Vercel deployment compatibility.

---

## Core Capabilities

- **Personalized CCEE-First Dashboard** (`/`): Track switcher, exam countdown, compact 5-subject CCEE overview (`Not assessed` until attempted), Today's Study Plan preview, data-driven Priority Actions, and one-click Continue Learning.
- **Preserved 8,982-Question Bank**:
  - **CMCE (7,782)**: FCN (2,123), COSA (2,696), Programming Concepts (1,697), IT Infrastructure & DevOps (1,266)
  - **CCEE (1,200)**: Security Concepts (400), NDC (300), PKI (200), Cyber Forensics (160), Compliance Audit (140)
  - **CCEE Difficulty Balance**: 360 foundational, 540 intermediate, 300 advanced (exact 25/25/25/25 A/B/C/D key balance)
- **Dual Profile Isolation**: Dedicated `Mayur` and `Sakshi` profiles (no public registration) with isolated attempts, bookmarks, notes, error notebook, SRS schedules, planner tasks, presets, syllabus progress, preferences, and backups.
- **15-Mode Adaptive Practice Engine** (`/ccee/adaptive`, `/practice`): Balanced adaptive mix (35% weak topics, 30% unseen, 20% incorrect, 15% due SRS with automatic quota redistribution), near-duplicate suppression, seeded determinism, saved named presets, quick count presets (`5/10/20/30/40/50/100`), and granular filters (stage, subject, topic, subtopic, session, difficulty, type, confidence, revision status).
- **Upgraded MCQ & Strict Mock Exam Experience** (`/quiz/:quizId`, `/ccee/exam`): Deadline-persisted countdown timer with background-tab sync and single auto-submit, locked pause in strict exams, confidence selector (`Confident` / `Unsure` / `Guessed`), option elimination strike-through, personal note & issue reporting, accessible non-color-only palette, `K` / `Shift+B` bookmark shortcut (zero collision with answer key `B`), and `?` shortcut dialog.
- **Reserved Unseen Mock Holdout Store**: Dedicated IndexedDB store (`reserved_mock_questions`) isolated from normal practice, search, Topic Explorer, and exports. Set A (`0/120`) and Set B (`0/120`) are schema-ready and awaiting verified question sets.
- **Evidence-Based Mastery & Paper Readiness** (`/ccee/readiness`): Multi-level mastery (`Not assessed` → `Mastered`) with confidence weighting, coverage/sample damping, delayed retention checks, and paper-weighted readiness for **ITISS05** (75% NDC / 25% Compliance Audit), **ITISS06** (100% Security Concepts), and **ITISS07** (50% Cyber Forensics / 50% PKI).
- **Spaced Repetition & Revision Center** (`/revision`): Local-date SRS scheduler (wrong `+1d`, guessed `+1d`, unsure `+3d`, confident `+7d → 14d → 28d → 30–60d`), 9 buckets, and 14-day workload calendar.
- **Error Notebook** (`/error-notebook`, `/review`): 9 mistake root-cause categories, repeat-miss tracking, unresolved/resolved/bookmark views, and takeaway notes.
- **Intelligent Study Planner & Calendar** (`/planner`, `/calendar`): Exam countdown, weekday/weekend hours, rest days, revision buffer days, realistic feasibility warning, drag-and-drop reordering, protected completed tasks, and overdue redistribution.
- **Personal Notes & Quick Revision Library** (`/notes`): Profile-scoped XSS-safe Markdown notes (`SafeMarkdown`, zero `dangerouslySetInnerHTML`) plus 13 curated CCEE quick-revision sheets.
- **Syllabus Tracker** (`/syllabus`): Session-wise CCEE entries derived transparently from verified `source.section` metadata inside the 1,200 CCEE questions, decoupling manual "Studied" checks from mastery.
- **Analytics & Mock History** (`/analytics`, `/mock-history`): Combined/CCEE/CMCE and date-range filters, 84-day activity heatmap, confidence calibration matrix, retention stats, 8 real-data milestones, and theme-aware Recharts charts.
- **Question Bank Manager & Quality Diagnostics** (`/question-bank`): Browse, import, export (excluding reserved mocks), structural quality diagnostics tab, and profile-scoped reported issues.
- **Offline / PWA & Optional Supabase Sync**: Safe versioned Service Worker (`public/sw.js`), Web App Manifest (`public/manifest.webmanifest`), offline banner, and optional Supabase Auth + PostgreSQL RLS migration (`supabase/migrations/0001_nexus_schema.sql`).

---

## Quickstart

### Prerequisites
- Node.js `>= 18`
- `pnpm` (`>= 9`)

### Commands
```bash
pnpm install --frozen-lockfile   # Install dependencies
pnpm run dev                     # Local dev server (http://localhost:5173)
pnpm exec tsc --noEmit           # TypeScript strict type-check
pnpm test                        # Run Vitest unit & integration suite
pnpm run build                   # Production build to dist/
pnpm run preview                 # Preview production bundle locally
```

---

## Authentication & Environment Variables

By default the app operates in **local-only mode** using IndexedDB and salted SHA-256 profile credential digests (no plaintext passwords bundled in source or `dist/`).

> **Security Note**: Client-side profile gating separates personal browser workspaces on a shared/personal device, but does **not** provide server-side confidentiality. To enable real authentication and cross-device cloud sync, configure Supabase Auth + PostgreSQL RLS using [`.env.example`](.env.example) and [`supabase/migrations/0001_nexus_schema.sql`](supabase/migrations/0001_nexus_schema.sql).

See [`docs/DATABASE_AND_SYNC.md`](docs/DATABASE_AND_SYNC.md) for step-by-step setup and Vercel environment variable configuration.

---

## Backups & Portability

Export or restore profile-scoped **Schema v2.0.0** JSON backups from **Settings → Study Progress Backup**. Backups never contain passwords or auth tokens, reject cross-profile imports (`Mayur` ↔ `Sakshi`), preview duplicate counts, and offer **Safe Merge** or **Replace with rollback**.

---

## Technical Documentation

- [`docs/ARCHITECTURE_AND_ENGINES.md`](docs/ARCHITECTURE_AND_ENGINES.md) — Architecture, profile isolation, mastery, adaptive engine, SRS, study planner, exam paper mapping, readiness, reserved mocks, and syllabus provenance.
- [`docs/DATABASE_AND_SYNC.md`](docs/DATABASE_AND_SYNC.md) — IndexedDB v4 schema, Supabase PostgreSQL RLS migration, and offline sync queue.
- [`docs/MIGRATION_AND_ROLLBACK.md`](docs/MIGRATION_AND_ROLLBACK.md) — Question-bank validation, backup/restore, migration safety, and rollback steps.
- [`audit/ccee-cmce-quality-report.md`](audit/ccee-cmce-quality-report.md) — Structural validation report across all 8,982 preserved practice questions.

---

## Deployment (Vercel)

Existing `vercel.json` SPA rewrites and caching headers remain intact. Deploy with build command `pnpm run build` and output directory `dist`. Add `VITE_*` variables only if enabling optional Supabase Auth and sync; never put `service_role` keys in client-side variables.
