# ITISS Companion — Question Audit & Classification Policy
**Document**: Authoritative Quality Assurance, Verification, and Taxonomy Governance  
**Auditor**: Senior Academic Curriculum Analyst & Quality Assurance Lead  
**Date**: October 25, 2026  
**Scope**: All PGCP-ITISS CMCE Question Banks (ITISS01 through ITISS04)

---

## 1. Executive Policy Framework

This audit policy governs the verification, syllabus alignment, classification, and deduplication of every question evaluated for inclusion in the ITISS Companion preparation platform. The overarching mandate is **curriculum fidelity, technical veracity, and deterministic examination readiness**.

> [!IMPORTANT]
> **Cardinal Governance Rule**:
> No question shall be labeled "Verified" or assigned to a syllabus node merely because it belongs to general computer science or IT engineering. Every question must be defensibly traceable to an official syllabus theory topic, named laboratory assignment, or legitimate technical prerequisite.

---

## 2. Six-Tier Syllabus Alignment Taxonomy

Every candidate question must be evaluated and classified into exactly one of six distinct alignment tiers:

```mermaid
graph TD
    Q[Candidate Question] --> Eval{Curriculum Evaluation}
    Eval -->|Directly Named in Syllabus| T1[Tier 1: Direct Syllabus Scope]
    Eval -->|Required by Lab Assignment| T2[Tier 2: Practical Lab Scope]
    Eval -->|Defensible Supporting Prerequisite| T3[Tier 3: Legitimate Prerequisite]
    Eval -->|Relevant Subject, Unstated Scope| T4[Tier 4: Unsupported General Knowledge]
    Eval -->|Belongs to CCEE or Outside ITISS| T5[Tier 5: Explicitly Out of Scope]
    Eval -->|Malformed / Unresolvable| T6[Tier 6: Quarantined / Malformed]
```

### Tier 1: Direct Syllabus Scope (`in_scope_direct`)
- **Definition**: The concept, command, protocol, service, or theoretical principle is explicitly named in the official CMCE syllabus document.
- **Criteria**: Wording or technology matches syllabus sessions (e.g., OSPF, BGP peering, Active Directory FSMO roles, Docker Compose, Terraform state, MySQL `GROUP BY`).
- **Disposition**: Fully eligible for mock exams, practice sets, and topical revision.

### Tier 2: Practical Lab Scope (`in_scope_lab`)
- **Definition**: The concept is not explicitly highlighted in theory bullets, but is directly required to execute, configure, or troubleshoot a named lab assignment.
- **Criteria**: Lab-specific parameters, utilities, commands, or tools (e.g., Mininet `--topo linear`, `wbadmin` system state recovery, `ansible -m ping all`, Node Exporter port 9100, `exportfs` for NFS).
- **Disposition**: Fully eligible; tagged with specific lab identifier (e.g., `CMCE-FCN-S20-LAB`).

### Tier 3: Legitimate Supporting Prerequisite (`in_scope_prerequisite`)
- **Definition**: A foundational concept strictly necessary to comprehend or solve a Tier 1 or Tier 2 syllabus requirement.
- **Criteria**: Binary / hexadecimal math for IP subnetting; basic HTTP request methods (`GET`, `POST`) for IIS/Apache/REST; process states and signals for Linux process management.
- **Disposition**: Eligible, but restricted to foundational/intermediate difficulty tags; must not exceed 10% of any mock exam.

### Tier 4: Unsupported General Knowledge (`out_of_scope_unsupported`)
- **Definition**: The question tests concepts commonly taught in computer science or generic IT, but which are not required or mentioned in the official PGCP-ITISS curriculum.
- **Criteria**: Advanced C/C++ memory management, Java programming, React/Vue frontend frameworks, generic non-AWS cloud platforms (Azure/GCP specific CLI tools), or complex discrete mathematics.
- **Disposition**: Ineligible for CMCE mock exams. Quarantined in secondary practice pools or archived.

### Tier 5: Explicitly Out of Scope / Cross-Track Leakage (`out_of_scope_ccee`)
- **Definition**: The question tests material belonging to the second exam stage (CCEE) or other PG diplomas.
- **Criteria**: Digital forensics (FTK Imager, bit rot, Autopsy), Public Key Infrastructure (XCA, FIPS 140-2, FIDO), Compliance Audit (ISO 27001, GDPR, HIPAA, SOX), or Aptitude & Verbal Reasoning.
- **Disposition**: Strict quarantine. Must never leak into CMCE practice sets.

### Tier 6: Quarantined / Malformed / Ambiguous (`quarantined_malformed`)
- **Definition**: Questions that fail structural validity or contain irreconcilable technical defects.
- **Criteria**:
  - Missing question text or truncated options.
  - Option count is neither 4 (standard MCQ) nor 2 (legitimate True/False).
  - Correct answer key references an option letter that does not exist.
  - Multiple contradictory correct answers with conflicting technical authority.
- **Disposition**: Excluded from active student runtime (`public/question-banks/final/`).

---

## 3. Option Standardization & Structural Integrity Rules

### 3.1 Canonical 4-Option Paradigm
1. **Target Structure**: Every standard question must have exactly four mutually exclusive options labeled `A`, `B`, `C`, and `D`.
2. **True / False Exception**: Binary questions with exactly two options (`A: True`, `B: False`) are permitted if technically valid.
3. **Anomalous Option Counts**:
   - Any question with 3 options must be evaluated: either supplement with a plausible distractor based on the syllabus or quarantine.
   - Any question with 5, 6, 7, 8, or 84 options (discovered in raw IIMD and FCN banks) must be normalized down to 4 canonical options or moved to quarantine.

### 3.2 Canonical Option Ordering
- Display options must follow alphabetical order (`A`, `B`, `C`, `D`) deterministically across the platform unless the candidate explicitly enables the "Randomize Option Order" practice toggle.
- Option keys (`id`) must remain invariant. When randomized display is active, option tracking references the stable ID to preserve answer integrity.

---

## 4. Technical Answer Key Verification Policy

### 4.1 Verification Evidence Hierarchy
Every question’s correct answer must be supported by recorded provenance:
1. **Level 1 (Highest)**: **Authoritative Technical Specification / Documentation** (RFC standards, Linux man pages, Microsoft Learn documentation, Python official docs, MySQL 8.0 Reference Manual).
2. **Level 2**: **Explicit Textbook / Courseware Key** (Forouzan *Data Communications*, Emmett Dulaney *Linux All-In-One*, Downey *Learning with Python*).
3. **Level 3**: **Explicit Text Answer Marker in Source PDF** (`answerEvidenceOrigin: pdf_text_answer_key`).
4. **Level 4**: **Visual Highlight Annotation** (`highlight_annotation` - requires human or high-confidence vision confirmation due to common scanning offset artifacts).
5. **Level 0 (Unacceptable)**: **Heuristic Guesswork / Unverified Promotion** — Questions with no explicit key must never be automatically promoted to "verified" status.

### 4.2 Handling Conflicting Answer Keys
When two extracted sources for the same question present conflicting answer keys:
1. Cross-reference the question against authoritative documentation (RFC, man page, official documentation).
2. If one answer is technically factual and the other is verifiably incorrect, update the canonical question with the correct answer, document the error in `reports/answer-corrections.json`, and provide a comprehensive explanation.
3. If the question prompt is intrinsically ambiguous or depends on an outdated technical context, flag it as `ambiguous` and route to quarantine.

---

## 5. Duplicate Detection & Canonical Clustered Merging

### 5.1 Deduplication Methodology
1. **Text Normalization**:
   - Lowercase string conversion.
   - Strip punctuation, special characters, and LaTeX escape tokens.
   - Collapse consecutive whitespace, tabs, and newlines.
2. **Cluster Matching**:
   - Normalized question text exact match.
   - Option-set invariant matching (comparing sorted option text hashes).
3. **Single Canonical Record**:
   - The clearest, best-formatted transcription becomes the canonical master record.
   - All source occurrences are aggregated in the `source.files` array to preserve full historical lineage.

---

## 6. Three-Tier Cognitive Difficulty Framework

Question difficulty must be assigned based on Bloom's Revised Cognitive Taxonomy and operational complexity:

| Level | Identifier | Target Cognitive Depth | Practical Scenario Example |
| :--- | :--- | :--- | :--- |
| **Foundational** | `foundational` | **Recall & Recognition**: Standard port numbers, definitions, acronyms, default configuration paths, basic CLI flags. | "Which protocol operates on UDP port 53?" or "What does AD DS stand for?" |
| **Intermediate** | `intermediate` | **Comprehension & Calculation**: Subnet mask calculation, routing table evaluation, permission octal arithmetic, simple Bash/Python script execution trace. | "Given 192.168.1.0/24, what is the maximum number of usable hosts on a /27 subnet?" or "What is the output of `chmod 754 file.txt`?" |
| **Advanced** | `advanced` | **Analysis, Synthesis & Troubleshooting**: Multi-service failure scenarios, regex debugging, container networking faults, complex CI/CD pipeline issues. | "Session 25 scenario: Web server is down after update, SSH fails for some users, and backup script terminates with error code 127. Diagnose root cause." |

---

## 7. Mandatory Governance on the C-Language Defect

### 7.1 Background & Root Cause
Previous automated ingestion scripts mapped questions based on loose keyword matches (`syntax`, `data type`, `operator`, `pointer`, `structure`). Because the website taxonomy mistakenly defined C-programming categories under `programming-concepts`, 452 questions were dumped into C-language categories.

### 7.2 Resolution Policy
1. **Permanent Category Retirement**: The following three categories are permanently abolished from the website and database:
   - `C Language Fundamentals`
   - `C Structures & File Systems`
   - `C Arrays, Pointers & Memory`
2. **Re-classification Workflow for the 452 Questions**:
   - **Python Expressions**: All Python output prediction and syntax questions (e.g., `print(True ** False / True)`) must be reassigned to `APC-PYTHON` (Python Language Essentials or Python Advanced).
   - **Database & SQL**: All SQL keyword and transaction questions must be reassigned to `APC-MYSQL` (SQL Queries & DDL/DML or DBMS Architecture).
   - **Operating System Concepts**: All file system and OS questions (e.g., NTFS full form, ADDS database structure) must be transferred to Module 2 (`COSA-WIN` or `COSA-LINUX`).
   - **Networking Concepts**: All networking questions (e.g., SDN provisioning) must be transferred to Module 1 (`FCN-SDN`).
   - **Genuine C Syntax Questions**: The 2 isolated questions mentioning C functions (`printf`, `malloc`) from Python Session 15/16 security context must be tagged under Python Exploit Development or quarantined if purely testing C compiler semantics.
