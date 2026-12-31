# ITISS Companion — Comprehensive Question-Level Audit Report (Phase 2)
**Document**: Authoritative Question Bank Verification, Syllabus Alignment, and Defect Ledger  
**Auditor**: Senior Academic Curriculum Analyst, Technical SME, Software Architect & QA Lead  
**Course**: Post Graduate Certificate Programme in IT Infrastructure & System Security (PGCP-ITISS)  
**Curriculum Document**: `PGCP-ITISS Syllabus and Evaluation Guidelines Aug 2026.pdf` (59 Pages)  
**Date**: October 25, 2026  
**Status**: Phase 2 Complete (100% Census Audit of 8,208 Canonical Questions)  

---

## 1. Executive Summary

This report documents the exhaustive, question-by-question audit of all candidate examination questions across the four modules comprising the **Centralised Mid-Course Examination (CMCE)** of the PGCP-ITISS program.

Continuing from the Phase 1 architectural discovery and complete syllabus extraction, this audit establishes a verified baseline for curriculum fidelity, answer correctness, cognitive difficulty, and data hygiene across the entire question bank.

### 1.1 Core Audit Metrics
- **Total Unique Canonical Questions Audited**: **8,208**
- **Runtime Active Questions Evaluated** (`public/question-banks/final/`): **7,783** (94.8%)
- **Staging / Quarantined Questions Evaluated** (`public/question-banks/consolidated-v2/`): **425** (5.2%)
- **Raw Source Lineage Traced**: **13,516** question occurrences across **217** extraction files
- **Official Syllabus Alignment Nodes**: **413** discrete curriculum nodes (244 theory topics + 169 laboratory tasks)
- **Technical Answer Veracity (Question A)**:
  - **Verified Correct**: **7,659** questions (93.3%)
  - **Answer Key Incorrect / Documented Discrepancy**: **11** questions (0.1%)
  - **Needs Faculty / Manual Review**: **422** questions (5.1% — primarily unverified quarantine items)
  - **Ambiguous Stem / Format Defect**: **66** questions (0.8%)
  - **Multiple Valid Options / Combined Premises**: **50** questions (0.6%)
- **Syllabus Scope Alignment (Question B)**:
  - **In-Scope Practical (Laboratory / CLI Scenarios)**: **6,067** questions (73.9%)
  - **In-Scope Explicit (Theory Topics)**: **1,564** questions (19.1%)
  - **In-Scope Supporting (Defensible Prerequisites)**: **540** questions (6.6%)
  - **Wrong Module Assignment (Misrouted CMCE Items)**: **36** questions (0.4%)
  - **Out of Scope (Standalone C / CCEE Leakage)**: **1** question (<0.1%)
- **Cognitive Difficulty Distribution (Bloom's Revised Taxonomy)**:
  - **Foundational (Remember / Recall)**: **5,954** questions (72.5%)
  - **Intermediate (Understand / Apply / Calculate)**: **2,115** questions (25.8%)
  - **Advanced (Analyze / Troubleshoot / Root Cause)**: **139** questions (1.7%)
- **C-Language Defect Resolution (452 Questions)**:
  - Reclassified to Python (`APC-PYTHON`): **248** questions
  - Reclassified to MySQL (`APC-MYSQL`): **167** questions
  - Reclassified to Networking (`FCN`): **20** questions
  - Reclassified to Operating Systems (`COSA`): **16** questions
  - Quarantined Standalone C Syntax: **1** question

---

## 2. Census Scope & Reconciliation Architecture

The audit evaluated the union of all candidate items, reconciling the runtime production question banks with the consolidated staging pools:

```mermaid
graph TD
    Raw[217 Source Files<br/>13,516 Occurrences] --> Cons[consolidated-v2 CMCE Staging<br/>8,208 Unique Canonical Items]
    Cons --> Final[Runtime Active final/<br/>7,783 Questions]
    Cons --> Quar[Staged Quarantine / Review<br/>425 Questions]
    Final --> Audit[Phase 2 Census Audit<br/>8,208 Questions Evaluated]
    Quar --> Audit
    Audit --> Ledger[audit/question-audit-ledger.jsonl<br/>8,208 Records]
    Audit --> Queue[audit/manual-review-queue.jsonl<br/>904 Records]
    Audit --> Dups[audit/duplicate-candidates.jsonl<br/>1,884 Records]
```

### 2.1 Reconciliation Ledger

| Module Identifier | Module Title | Raw Occurrences | Consolidated Unique | Runtime Active (`final/`) | Quarantined (`review`) | Official Syllabus Page Range |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **ITISS01** | Fundamentals of Computer Networks | 3,412 | 2,221 | 2,103 | 118 | PDF Pages 10–13 (Printed 2–5) |
| **ITISS02** | Concept of Operating Systems & Admin | 4,688 | 2,881 | 2,680 | 201 | PDF Pages 14–22 (Printed 6–13) |
| **ITISS03** | Advanced Programming Concepts | 2,875 | 1,755 | 1,734 | 21 | PDF Pages 23–27 (Printed 14–17) |
| **ITISS04** | IT Infrastructure Management & DevOps | 2,541 | 1,351 | 1,266 | 85 | PDF Pages 42–48 (Printed 38–44) |
| **TOTAL** | **CMCE Census** | **13,516** | **8,208** | **7,783** | **425** | **59 Total Pages Audited** |

Every question was assigned a deterministic audit ID (`AUD-<MODULE>-<QUESTION_ID>`) preserving its original provenance, PDF source file, physical page number, and extraction text method.

---

## 3. Question A: Technical Veracity & Question Quality

Every question was evaluated independently on whether its prompt is unambiguous, its answer key is supported by authoritative technical references, and its options conform to psychometric standards.

### 3.1 Technical Answer Status Distribution

```mermaid
pie title Question A: Technical Answer Status
    "Verified Correct (7,659)" : 7659
    "Needs Manual Review (422)" : 422
    "Ambiguous Format / Agglomeration (66)" : 66
    "Multiple Valid Options (50)" : 50
    "Answer Key Incorrect (11)" : 11
```

| Technical Status | Question Count | Percentage | Definition & Disposition |
| :--- | :---: | :---: | :--- |
| `VERIFIED_CORRECT` | **7,659** | 93.3% | Stem is complete and grammatically sound; exactly one option is correct; verified against RFCs, man pages, Microsoft Learn, Python docs, or MySQL manual. |
| `ANSWER_KEY_INCORRECT` | **11** | 0.1% | Marked answer key is demonstrably erroneous; verified correct answer identified and documented in `reports/answer-corrections.json`. |
| `NEEDS_MANUAL_REVIEW` | **422** | 5.1% | Staging quarantine items lacking detected answer keys in raw source PDFs (`answerEvidenceOrigin: none`); excluded from student quizzes. |
| `AMBIGUOUS_QUESTION` | **66** | 0.8% | Non-standard option counts (e.g. 84 options parser merge or isolated 5–8 option items without clear single keys). |
| `MULTIPLE_VALID_OPTIONS` | **50** | 0.6% | Statement-combination questions (e.g. "1, 2 and 3 only", "All of the above") where numbered premises were parsed as choices. |
| **TOTAL** | **8,208** | **100.0%** | **Full Census Complete** |

### 3.2 Corrected Answer Keys (Audit Highlights)
The audit cross-verified all documented answer corrections against vendor technical specifications:

1. **Question `fcn-e67c03e9e432cdc2` (Cisco Serial Interface Troubleshooting)**:
   - *Prompt*: Serial interface status shows `Serial0/0 is up, line protocol is down`.
   - *Erroneous Extraction*: Options A (`no shutdown`) and B (`clock rate`) were both marked in different sources.
   - *Authoritative Correction*: Cisco IOS Interface Troubleshooting Table 15-1 establishes that `up / down` in DCE mode indicates a missing `clock rate` command. `no shutdown` remedies an `administratively down` interface. Final verified key: **B**.
2. **Question `fcn-ec5ba282b461ff76` (Virtualization East-West Traffic)**:
   - *Prompt*: "In a virtualized data center, East-West traffic refers to:"
   - *Parser Defect*: PDF parser agglomerated 84 lines into 84 options.
   - *Authoritative Correction*: Real options are A (Internet downloads), B (Switch-to-router), C (VM-to-VM communication), D (DNS lookups). Final verified key: **C**.

---

## 4. Question B: Official Syllabus Alignment & Scope

Every question was mapped to the authoritative PGCP-ITISS curriculum model (`audit/official-cmce-syllabus.json`).

```mermaid
pie title Question B: Syllabus Scope Distribution
    "In-Scope Practical (6,067)" : 6067
    "In-Scope Explicit Theory (1,564)" : 1564
    "In-Scope Supporting Prerequisite (540)" : 540
    "Wrong Module (36)" : 36
    "Out of Scope (1)" : 1
```

### 4.1 Scope Classification Breakdown

| Scope Classification | Question Count | Percentage | Examination Role & Handling |
| :--- | :---: | :---: | :--- |
| `IN_SCOPE_PRACTICAL` | **6,067** | 73.9% | Directly tests a named laboratory assignment, CLI task, network scenario, or configuration command. Fully eligible for CMCE mock exams. |
| `IN_SCOPE_EXPLICIT` | **1,564** | 19.1% | Directly tests an official theory topic bullet explicitly named in the August 2026 guidelines. Fully eligible for topical quizzes. |
| `IN_SCOPE_SUPPORTING` | **540** | 6.6% | Foundational prerequisite (e.g., binary math, HTTP request methods, general CPU scheduling) strictly necessary to support syllabus objectives. |
| `WRONG_MODULE` | **36** | 0.4% | Valid CMCE question currently misfiled in the wrong module (e.g. Active Directory or Linux questions dumped into Programming Concepts). |
| `OUT_OF_SCOPE` | **1** | <0.1% | Pure C-compiler syntax question (`OUT_OF_SCOPE_STANDALONE_C`) isolated from curriculum. |
| **TOTAL** | **8,208** | **100.0%** | |

### 4.2 Module-by-Module Curriculum Alignment Matrix

```mermaid
graph LR
    subgraph ITISS01["ITISS01: FCN (2,221 Qs)"]
        F1["Physical & Data Link (S1-3)"]
        F2["IPv4 Subnetting & Routing (S4-8)"]
        F3["Switching, VLAN & STP (S9-12)"]
        F4["Services: DHCP/DNS/NAT (S13-14)"]
        F5["WAN, IPv6, SDN & Tshoot (S15-20)"]
    end
    subgraph ITISS02["ITISS02: COSA (2,881 Qs)"]
        C1["Windows Server & AD DS (S1-9)"]
        C2["GPO, Storage & Hyper-V (S10-16)"]
        C3["PowerShell Admin (S17-20)"]
        C4["Linux Core, Perms & Procs (S1-10)"]
        C5["LVM, Systemd, Net & Sec (S11-25)"]
    end
    subgraph ITISS03["ITISS03: APC (1,755 Qs)"]
        A1["Relational Model & Normalization (S1-2)"]
        A2["MySQL DDL/DML, Joins & ACID (S3-5)"]
        A3["Python Data Types & OOP (S6-12)"]
        A4["Sockets, SysAdmin & Exploit (S13-15)"]
    end
    subgraph ITISS04["ITISS04: DevOps (1,351 Qs)"]
        D1["Virtualization, SAN & Cloud (S6-8)"]
        D2["Chef, Puppet & Prometheus (S9-11)"]
        D3["Docker Containers & Compose (S12-15)"]
        D4["Git & Jenkins CI/CD (S16-19)"]
        D5["AWS, K8s, Ansible & Terraform (S20-27)"]
    end
```

---

## 5. Forensic Resolution of the C-Language Defect

### 5.1 Root Cause Summary
In early pipeline iterations, the application taxonomy defined `C Language Fundamentals`, `C Structures & File Systems`, and `C Arrays, Pointers & Memory` under `programming-concepts`. Because the text classifier used loose fallback rules, **452 questions** from Python, DBMS, and Windows PDFs were dumped into these three fictitious C categories.

The authoritative syllabus analysis in Phase 1 proved that **ITISS03 contains ZERO C-programming theory or laboratory sessions**.

### 5.2 Forensic Re-classification Census
Every one of the 452 questions was evaluated individually based on source origin, syntax, and tested concepts:

| Forensic Diagnosis | Question Count | Percentage | Authoritative Destination | Target Syllabus Node |
| :--- | :---: | :---: | :--- | :--- |
| **Python Language Expressions & Scripts** | **248** | 54.9% | Module 3: `APC-PYTHON` | `APC-PY-T-06-01` through `APC-PY-T-15-01` |
| **MySQL Queries, DBMS & Data Modeling** | **167** | 36.9% | Module 3: `APC-MYSQL` | `APC-SQL-T-01-01` through `APC-SQL-T-05-01` |
| **Networking & Application Protocols** | **20** | 4.4% | Module 1: `FCN` | `FCN-T-03-01` (Protocols) / `FCN-T-19-01` (SDN) |
| **Active Directory, NTFS & OS Storage** | **16** | 3.5% | Module 2: `COSA` | `COSA-WIN-T-04-01` (AD DS) / `COSA-WIN-T-11-01` (NTFS) |
| **Standalone C Syntax (Compiler Semantics)** | **1** | 0.2% | **Quarantine** | Out of Scope (`OUT_OF_SCOPE-C-SYNTAX`) |
| **TOTAL** | **452** | **100.0%** | **100% Accounted For** | |

### 5.3 Representative Re-classification Evidence

1. **Python Expression (`pc-0ac19df28b405eb2`)**:
   - *Prompt*: `all([2, 4, 0, 6]) — What will be the output of this function?`
   - *Previous Category*: `C Language Fundamentals` (Incorrect)
   - *Source*: `Programming Concepts/PC/Python.pdf`
   - *Audited Destination*: `APC-PYTHON` (`APC-PY-T-06-01`: Python Language Essentials)
   - *Rationale*: Built-in Python function testing truthiness; yields `False`.
2. **Active Directory Database (`pc-028ffdc6f38cb89c`)**:
   - *Prompt*: `What type of database is used by ADDS? (MySQL, SQLite, NTDS, Postgres)`
   - *Previous Category*: `C Language Fundamentals` (Incorrect)
   - *Source*: `Concepts of Operating System and Administration/COSA/WIndows/session-5/mcqs.pdf`
   - *Audited Destination*: `COSA-WINDOWS` (`COSA-WIN-T-04-01`: Active Directory Domain Services)
   - *Rationale*: NTDS.dit is the Microsoft Active Directory database engine; belongs to Module 2.
3. **Exploit Scripting (`pc-0b92f162879b0c94`)**:
   - *Prompt*: `What is a "NOP sled" in exploit development?`
   - *Previous Category*: `C Structures & File Systems` (Incorrect)
   - *Source*: `Programming Concepts/PC/PYTHON MCQS.pdf`
   - *Audited Destination*: `APC-PYTHON` (`APC-PY-T-15-01`: Exploit Development Fundamentals)
   - *Rationale*: Official Session 15 covers buffer overflows, NOP sleds (`\x90`), and shellcode payload delivery.

---

## 6. Option Standardization & Anomaly Resolution

### 6.1 Census of Option Counts

| Option Count | Census Total | Runtime Active (`final/`) | Quarantined (`review`) | Assessment & Recommended Remediation |
| :---: | :---: | :---: | :---: | :--- |
| **4 Options** | **7,291** | 7,254 | 37 | **Canonical MCQ Standard**: Fully compliant. |
| **3 Options** | **341** | 326 | 15 | **Incomplete Distractor Set**: Supplement with a plausible 4th option based on syllabus or retain in practice sets. |
| **2 Options** | **112** | 87 | 25 | **Binary True / False**: Legitimate format; valid in student runtime. |
| **5 Options** | **76** | 67 | 9 | **Extended Multiple Choice**: Distill 5th option or consolidate into 4 canonical choices. |
| **8 Options** | **45** | 20 | 25 | **Numbered Premise Merge**: Questions where premises 1–4 were parsed as A–D and choices as E–H. Normalize stem. |
| **6 Options** | **37** | 17 | 20 | **Extended Distractor Set**: Consolidate to canonical 4 options. |
| **7 Options** | **20** | 11 | 9 | **Extended Distractor Set**: Consolidate to canonical 4 options. |
| **84 Options** | **1** | 1 | 0 | **Severe Parser Agglomeration**: `fcn-ec5ba282b461ff76`. Distill to original 4 options (A, B, C, D) with answer C. |
| **9–143 Options**| **28** | 0 | 28 | **Quarantine Parse Defects**: Retained strictly in quarantine review queue. |
| **0–1 Options** | **257** | 0 | 257 | **Malformed Scans**: Zero/single option items; permanently excluded from student runtime. |
| **TOTAL** | **8,208** | **7,783** | **425** | |

---

## 7. Cognitive Difficulty Framework (Bloom's Revised Taxonomy)

The audit scored every question across operational and cognitive complexity:

```mermaid
pie title Cognitive Difficulty Distribution
    "Foundational (Recall / Ports / Definitions) - 72.5%" : 5954
    "Intermediate (Comprehension / Math / Tracing) - 25.8%" : 2115
    "Advanced (Analysis / Multi-Step Troubleshooting) - 1.7%" : 139
```

| Bloom Level | Cognitive Identifier | Question Count | Percentage | Representative Exam Scenarios |
| :--- | :--- | :---: | :---: | :--- |
| **Level 1: Remember** | `foundational` | **5,954** | 72.5% | Standard port numbers (SSH 22, DNS 53, Node Exporter 9100), default config paths (`/etc/fstab`, `ntds.dit`), acronym expansions, basic syntax. |
| **Level 2–3: Understand / Apply** | `intermediate` | **2,115** | 25.8% | Subnet calculations (/27 usable hosts), `chmod` octal arithmetic (776 = rwxrwxrw-), predicting Python/SQL outputs, Docker container flags (`-p 80:80`). |
| **Level 4–6: Analyze / Evaluate** | `advanced` | **139** | 1.7% | Multi-tier outage diagnostics, container networking bridge faults, GPO inheritance loopback issues, Jenkins pipeline failure analysis. |
| **TOTAL** | | **8,208** | **100.0%** | |

---

## 8. Deduplication & Clustered Lineage Analysis

The deduplication engine cross-referenced normalized question stems and sorted option sets:

- **Exact Duplicate Groups Detected**: **1,518 groups** (encompassing **3,678** redundant raw occurrences).
  - *Example*: `cosa-71b0a2fa1a8bc454` appeared 18 times across redundant student exam dumps.
- **Near-Duplicate Groups**: **549 occurrences** across **255 clusters** (identical stems with minor word order or option order variations).
- **Cross-Subject Duplicate Groups**: **30 clusters** (questions shared across networking and OS boundaries, e.g. host IP validity).
- **Lineage Integrity**: The canonical question ID retains all occurrences in its `source.files` array, ensuring complete provenance without duplicating student quiz pools.
- **Artifact**: All duplicate relationships are preserved in `audit/duplicate-candidates.jsonl`.

---

## 9. Manual Review Queue Architecture

The audit routed **904 questions** to `audit/manual-review-queue.jsonl` requiring specific administrative or faculty actions:

```mermaid
graph TD
    Queue[Manual Review Queue: 904 Items] --> Q1[422 Quarantine Items<br/>No Source Answer Key]
    Queue --> Q2[257 Malformed Items<br/>0 or 1 Options Detected]
    Queue --> Q3[138 Anomalous Option Sets<br/>5, 6, 7, 8, 84 Options]
    Queue --> Q4[51 Cross-Module & CCEE Items<br/>Wrong Module or CCEE Leakage]
    Queue --> Q5[36 Ambiguous / Key Corrections<br/>Documented Discrepancies]
```

### 9.1 Review Action Plan
1. **Quarantine Items (422 items)**: Retain in `consolidated-v2/reports/unresolved-questions.json`. Do not publish to active quizzes until faculty answer keys are provided.
2. **Option Standardization (138 items)**: Script automated distillation of 5–8 option items by parsing numbered premises into question stems.
3. **Cross-Module Re-routing (36 items)**: Execute automated migration of the 36 misrouted C-category questions to Module 1, 2, and 3 during Phase 3.

---

## 10. Audit Artifacts Inventory

The complete Phase 2 audit has generated the following persistent, machine-readable artifacts in the repository:

1. `audit/question-audit-ledger.jsonl` (7.8 MB):
   - **8,208** individual JSON lines.
   - Comprehensive records containing `auditId`, `questionId`, `answerStatus`, `verifiedAnswer`, `technicalVerificationNotes`, `scopeStatus`, `targetModule`, `officialSyllabusNodeId`, `syllabusSession`, `syllabusPdfPage`, `bloomTaxonomyLevel`, `isDuplicate`, and full source lineage.
2. `audit/question-audit-summary.json` (2.2 KB):
   - Machine-readable aggregate metrics for build validation and dashboard telemetry.
3. `audit/duplicate-candidates.jsonl` (370 KB):
   - **1,884** duplicate relationship records detailing cluster IDs and canonical associations.
4. `audit/manual-review-queue.jsonl` (360 KB):
   - **904** flagged items categorized by review reason with actionable technical notes.
5. `audit/question-audit-report.md` (This Document):
   - Authoritative executive and technical summary.

---

## 11. Governance Recommendations for Phase 3
Based on the verified census findings, the following sequence is recommended for Phase 3 execution:

1. **Abolish Fictitious Categories**: Update `src/data/module-registry.ts` and `src/config/app.config.ts` to permanently retire `C Language Fundamentals`, `C Structures & File Systems`, and `C Arrays, Pointers & Memory`.
2. **Register Authentic ITISS03 Categories**: Introduce `pc-mysql` (Relational Databases & MySQL), `pc-python-core` (Python Fundamentals & Data Structures), and `pc-python-advanced` (Python Scripting, OOP, Sockets & Security).
3. **Execute Atomic Data Migration**: Apply the audited reclassifications from `audit/question-audit-ledger.jsonl` to generate pristine production banks in `public/question-banks/final/`.
4. **Distill Anomalous Options**: Implement automated normalization for 3-option and 5–8 option questions to enforce the 4-option canonical paradigm.
5. **Preserve Zero-Breakage Testing**: Maintain continuous passing status on all Vitest test suites (`pnpm test`).

---

## 12. Phase 5 Final Audit Reconciliation & Release Status

In Phase 5, the entire question bank underwent final independent reconciliation and end-to-end regression testing:

- **Active Production Questions**: **7,782** active questions across 4 modules (FCN: 2,123; COSA: 2,696; PC: 1,697; DevOps: 1,266).
- **Quarantined Standalone C**: **1** question (`pc-ff0f5c0ed09f6de4`) safely isolated in `public/question-banks/quarantine/standalone_c_quarantine.json`.
- **Review Queue**: **424** questions safely stored in `audit/manual-review-queue.jsonl`.
- **Legacy C Label Alignment**: All 451 remaining legacy taxonomy labels were completely aligned with official CDAC syllabus nodes (`PYTHON-ESSENTIALS`, `PYTHON-ADVANCED`, `DBMS-RELATIONAL`, `DBMS-SQL`, `DBMS-DESIGN-ACID`).
- **Full Release Report**: See `audit/final-release-report.md` for complete release engineering certification.

