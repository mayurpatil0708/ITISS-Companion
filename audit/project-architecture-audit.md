# ITISS Companion — Complete Project Architecture Audit
**Application**: ITISS Companion (Nexus Educational Platform)  
**Version**: 3.0.0 (as configured in `app.config.ts` and `package.json`)  
**Auditor**: Senior Software Architect & Data Engineer  
**Date**: October 25, 2026  
**Repository Path**: `/home/mayur/Music/AntigravityCOSA`

---

## 1. Executive Architecture Overview

ITISS Companion is a high-performance, fully client-side Single Page Application (SPA) designed to support students preparing for C-DAC’s PGCP-ITISS examinations, specifically the Centralised Mid-Course Examination (CMCE) and Course End Examination (CCEE). The application is built to run entirely offline in local or air-gapped environments via browser-native storage (IndexedDB) with zero mandatory backend server dependencies, while being deployable to serverless edge platforms like Vercel.

```mermaid
graph TD
    UI[Browser UI / React 18 SPA] --> Router[React Router v6]
    Router --> Context[App, ExamStage, Theme Contexts]
    Context --> Services[Quiz, Analytics, Validation Services]
    Services --> Repo[IndexedDB Repository / idb v8]
    Repo --> IDB[(Browser IndexedDB: nexus_cmce_database)]
    Repo -.-> Fallback[(Local Storage & Memory Cache)]
    Repo <-- Dynamic Fetch -- StaticAssets[/question-banks/final/*.json]
```

---

## 2. Technology Stack & Runtime Environment

### 2.1 Core Framework & Tooling
- **Runtime Environment**: Client-side Browser (Chrome, Firefox, Safari, Edge)
- **Frontend Framework**: React 18.3.1 (`react`, `react-dom`)
- **Build System**: Vite 6.0.7 (`@vitejs/plugin-react` 4.3.4)
- **Language**: TypeScript 5.7.3 (Strict mode, ES2022 target, bundler module resolution)
- **Package Manager**: pnpm (using `pnpm-lock.yaml`, `pnpm-workspace.yaml`, isolated store)
- **Testing Engine**: Vitest 2.1.8 with `jsdom` 25.0.1, `@testing-library/react` 16.1.0, and `@testing-library/jest-dom` 6.6.3

### 2.2 UI & Design System Architecture
- **CSS Architecture**: Tailwind CSS 3.4.17 with PostCSS 8.4.49 and Autoprefixer 10.4.20
- **Utility Libraries**: `clsx` 2.1.1 and `tailwind-merge` 2.6.0 for predictable class composition
- **Iconography**: Lucide React 0.469.0 (Dynamic tree-shakeable SVG icons)
- **Data Visualization**: Recharts 2.15.0 (Radar, Line, Area, and Bar charts for candidate analytics)
- **Validation**: Zod 3.24.1 (Schema validation for questions, options, and manifests)
- **Browser Automation Tools**: `puppeteer-core` 25.15.0 in `devDependencies` (for automated visual regression testing)

### 2.3 Visual Design System
The visual system features a dual aesthetic philosophy:
1. **Dark Theme (Default)**: Inspired by Spotify and Netflix dark aesthetics. Uses deep near-black backgrounds (`#121212`, `#0a0a0c`), graphite glass surfaces (`#18181a`, `#242428`), subtle borders (`border-white/10`), Spotify green status accents (`#1db954`), and Netflix warm red CTAs (`#e50914`).
2. **Light Theme**: Inspired by Apple editorial design. Uses warm ivory canvas (`#fbfbfd`, `#f5f5f7`), pure white cards (`#ffffff`), crisp borders (`border-black/10`), and deep charcoal typography (`#1d1d1f`).
3. **Glassmorphism & Depth**: Multi-layer backdrop filters (`backdrop-blur-md`), specular highlights, tactile button bevels, and liquid-glass indicator pills.

---

## 3. Application State & Storage Architecture

### 3.1 Storage Layer: IndexedDB Architecture
The primary persistence engine is `IndexedDBRepository` (`src/services/storage/indexeddb.repository.ts`), wrapping IndexedDB via the `idb` (v8.0.0) library.

- **Database Name**: `nexus_cmce_database`
- **Database Version**: `2`
- **Object Stores and Indexes**:
  1. `questions`:
     - **KeyPath**: `question_id` (string)
     - **Indexes**:
       - `subject` (index on `subject`)
       - `topic_id` (index on `topic_id`)
       - `difficulty` (index on `difficulty`)
  2. `attempts`:
     - **KeyPath**: `id` (UUID/string)
     - **Indexes**:
       - `startedAt` (index on start timestamp)
       - `isCompleted` (boolean index)
  3. `bookmarks`:
     - **KeyPath**: `questionId` (string)
  4. `topics`:
     - **KeyPath**: `topic_id` (string)
     - **Indexes**:
       - `subject` (index on `subject`)
  5. `metadata`:
     - **KeyPath**: `key` (e.g., `seeded_version`, stores database version timestamp)

### 3.2 Dual Schema Compatibility & Normalization
Questions in the repository support dual camelCase / snake_case properties through `normalizeQuestion()`:
- `question_id` / `id`
- `subject` / `subjectId`
- `topic_id` / `topicId`
- `subtopic_id` / `subtopicId`
- `topic` / `topicName`
- `subtopic` / `subtopicName`
- `question_text` / `question`
- `correct_option_id` / `correctOptionId` / `correctOptionIds`
- `question_type` / `questionType`
- `option_explanations` / `optionExplanations`

### 3.3 Bootstrap and Auto-Upgrade Lifecycle
When the application initializes (`questionRepository.init()`):
1. It inspects IndexedDB `questions` count.
2. If `count < 7000`, it detects that the database is either empty or contains outdated mock seed questions.
3. It purges existing questions (`clearQuestions()`) and executes `seedInitialData()`.
4. `seedInitialData()` dynamically fetches the 4 production JSON files from `/question-banks/final/`:
   - `cosa_final_question_bank.json` (2,680 questions)
   - `fundamental_computer_networks_final_question_bank.json` (2,103 questions)
   - `programming_concepts_final_question_bank.json` (1,734 questions)
   - `it_infrastructure_devops_final_question_bank.json` (1,266 questions)
   *(Total: 7,783 canonical verified questions loaded in batches of 1,000).*
5. In offline unit test or Node.js environments (where fetch to relative URL fails), it falls back to bundled seed files in `src/data/seed/`.

### 3.4 Client-Side Contexts
- **`AppContext`** (`src/context/AppContext.tsx`):
  - Manages database initialization state (`isInitialized`).
  - Caches total question count, in-progress quiz attempt, active bookmarks (`Set<string>`), and toast notifications.
  - Exposes global hotkey `Ctrl+K` / `Cmd+K` for the `CommandPalette`.
- **`ExamStageContext`** (`src/context/ExamStageContext.tsx`):
  - Manages active examination stage (`cmce` vs `ccee`).
  - Persists selection to `localStorage` key `itiss_selected_exam_stage`.
  - Determines available modules dynamically via `getModulesByStage(stage)`.
- **`ThemeContext`** (`src/context/ThemeContext.tsx`):
  - Manages `theme` (`dark` vs `light`).
  - Syncs with `localStorage` and toggles `.dark` class on `document.documentElement`.

---

## 4. Route Hierarchy & Component Mapping

The routing structure is defined in `src/App.tsx` using `react-router-dom`:

| Route Path | Page Component | Functional Purpose |
| :--- | :--- | :--- |
| `/` | `ExamSelectionPage` | High-level entrance portal: choose between CMCE and CCEE tracks. |
| `/overview` | `DashboardPage` | Legacy / direct overview dashboard across all modules. |
| `/:stage` | `ExamDashboardPage` | Stage-specific dashboard showing module cards, quick metrics, and practice shortcuts. |
| `/:stage/:moduleSlug` | `ModuleWorkspacePage` | Dedicated workspace for a single module: syllabus categories, study notes, and resources. |
| `/:stage/:moduleSlug/practice` | `PracticeSetupPage` | Module-constrained practice configurator (filter by subtopics, count, difficulty). |
| `/:stage/:moduleSlug/topics` | `TopicExplorerPage` | Syllabus hierarchy explorer and mastery checklist for that module. |
| `/:stage/:moduleSlug/exam` | `MockExamPage` | Full simulated 40-question, 60-minute module exam. |
| `/:stage/:moduleSlug/review` | `ReviewPage` | Filtered review of module questions, explanations, and bookmarks. |
| `/:stage/practice` | `PracticeSetupPage` | Stage-wide cross-module practice configurator. |
| `/:stage/exam` | `MockExamPage` | Comprehensive 160-question stage mock exam. |
| `/:stage/quiz/:quizId` | `ActiveQuizPage` | Active interactive test runner: timer, question palette, flagging, immediate feedback. |
| `/:stage/results/:attemptId` | `ResultsPage` | Detailed score report: accuracy percentage, topic breakdown, review questions. |
| `/:stage/review` | `ReviewPage` | Comprehensive question review across the stage. |
| `/:stage/analytics` | `AnalyticsPage` | Longitudinal performance trends, radar competency charts, study streaks, weak areas. |
| `/:stage/question-bank` | `QuestionBankPage` | Raw question bank browser with search, filters, and source citations. |
| `/settings` | `SettingsPage` | User preferences: candidate name, passing score threshold, dark/light theme, data reset. |

---

## 5. Domain Services & Business Logic

### 5.1 Quiz Service (`src/services/quiz/quiz.service.ts`)
- **Option Canonical Sorting**: Guarantees deterministic `A -> B -> C -> D` sequence via `sortOptionsCanonically()` unless `randomizeOptions` is explicitly enabled.
- **Attempt Generation**: `createAttempt()` queries `questionRepository.getQuestions()` based on criteria (subject, topic, difficulty, unseen, bookmarked, incorrect), shuffles if requested, slices to limit, and structures `QuizQuestionItem` records.
- **Scoring Engine**: Evaluates user answers against `correct_option_id`, calculates raw score, accuracy percentage, time spent, and generates granular breakdown per topic and difficulty.

### 5.2 Analytics Service (`src/services/analytics/analytics.service.ts`)
- **Study Streak**: `calculateStreak()` examines consecutive daily attempts.
- **Weak Areas**: Analyzes historical attempts to flag topics with accuracy below 70% as weak areas requiring targeted practice.
- **Longitudinal Trend**: Computes moving average improvement across the latest 6 completed mock exams.

### 5.3 Module Registry & Content Architecture
- **`MODULE_REGISTRY`** (`src/data/module-registry.ts`):
  - Authoritative metadata registry for 4 CMCE modules (`fundamental-computer-networks`, `programming-concepts`, `cosa`, `it-infrastructure-devops`) and 5 CCEE modules.
  - Defines module slug, hours, icons, badge colors, and category definitions.
- **`module-content.ts`** (`src/data/module-content.ts`):
  - Extensible content manifests holding PDF guides, practical lab steps, external links, and revision sheets.
  - Modules without content gracefully show a `Coming Soon` state without breaking application navigation.

---

## 6. Critical Architectural Deficiencies Identified

During this comprehensive code audit, five significant structural flaws were uncovered:

### Issue 1: Taxonomy Contamination in `module-registry.ts` and `app.config.ts`
- **Finding**: In `module-registry.ts` (lines 160–167) and `app.config.ts` (lines 61–68), the `programming-concepts` module is hardcoded with a category titled `"C Programming, Pointers & Memory Allocation"` covering `"C Language Fundamentals"`, `"C Arrays, Pointers & Memory"`, and `"C Structures & File Systems"`.
- **Impact**: As proven by the official syllabus extraction, C programming is **NOT** part of ITISS03 (which is strictly MySQL and Python). This architectural misconfiguration causes 452 misclassified questions (mostly Python, DBMS, and OS questions) to appear under non-existent C categories.

### Issue 2: Option Count and Answer Key Irregularities
- **Finding**: In `it_infrastructure_devops_final_question_bank.json`, there are questions with 8, 7, 6, and 5 options, with answer keys referencing `'F'`, `'G'`, and `'H'`. In `fundamental_computer_networks_final_question_bank.json`, one question contains 84 options.
- **Impact**: Violates the standard 4-option multiple-choice examination paradigm used in C-DAC CMCE exams, causing UI overflow and scoring confusion.

### Issue 3: Pervasive Missing Difficulty Ratings
- **Finding**: Over 90% of questions in the final question banks (`fundamental-computer-networks`: 2,081 / 2,103; `cosa`: 2,262 / 2,680; `programming-concepts`: 1,730 / 1,734; `it-infrastructure-devops`: 1,264 / 1,266) have `difficulty: null`.
- **Impact**: All these questions fall back to `'intermediate'` during ingestion, preventing candidate practice filtering by true difficulty level.

### Issue 4: JSDOM Relative Fetch Error in Test Environment
- **Finding**: During unit test execution, `IndexedDBRepository.seedInitialData()` attempts `fetch('/question-banks/final/...')`. In Node.js/JSDOM, relative URL fetch without a base host throws `TypeError: Failed to parse URL`.
- **Impact**: Although tests pass due to the fallback seed bank, console logs are cluttered with uncaught fetch errors.

### Issue 5: Disconnect Between Displayed and Actual Verified Questions
- **Finding**: In `final/manifest.json`, 7,783 questions are marked as `verified_correct`, whereas the underlying research progress report (`public/question-banks/consolidated-v2/reports/consolidation-report.json`) showed only 169 questions had undergone independent external verification.
- **Impact**: Unverified source answer keys were programmatically promoted to "verified" status during accelerated batch exports without rigorous syllabus alignment.

---

## 7. Component & Data Dependency Map

```mermaid
graph LR
    subgraph Data Stores
        IDB[(IndexedDB: questions)]
        Att[(IndexedDB: attempts)]
        BM[(IndexedDB: bookmarks)]
    end

    subgraph Service Layer
        Repo[IndexedDBRepository]
        QService[QuizService]
        AService[AnalyticsService]
    end

    subgraph User Views
        Practice[PracticeSetupPage]
        ActiveQuiz[ActiveQuizPage]
        Results[ResultsPage]
        Review[ReviewPage]
        Analytics[AnalyticsPage]
        Workspace[ModuleWorkspacePage]
    end

    IDB --> Repo
    Att --> Repo
    BM --> Repo

    Repo --> QService
    Repo --> AService

    QService --> Practice
    QService --> ActiveQuiz
    ActiveQuiz --> Results
    Repo --> Review
    AService --> Analytics
    Repo --> Workspace
```
