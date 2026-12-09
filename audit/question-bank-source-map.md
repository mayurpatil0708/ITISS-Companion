# Question-Bank Source Map & Data Flow Architecture
**Document**: Authoritative Source Mapping and Ingestion Lineage  
**Auditor**: Senior Data Engineer & Software Architect  
**Date**: October 25, 2026  
**Repository**: `/home/mayur/Music/AntigravityCOSA`

---

## 1. Complete Question Source Inventory

Across the filesystem and repository, questions exist in four distinct tiers:
1. **Raw Document Materials** (PDFs, DOCX, TXT in `/home/mayur/Music/Material/CCEE/`)
2. **Raw Extracted JSON Banks** (214 JSON files in `/home/mayur/Music/Material/CCEE/SORTED/extrated/question_banks/`)
3. **Staging / Consolidated v2 Banks** (`public/question-banks/consolidated-v2/`)
4. **Active Runtime Final Banks** (`public/question-banks/final/`)
5. **Bundled Fallback Seed Banks** (`src/data/seed/` and `public/question-banks/`)

```mermaid
flowchart TD
    RawDocs["Raw Source Documents (PDFs, DOCX)<br/>120+ files in /Music/Material/CCEE/"] --> Extractor["Poppler & Document Extractor Scripts"]
    Extractor --> ExtractedJSON["Raw Extracted JSON Files<br/>214 files, 13,070 question occurrences"]
    SeedJSON["Bundled Legacy Seed Files<br/>3 files, 446 question occurrences"] --> Consolidator
    ExtractedJSON --> Consolidator["consolidate_itiss_question_banks.py<br/>Duplicate detection, canonical merging"]
    Consolidator --> ConsolidatedV2["consolidated-v2 Staging<br/>8,208 Canonical Questions"]
    ConsolidatedV2 --> BatchResearch["apply_itiss_research_progress.py<br/>Automated verification overlay"]
    BatchResearch --> FinalBanks["public/question-banks/final/<br/>7,783 Active Questions + 425 Review"]
    FinalBanks --> SeedFetcher["IndexedDBRepository.seedInitialData()"]
    SeedJSON -. Offline Fallback .-> SeedFetcher
    SeedFetcher --> IDB[("IndexedDB: nexus_cmce_database")]
    IDB --> UIViews["React UI (Practice, Exam, Explorer, Analytics)"]
```

---

## 2. Source-by-Source Breakdown

### Tier 1: Raw Document Materials (`/home/mayur/Music/Material/CCEE/`)
- Contains subject-wise legacy material used across CDAC exams:
  - `FCN/`: 60+ PDFs and DOCX files (OSI, Subnetting, RIP, OSPF, VLANs, SDN, etc.)
  - `COSA PPR/`, `Os/`, `COSA/`: 80+ PDFs and DOCX files (Linux commands, boot process, LVM, Windows AD DS, GPO, PowerShell, etc.)
  - `PC/`: 30+ PDFs and DOCX files (Python MCQs, MySQL queries, DBMS fundamentals)
  - `IITM PPR/`, `Dcm/`: 25+ PDFs and DOCX files (ITIL Foundation, Data Center Management, DevOps mock papers)
- *Note*: An empty directory `/home/mayur/Music/Material/CMCE/` exists, demonstrating that earlier question preparation grouped CMCE and CCEE question sources together under the `CCEE/` parent directory.

### Tier 2: Extracted Raw JSON Files (`/home/mayur/Music/Material/CCEE/SORTED/extrated/question_banks/`)
This is the machine-extracted intermediate tier created by batch OCR and text extraction scripts.
- **Total Files**: 214 JSON files
- **Total Raw Question Occurrences**: 13,070
- **Directory Breakdown**:
  1. `cosa/`: 77 files | 4,416 raw question records
  2. `fcn/`: 61 files | 3,606 raw question records
  3. `iimd/`: 47 files | 2,857 raw question records
  4. `pc/`: 29 files | 2,191 raw question records
- **Data Format**: Each file contains an array of question dictionaries with fields: `question`, `options` (text array or label-value dicts), `correct_answer` or `answer`, `page`, `source_document`, `question_id`.

### Tier 3: Bundled Fallback Seed Files (`src/data/seed/` and `public/question-banks/`)
Legacy question sets originally created for offline prototype testing:
1. `linux_question_bank.json`: 204 questions (Linux commands, administration)
2. `windows_question_bank.json`: 218 questions (Windows Server, AD DS, GPO)
3. `cross_platform_question_bank.json`: 24 questions (Samba, NFS, LDAP, Kerberos)
- **Total Fallback Seed Records**: 446 questions across 3 files.

### Tier 4: Consolidated-v2 Staging (`public/question-banks/consolidated-v2/`)
Produced by `scripts/consolidate_itiss_question_banks.py` by aggregating Tier 2 and Tier 3 (13,516 total occurrences):
- **Exact Duplicate Groups**: 1,518 groups
- **Occurrences Merged**: 5,308 redundant occurrences collapsed into canonical records
- **Total Canonical Questions**: 8,208
- **Subject Distribution**:
  - `cosa.json`: 2,881 canonical questions
  - `fundamental-computer-networks.json`: 2,221 canonical questions
  - `programming-concepts.json`: 1,755 canonical questions
  - `it-infrastructure-devops.json`: 1,351 canonical questions
- **Detailed Sub-Directories**:
  - `cmce/`: All 8,208 canonical questions
  - `review/cmce/`: 8,039 questions flagged as pending independent research
  - `review/quarantine/cmce/`: 1 question quarantined due to malformed options
  - `verified-quiz/cmce/`: 169 thoroughly researched questions with comprehensive explanations
  - `reports/`: 40+ granular audit logs, including `input-inventory.json`, `consolidation-report.json`, `duplicate-report.json`, and `source-references.json`.

### Tier 5: Active Runtime Final Banks (`public/question-banks/final/`)
The active production banks loaded by the website at runtime via `IndexedDBRepository.seedInitialData()`:
1. `cosa_final_question_bank.json`: 2,680 questions (381 MB uncompressed)
2. `fundamental_computer_networks_final_question_bank.json`: 2,103 questions (299 MB uncompressed)
3. `programming_concepts_final_question_bank.json`: 1,734 questions (227 MB uncompressed)
4. `it_infrastructure_devops_final_question_bank.json`: 1,266 questions (196 MB uncompressed)
- **Total Active Runtime Questions**: 7,783
- **Quarantined / Review Difference**: 425 questions (8,208 canonical - 7,783 active = 425 excluded from final production bank).

---

## 3. Data Schema & Field Identification

### 3.1 Question Identifier Format
- **ID Structure**: Stable SHA-256 derived hex string prefixed with module code:
  - FCN: `fcn-[16-char-hex]` (e.g., `fcn-0005a3962b95764d`)
  - COSA: `cosa-[16-char-hex]` (e.g., `cosa-0009ec87b926487e`)
  - PC: `pc-[16-char-hex]` (e.g., `pc-0040273fc60b2f7f`)
  - IIMD: `itid-[16-char-hex]` (e.g., `itid-00155b9e0f6b3cf1`)
- **Option ID Structure**: Canonical uppercase English letters: `'A'`, `'B'`, `'C'`, `'D'`.
- **Correct Answer Keys**:
  - Primary field: `correctOptionId` (single string, e.g. `'A'`)
  - Dual compatibility: `correct_option_id` (mirrored by repository normalization)
  - Array field: `correctOptionIds` (`['A']`)
- **Explanations**:
  - Global rationale: `explanation` (string)
  - Distractor rationales: `optionExplanations` (`Record<string, string>` mapping `'A'`, `'B'`, `'C'`, `'D'` to specific explanations of why an option is correct or incorrect).
- **Source Citation Metadata**:
  - `source`: Object containing `files` array with `filename`, `sourceJson`, `sourcePdf`, `page`, `originalQuestionId`, `sourceQuestionNumber`, `sourceSubjectFolder`, `answerEvidenceOrigin`, and `answerEvidenceSummary`.

---

## 4. Question Data Flow & Lifecycle in the Website

```mermaid
sequenceDiagram
    participant User as Candidate / Browser
    participant App as React Context (AppContext)
    participant Repo as IndexedDB Repository
    participant IDB as IndexedDB (nexus_cmce_database)
    participant FinalJSON as Static Assets (/question-banks/final/*.json)

    User->>App: Opens Application
    App->>Repo: questionRepository.init()
    Repo->>IDB: count('questions')
    alt Database Empty or Count < 7000
        Repo->>FinalJSON: fetch('*.json') [4 CMCE Banks]
        FinalJSON-->>Repo: 7,783 Verified Questions
        Repo->>IDB: saveQuestions(loadedQuestions) [Chunks of 1000]
        Repo->>IDB: put('metadata', seeded_version='2.0.0')
    else Database Already Seeded (>= 7000)
        Repo-->>App: Ready (IndexedDB populated)
    end
    App-->>User: Renders Dashboard with Live Counts
```

### 4.1 How Question Status and Attempts are Computed
- **Attempt Tracking**: When a user answers a question in `ActiveQuizPage`, an `AttemptRecord` is created and stored in IndexedDB `attempts` store.
- **Attempted vs Unattempted**: `IndexedDBRepository.getQuestions({ selection: 'unseen' })` scans all historical attempts in the `attempts` store, collects unique `questionId`s that have `selectedOptionId != null`, and filters the question set.
- **Incorrect Questions**: `selection: 'incorrect'` identifies question IDs where `selectedOptionId !== originalQuestion.correct_option_id`.
- **Bookmarks**: Stored as records `{ questionId, bookmarkedAt, notes }` in IndexedDB `bookmarks` store. Toggling adds or deletes by `questionId`.
- **Live Counts vs Static Numbers**:
  - In `AppContext`, `totalQuestionsCount` is computed from `questionRepository.getAllQuestions().length` (dynamic live query).
  - In `MODULE_REGISTRY` (`module-registry.ts`), `questionCount` on category objects is an optional static estimate. However, `ModuleWorkspacePage` and `TopicExplorerPage` query IndexedDB dynamically to show actual questions available per category.

---

## 5. Architectural Findings & Discovered Overlaps

1. **Overlapping Questions Across Source Files**:
   - Out of 13,516 raw occurrences, **5,308 occurrences (39.3%) were exact duplicates** across multiple PDF files (e.g., questions appearing in session notes, practice sheets, and mock exams simultaneously).
   - In 2 instances, conflicting answer keys existed across different source files (`conflictingAnswerGroups: 2`), which were safely reconciled by favoring files with explicit PDF text answer keys over highlight annotations.
2. **Authoritative Master Source**:
   - The authoritative reference model is now established as `audit/official-cmce-syllabus.json`, extracted directly from `PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf`.
   - The staged repository `public/question-banks/consolidated-v2/cmce/` contains the exhaustive superset of 8,208 canonical questions.
   - The production directory `public/question-banks/final/` contains the 7,783 currently active runtime questions.
