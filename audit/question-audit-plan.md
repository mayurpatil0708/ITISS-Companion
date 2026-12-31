# ITISS Companion — Comprehensive Question Audit & Modernization Plan
**Document**: Multi-Phase Implementation and Quality Assurance Roadmap  
**Auditor**: Senior Curriculum Analyst, Software Architect & QA Lead  
**Date**: October 25, 2026  
**Status**: Phase 1 Complete; Ready for Phase 2 Execution

---

## 1. Overview & Phased Roadmap

This roadmap outlines the exact, multi-phase execution strategy to transform the ITISS Companion platform into a rigorously verified, syllabus-compliant, and technically flawless examination preparation system.

```mermaid
flowchart TD
    P1["Phase 1: Discovery & Architecture (COMPLETE)<br/>• Authoritative Syllabus Extraction<br/>• Project & Codebase Audit<br/>• Question-Bank Source Mapping<br/>• Inventory Measurement & Audit Policy"] --> P2
    P2["Phase 2: Schema & Taxonomy Alignment<br/>• Retire C-language categories in app.config and module-registry<br/>• Replace with authentic MySQL & Python taxonomy<br/>• Fix JSDOM fetch test runner compatibility<br/>• Register official syllabus topics in IndexedDB schema"] --> P3
    P3["Phase 3: Deep Question Audit & Re-Classification<br/>• Re-route 452 misclassified C-category questions<br/>• Normalize non-standard option counts (3, 5, 6, 7, 8, 84 options)<br/>• Assign 3-tier difficulty ratings (Foundational, Intermediate, Advanced)<br/>• Audit and verify answer keys against authoritative specs"] --> P4
    P4["Phase 4: Data Pipeline Overhaul & Validation<br/>• Update consolidation and validation scripts<br/>• Re-generate final production JSON banks<br/>• Validate against Zod schema and vitest test suites"] --> P5
    P5["Phase 5: UI & Workspace Experience Polish<br/>• Update Module Workspace cards to match authentic syllabus<br/>• Align Topic Explorer with official session hierarchy<br/>• End-to-end user journey verification"]
```

---

## 2. Phase-by-Phase Execution Details

### Phase 1: Syllabus Extraction, Discovery & Inventory (Current — COMPLETE)
- [x] Inspect original PDF `PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf` page by page.
- [x] Extract complete syllabus for all four CMCE modules with zero abbreviations.
- [x] Create structured JSON syllabus reference model (`audit/official-cmce-syllabus.json`).
- [x] Create human-readable syllabus document (`audit/official-cmce-syllabus.md`).
- [x] Verify all 59 pages and document all ambiguities (`audit/syllabus-extraction-verification.md`).
- [x] Audit entire application codebase, routes, storage, and tests (`audit/project-architecture-audit.md`).
- [x] Map all 217 question sources and data flow (`audit/question-bank-source-map.md`).
- [x] Measure complete inventory and identify the C-language anomaly (`audit/question-bank-inventory.json`).
- [x] Establish authoritative audit policy (`audit/question-audit-policy.md`).
- [x] Publish execution plan and progress tracker (`audit/question-audit-plan.md`, `audit/audit-progress.json`).

---

### Phase 2: Schema & Taxonomy Alignment (Next Immediate Phase)
- **Objective**: Align application configurations, TypeScript types, and registry definitions with the authoritative syllabus model, eliminating non-existent curriculum artifacts.
- **Action Items**:
  1. **Update `src/config/app.config.ts`**:
     - Remove C language references from `programming-concepts` description.
     - Update description: `"Relational database modeling, MySQL DDL/DML, queries, joins, aggregates, Python native types, data structures, OOP principles, regular expressions, system administration scripting, socket programming, and exploit fundamentals."`
  2. **Update `src/data/module-registry.ts`**:
     - Retire categories:
       - `pc-c-programming` ("C Programming, Pointers & Memory Allocation")
     - Create authentic categories matching ITISS03:
       - `pc-mysql`: `"Relational Databases & MySQL (Sessions 1–5)"`
       - `pc-python-core`: `"Python Fundamentals & Data Structures (Sessions 6–10)"`
       - `pc-python-advanced`: `"Python Scripting, OOP, Sockets & Security (Sessions 11–15)"`
  3. **Fix Test Runner JSDOM Relative Fetch Error**:
     - In `src/services/storage/indexeddb.repository.ts`, detect Node.js / JSDOM test environment before attempting relative HTTP `fetch()`, gracefully falling back to bundled seed questions without logging runtime URL parse errors.
  4. **Align `src/data/module-content.ts`**:
     - Ensure study resource links, command walkthroughs, and practical guides correspond exactly to the official CMCE sessions.

---

### Phase 3: Comprehensive Question Re-Classification & Audit
- **Objective**: Audit every question record, re-classify misrouted items, enforce 4-option standards, and assign authentic cognitive difficulty ratings.
- **Action Items**:
  1. **Re-classify the 452 C-Category Questions**:
     - Run a dedicated migration script to parse each of the 452 questions currently filed under `C Language Fundamentals`, `C Structures & File Systems`, and `C Arrays, Pointers & Memory`.
     - Route Python questions (e.g. `print(True ** False / True)`) to `pc-python-core` or `pc-python-advanced`.
     - Route SQL/DBMS questions to `pc-mysql`.
     - Route OS/NTFS questions to `COSA-WIN` or `COSA-LINUX`.
     - Route Networking/SDN questions to `FCN-SDN`.
     - Isolate and quarantine any pure C compiler questions that do not belong to the ITISS curriculum.
  2. **Normalize Anomalous Option Counts**:
     - Identify and remediate:
       - 1 question in FCN with 84 options.
       - 20 questions in IIMD with 8 options.
       - 17 questions in IIMD with 6 options.
       - 11 questions in IIMD with 7 options.
       - 67 questions with 5 options.
       - 326 questions with 3 options.
     - Convert to canonical 4-option format (`A`, `B`, `C`, `D`) or move to review quarantine.
  3. **Cognitive Difficulty Tagging**:
     - Assess all 7,337 unassigned questions (`difficulty: null`) and assign `foundational`, `intermediate`, or `advanced` based on Bloom’s taxonomy definitions in `question-audit-policy.md`.
  4. **Answer Key Verification & Explanation Generation**:
     - Verify correct answers against authoritative technical manuals.
     - Generate structured explanations and distractor rationales for any questions lacking complete `optionExplanations`.

---

### Phase 4: Data Pipeline Overhaul & Validation
- **Objective**: Ensure the automated build scripts output verified, deduplicated, and schema-compliant question banks.
- **Action Items**:
  1. **Refactor Consolidation Script (`scripts/consolidate_itiss_question_banks.py`)**:
     - Embed the authoritative syllabus model (`audit/official-cmce-syllabus.json`).
     - Update subject cues and topic rules to reflect the revised taxonomy.
  2. **Execute Full Pipeline Rebuild**:
     - Run consolidation and verification overlay scripts to generate pristine production files in `public/question-banks/final/`.
  3. **Automated Verification**:
     - Execute `bank-validator.ts` to ensure 0 schema errors.
     - Run Vitest suite (`pnpm test`) to guarantee all 8 test suites pass with 100% assertions.

---

### Phase 5: UI & Workspace Experience Polish
- **Objective**: Ensure the student-facing interface reflects the audited curriculum with elegance, clarity, and tactile depth.
- **Action Items**:
  1. **Module Workspace Updates**:
     - Verify that `ModuleWorkspacePage` renders the updated categories for Programming Concepts without any broken card layouts.
  2. **Topic Explorer Alignment**:
     - Ensure `TopicExplorerPage` displays the official session-by-session syllabus checklist.
  3. **Practice & Exam Verification**:
     - Verify that mock exams and practice mode generate balanced test papers strictly within the verified question bank.
  4. **Visual & Theme Polish**:
     - Check dark mode (Spotify/Netflix) and light mode (Apple editorial) contrast, typography, and liquid-glass indicators across all updated screens.

---

## 3. Risk Management & Safeguards

| Potential Risk | Severity | Mitigation Strategy |
| :--- | :---: | :--- |
| Accidental deletion of valid questions during C-category re-classification | HIGH | Create atomic JSON backups of `public/question-banks/final/` before executing any modification scripts. |
| Ingestion script failure causing empty question banks in IndexedDB | HIGH | Retain fallback seed banks in `src/data/seed/` and verify database question count exceeds 7,500 after ingestion. |
| Regression in existing passing Vitest test suites | MEDIUM | Run `pnpm test` after every atomic commit to verify continuous zero-breakage. |
| UI breakage on custom category badges or Lucide icons | LOW | Use fallback icon mappings and test all module workspaces across both dark and light modes. |
