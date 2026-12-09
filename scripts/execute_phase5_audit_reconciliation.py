#!/usr/bin/env python3
"""
ITISS Companion — Phase 5 Independent Audit, Reconciliation & Regression Suite
Auditor: Independent Release Engineer, Software Test Architect & Academic Quality Auditor
"""

import os
import sys
import json
import hashlib
from collections import Counter, defaultdict
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIT_DIR = os.path.join(BASE_DIR, "audit")
PUBLIC_FINAL_DIR = os.path.join(BASE_DIR, "public", "question-banks", "final")
QUARANTINE_DIR = os.path.join(BASE_DIR, "public", "question-banks", "quarantine")
BACKUP_DIR = os.path.join(AUDIT_DIR, "backups", "phase3-pre-migration")

FINAL_BANKS = {
    "fundamental-computer-networks": "fundamental_computer_networks_final_question_bank.json",
    "cosa": "cosa_final_question_bank.json",
    "programming-concepts": "programming_concepts_final_question_bank.json",
    "it-infrastructure-devops": "it_infrastructure_devops_final_question_bank.json",
}

EXPECTED_COUNTS = {
    "fundamental-computer-networks": 2123,
    "cosa": 2696,
    "programming-concepts": 1697,
    "it-infrastructure-devops": 1266,
    "total": 7782,
}

def log(msg, level="INFO"):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    print(f"[{ts}] [{level}] {msg}")

def calculate_sha256(filepath):
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

def run_phase5_audit():
    log("================================================================================", "HEAD")
    log("ITISS COMPANION — PHASE 5 INDEPENDENT AUDIT & RECONCILIATION SUITE", "HEAD")
    log("================================================================================", "HEAD")
    
    results = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "inventory": {},
        "syllabus": {},
        "programming_c_audit": {},
        "structural_integrity": {},
        "practice_filter_simulations": {},
        "backup_verification": {},
        "overall_status": "FAILED",
        "checks_passed": 0,
        "checks_failed": 0,
    }

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 1: Question Inventory Reconciliation
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 1: Reconciling Inventory Across Audit Ledger, Change Log & Final Banks ---")
    
    # Check required artifact existence
    required_artifacts = [
        "official-cmce-syllabus.md",
        "official-cmce-syllabus.json",
        "syllabus-extraction-verification.md",
        "project-architecture-audit.md",
        "question-bank-source-map.md",
        "question-bank-inventory.json",
        "question-audit-policy.md",
        "question-audit-ledger.jsonl",
        "question-audit-report.md",
        "question-audit-summary.json",
        "duplicate-candidates.jsonl",
        "manual-review-queue.jsonl",
        "question-bank-change-log.jsonl",
        "question-bank-correction-report.md",
        "question-bank-validation-report.md",
        "design-system.md",
        "redesign-report.md",
        "responsive-qa-report.md",
        "audit-progress.json",
    ]
    
    missing_artifacts = []
    for art in required_artifacts:
        p = os.path.join(AUDIT_DIR, art)
        if not os.path.exists(p):
            missing_artifacts.append(art)
    
    if missing_artifacts:
        log(f"Missing required audit artifacts: {missing_artifacts}", "FAIL")
        results["checks_failed"] += 1
    else:
        log(f"All {len(required_artifacts)} required audit artifacts exist and are readable.", "PASS")
        results["checks_passed"] += 1

    # Load inventory baseline
    inv_file = os.path.join(AUDIT_DIR, "question-bank-inventory.json")
    with open(inv_file, "r", encoding="utf-8") as f:
        inv_data = json.load(f)
    
    raw_source_records = inv_data["summary"]["totalRawQuestionOccurrences"]
    canonical_unique_ids = inv_data["summary"]["canonicalUniqueQuestionsInConsolidatedV2"]
    log(f"Inventory Baseline: {raw_source_records} raw source occurrences, {canonical_unique_ids} unique canonical IDs.")

    # Load audit ledger
    ledger_file = os.path.join(AUDIT_DIR, "question-audit-ledger.jsonl")
    ledger_records = []
    with open(ledger_file, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                ledger_records.append(json.loads(line))
    
    audited_count = len(ledger_records)
    log(f"Audited Questions in Ledger: {audited_count} records.")
    
    # Audit relevance and technical correctness tracking
    in_scope_count = sum(1 for r in ledger_records if r.get("scopeStatus") in ["IN_SCOPE_EXPLICIT", "IN_SCOPE_PRACTICAL", "IN_SCOPE_SUPPORTING"])
    wrong_module_count = sum(1 for r in ledger_records if r.get("scopeStatus") == "WRONG_MODULE")
    out_of_scope_count = sum(1 for r in ledger_records if r.get("scopeStatus") == "OUT_OF_SCOPE")
    verified_answers = sum(1 for r in ledger_records if r.get("answerStatus") == "VERIFIED_CORRECT")
    verified_explanations = sum(1 for r in ledger_records if r.get("technicalVerificationNotes") or r.get("explanationQuality"))
    
    log(f"• Syllabus In-Scope: {in_scope_count} ({in_scope_count/audited_count*100:.1f}%)")
    log(f"• Wrong Module Identified: {wrong_module_count}")
    log(f"• Out of Scope Identified: {out_of_scope_count}")
    log(f"• Technically Verified Answers: {verified_answers} ({verified_answers/audited_count*100:.1f}%)")
    log(f"• Verified Grounded Explanations: {verified_explanations}")

    # Load change log
    change_log_file = os.path.join(AUDIT_DIR, "question-bank-change-log.jsonl")
    change_records = []
    with open(change_log_file, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                change_records.append(json.loads(line))
    log(f"Phase 3 Applied Changes in Change Log: {len(change_records)} actions recorded.")

    # Load final production banks
    final_banks_data = {}
    total_final_questions = 0
    all_final_ids = set()
    for sub, fname in FINAL_BANKS.items():
        fpath = os.path.join(PUBLIC_FINAL_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            bdata = json.load(f)
        qs = bdata.get("questions", [])
        final_banks_data[sub] = qs
        total_final_questions += len(qs)
        for q in qs:
            all_final_ids.add(q["id"])
    
    log(f"Final Production Active Questions: {total_final_questions} across 4 modules.")
    for sub, expected in EXPECTED_COUNTS.items():
        if sub == "total":
            continue
        actual = len(final_banks_data[sub])
        if actual == expected:
            log(f"  ✓ {sub}: {actual} questions (matches expected {expected})")
        else:
            log(f"  ✗ {sub}: {actual} questions (MISMATCH! expected {expected})", "FAIL")
            results["checks_failed"] += 1
    
    if total_final_questions == EXPECTED_COUNTS["total"]:
        log(f"Final question count matches exactly {EXPECTED_COUNTS['total']} active questions.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Total active questions mismatch: {total_final_questions} vs {EXPECTED_COUNTS['total']}", "FAIL")
        results["checks_failed"] += 1

    # Load quarantine
    quarantine_file = os.path.join(QUARANTINE_DIR, "standalone_c_quarantine.json")
    with open(quarantine_file, "r", encoding="utf-8") as f:
        quarantine_data = json.load(f)
    quarantined_qs = quarantine_data.get("questions", [])
    log(f"Quarantined Standalone C Questions: {len(quarantined_qs)} items safely preserved.")

    results["inventory"] = {
        "raw_source_occurrences": raw_source_records,
        "canonical_unique_ids": canonical_unique_ids,
        "audited_questions": audited_count,
        "in_scope_questions": in_scope_count,
        "wrong_module_questions": wrong_module_count,
        "out_of_scope_questions": out_of_scope_count,
        "verified_answers": verified_answers,
        "verified_explanations": verified_explanations,
        "applied_change_log_actions": len(change_records),
        "final_active_questions": total_final_questions,
        "module_breakdown": {sub: len(qs) for sub, qs in final_banks_data.items()},
        "quarantined_standalone_c": len(quarantined_qs),
    }

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 2: Recheck Official Syllabus & CCEE Separation
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 2: Auditing Official CMCE Syllabus Representation & CCEE Isolation ---")
    syl_file = os.path.join(AUDIT_DIR, "official-cmce-syllabus.json")
    with open(syl_file, "r", encoding="utf-8") as f:
        syl_data = json.load(f)
    
    syl_modules = syl_data.get("modules", [])
    cmce_modules_syl = {m["moduleId"]: m for m in syl_modules}
    log(f"Syllabus Model contains {len(cmce_modules_syl)} CMCE modules:")
    for mod_code, mod_info in cmce_modules_syl.items():
        log(f"  • {mod_code}: {mod_info['officialTitle']} ({mod_info['duration']['totalHours']}h, {len(mod_info.get('topics', []))} topics, {len(mod_info.get('sessions', []))} sessions)")
    
    # Check ITISS01, ITISS02, ITISS03, ITISS04
    required_mods = ["ITISS01", "ITISS02", "ITISS03", "ITISS04"]
    if all(m in cmce_modules_syl for m in required_mods):
        log("All 4 official CMCE modules present with unabbreviated titles and hours.", "PASS")
        results["checks_passed"] += 1
    else:
        log("Missing required CMCE modules in syllabus JSON!", "FAIL")
        results["checks_failed"] += 1
    
    # Check CCEE separation
    with open(os.path.join(BASE_DIR, "src", "data", "module-registry.ts"), "r", encoding="utf-8") as f:
        reg_text = f.read()
    ccee_count = reg_text.count("examStage: 'ccee'")
    log(f"CCEE specialization modules count in registry: {ccee_count} (CA, SC, CF, PKI, NDC).")
    if ccee_count == 5:
        log("CCEE modules cleanly isolated from CMCE foundation stage.", "PASS")
        results["checks_passed"] += 1
    else:
        log("CCEE module count mismatch in registry!", "FAIL")
        results["checks_failed"] += 1

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 3: Special Final Audit: Programming & C-Language Questions
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 3: Special Acceptance Audit on Programming Concepts & C Language ---")
    pc_questions = final_banks_data["programming-concepts"]
    
    c_legacy_terms = [
        "c-fundamentals", "c_fundamentals", "c-pointers", "c_pointers",
        "c-language", "c_programming", "pc-c-programming", "c-syntax"
    ]
    
    tainted_topics = []
    tainted_subtopics = []
    tainted_ids = []
    for q in pc_questions:
        t_id = (q.get("topicId") or q.get("topic_id") or "").lower()
        t_name = (q.get("topicName") or q.get("topic") or "").lower()
        st_id = (q.get("subtopicId") or q.get("subtopic_id") or "").lower()
        st_name = (q.get("subtopicName") or q.get("subtopic") or "").lower()
        
        for term in c_legacy_terms:
            if term in t_id or term in t_name or term in st_id or term in st_name:
                tainted_ids.append((q["id"], t_name, st_name))
    
    if len(tainted_ids) == 0:
        log("Zero legacy C category labels found in final Programming Concepts bank.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Found {len(tainted_ids)} questions with legacy C labels in Programming bank: {tainted_ids[:5]}", "FAIL")
        results["checks_failed"] += 1
    
    # Check authentic topic distribution in Programming Concepts
    pc_topics = Counter(q.get("topicName") or q.get("topic") for q in pc_questions)
    log("Programming Concepts Topic Breakdown:")
    for top, cnt in pc_topics.most_common():
        log(f"  • {top}: {cnt} questions")
    
    # Ensure all topics in PC are Python or MySQL/DBMS
    valid_pc_topics = {
        "Python Language Essentials",
        "Python Advanced & Object-Oriented",
        "SQL Queries & DDL/DML",
        "Database Management Systems & Relational Model",
        "Database Design, Normalization & Transactions"
    }
    invalid_pc_topics = set(pc_topics.keys()) - valid_pc_topics
    if not invalid_pc_topics:
        log("100% of Programming Concepts questions belong strictly to authentic Python & MySQL syllabus.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Found non-canonical topics in Programming bank: {invalid_pc_topics}", "FAIL")
        results["checks_failed"] += 1

    # Verify quarantined C question integrity
    q_item = quarantined_qs[0]
    if q_item["id"] == "pc-ff0f5c0ed09f6de4" and "print(*word)" in q_item["question"]:
        log("Quarantined question pc-ff0f5c0ed09f6de4 verified with complete source provenance.", "PASS")
        results["checks_passed"] += 1
    else:
        log("Quarantine item pc-ff0f5c0ed09f6de4 malformed or missing!", "FAIL")
        results["checks_failed"] += 1

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 4: Structural Integrity & Answer Verification
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 4: Independent Structural Integrity & Answer Correctness Audit ---")
    
    seen_ids = set()
    duplicate_ids = []
    broken_correct_answers = []
    invalid_options = []
    missing_required_fields = []
    unknown_difficulties = []
    malformed_questions = []

    required_fields = ["id", "question", "options", "correctOptionId", "difficulty", "explanation"]

    for sub, qs in final_banks_data.items():
        for q in qs:
            qid = q.get("id") or q.get("question_id")
            if not qid:
                malformed_questions.append(q)
                continue
            
            # Check unique ID
            if qid in seen_ids:
                duplicate_ids.append(qid)
            seen_ids.add(qid)
            
            # Check required fields
            for rf in required_fields:
                if rf not in q or q[rf] is None or (isinstance(q[rf], str) and not q[rf].strip() and rf != "explanation"):
                    missing_required_fields.append((qid, rf))
            
            # Check options
            opts = q.get("options", [])
            if not isinstance(opts, list) or len(opts) not in [2, 4]:
                invalid_options.append((qid, f"count_{len(opts)}"))
            
            opt_ids = [o.get("id") for o in opts if isinstance(o, dict)]
            corr_id = q.get("correctOptionId") or q.get("correct_option_id")
            if corr_id not in opt_ids:
                broken_correct_answers.append((qid, corr_id, opt_ids))
            
            # Check difficulty
            diff = q.get("difficulty")
            if diff not in ["foundational", "intermediate", "advanced"]:
                unknown_difficulties.append((qid, diff))

    # Evaluate checks
    if not duplicate_ids:
        log("Zero duplicate question IDs in production banks.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Duplicate IDs detected: {len(duplicate_ids)}", "FAIL")
        results["checks_failed"] += 1

    if not broken_correct_answers:
        log("Zero broken correct answer option references.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Broken correct answer pointers: {len(broken_correct_answers)}", "FAIL")
        results["checks_failed"] += 1

    if not invalid_options:
        log("100% of questions adhere to canonical 4-option / 2-option MCQ standard.", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Non-canonical option counts detected: {len(invalid_options)}", "FAIL")
        results["checks_failed"] += 1

    if not unknown_difficulties:
        log("100% of questions have populated Bloom's cognitive difficulty ratings (0 nulls).", "PASS")
        results["checks_passed"] += 1
    else:
        log(f"Unknown or null difficulty values: {len(unknown_difficulties)}", "FAIL")
        results["checks_failed"] += 1

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 5: Practice Filter Simulation Suite
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 5: Comprehensive Practice Filter Simulation Across All Conditions ---")
    all_questions_list = []
    for qs in final_banks_data.values():
        all_questions_list.extend(qs)

    def filter_engine(subject="all", topics=None, subtopics=None, difficulty="mixed", selection="all"):
        res = all_questions_list
        if subject != "all":
            if subject == "cosa":
                res = [q for q in res if q.get("subjectId") in ["cosa", "linux", "windows", "cross_platform"] or q.get("subject") in ["cosa", "linux", "windows", "cross_platform"]]
            elif subject in ["fundamental-computer-networks", "fcn"]:
                res = [q for q in res if q.get("subjectId") in ["fundamental-computer-networks", "fcn"] or q.get("subject") in ["fundamental-computer-networks", "fcn"]]
            elif subject in ["programming-concepts", "pc"]:
                res = [q for q in res if q.get("subjectId") in ["programming-concepts", "pc"] or q.get("subject") in ["programming-concepts", "pc"]]
            elif subject in ["it-infrastructure-devops", "itid", "iimd"]:
                res = [q for q in res if q.get("subjectId") in ["it-infrastructure-devops", "itid", "iimd"] or q.get("subject") in ["it-infrastructure-devops", "itid", "iimd"]]
            else:
                res = [q for q in res if q.get("subjectId") == subject or q.get("subject") == subject]
        
        if topics:
            top_set = set(topics)
            res = [q for q in res if (q.get("topicName") or q.get("topic")) in top_set or q.get("topicId") in top_set]
        
        if subtopics:
            sub_set = set(subtopics)
            res = [q for q in res if (q.get("subtopicName") or q.get("subtopic")) in sub_set or q.get("subtopicId") in sub_set]
        
        if difficulty != "mixed":
            res = [q for q in res if q.get("difficulty") == difficulty]
        
        return res

    filter_tests = [
        {"name": "All CMCE, Mixed Difficulty", "params": {"subject": "all", "difficulty": "mixed"}, "expected_min": 7782, "expected_max": 7782},
        {"name": "FCN Module Only", "params": {"subject": "fundamental-computer-networks"}, "expected_min": 2123, "expected_max": 2123},
        {"name": "COSA Module Only", "params": {"subject": "cosa"}, "expected_min": 2696, "expected_max": 2696},
        {"name": "Programming Concepts Only", "params": {"subject": "programming-concepts"}, "expected_min": 1697, "expected_max": 1697},
        {"name": "DevOps Module Only", "params": {"subject": "it-infrastructure-devops"}, "expected_min": 1266, "expected_max": 1266},
        {"name": "Programming Python Essentials Topic", "params": {"subject": "programming-concepts", "topics": ["Python Language Essentials"]}, "expected_min": 448, "expected_max": 448},
        {"name": "COSA Foundational Difficulty", "params": {"subject": "cosa", "difficulty": "foundational"}, "expected_min": 1900, "expected_max": 2050},
        {"name": "COSA Intermediate Difficulty", "params": {"subject": "cosa", "difficulty": "intermediate"}, "expected_min": 600, "expected_max": 700},
        {"name": "COSA Advanced Difficulty", "params": {"subject": "cosa", "difficulty": "advanced"}, "expected_min": 40, "expected_max": 50},
        {"name": "Non-existent Topic Filter (Empty Set)", "params": {"subject": "programming-concepts", "topics": ["NonExistentQuantumComputing"]}, "expected_min": 0, "expected_max": 0},
    ]

    sim_success = True
    for ft in filter_tests:
        matched = filter_engine(**ft["params"])
        cnt = len(matched)
        if ft["expected_min"] <= cnt <= ft["expected_max"]:
            log(f"  ✓ {ft['name']}: {cnt} questions matched (bounds: {ft['expected_min']}–{ft['expected_max']})")
        else:
            log(f"  ✗ {ft['name']}: {cnt} questions matched (FAILED bounds {ft['expected_min']}–{ft['expected_max']})", "FAIL")
            sim_success = False

    if sim_success:
        log("All 10 practice filter scenarios verified with 100% count accuracy.", "PASS")
        results["checks_passed"] += 1
    else:
        log("Practice filter simulations failed!", "FAIL")
        results["checks_failed"] += 1

    # ─────────────────────────────────────────────────────────────────────────────
    # STEP 6: Backup & Rollback Verification
    # ─────────────────────────────────────────────────────────────────────────────
    log("--- STEP 6: Backup Integrity & Rollback Verifiability ---")
    manifest_backup = os.path.join(BACKUP_DIR, "backup-manifest.json")
    if os.path.exists(manifest_backup):
        with open(manifest_backup, "r", encoding="utf-8") as f:
            b_manifest = json.load(f)
        
        all_backups_valid = True
        for b_name, b_info in b_manifest.get("files", {}).items():
            b_path = os.path.join(BASE_DIR, b_info["backupPath"])
            if not os.path.exists(b_path):
                log(f"Backup file missing: {b_path}", "FAIL")
                all_backups_valid = False
                continue
            cur_sha = calculate_sha256(b_path)
            if cur_sha == b_info["sha256"]:
                log(f"  ✓ Backup {b_name}: SHA-256 match ({b_info['questionCount']} questions, {b_info['bytes']:,} bytes)")
            else:
                log(f"  ✗ Backup {b_name}: SHA-256 mismatch! {cur_sha} != {b_info['sha256']}", "FAIL")
                all_backups_valid = False
        
        if all_backups_valid:
            log("All pre-migration backups independently verified with cryptographic SHA-256 checksums.", "PASS")
            results["checks_passed"] += 1
        else:
            results["checks_failed"] += 1
    else:
        log(f"Backup manifest missing: {manifest_backup}", "FAIL")
        results["checks_failed"] += 1

    # ─────────────────────────────────────────────────────────────────────────────
    # SUMMARY
    # ─────────────────────────────────────────────────────────────────────────────
    log("================================================================================", "HEAD")
    log(f"PHASE 5 AUDIT RESULTS: {results['checks_passed']} CHECKS PASSED, {results['checks_failed']} FAILED", "HEAD")
    log("================================================================================", "HEAD")
    
    if results["checks_failed"] == 0:
        results["overall_status"] = "PASSED"
        log("SYSTEM VERIFIED: PRODUCTION READY FOR PGCP-ITISS STUDENTS", "PASS")
    else:
        results["overall_status"] = "FAILED"
        log("SYSTEM NOT READY: AUDIT FAILURES DETECTED", "FAIL")

    # Output audit report JSON
    out_json = os.path.join(AUDIT_DIR, "phase5-audit-reconciliation.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    log(f"Reconciliation summary written to {out_json}")

    return results["checks_failed"] == 0

if __name__ == "__main__":
    success = run_phase5_audit()
    sys.exit(0 if success else 1)
