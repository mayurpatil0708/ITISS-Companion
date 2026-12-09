#!/usr/bin/env python3
"""
ITISS Companion — Phase 5 Taxonomy Alignment Script
Authoritative alignment of remaining legacy C topic/subtopic labels to authentic syllabus taxonomy.
"""

import os
import json
import hashlib
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FINAL_DIR = os.path.join(BASE_DIR, "public", "question-banks", "final")
AUDIT_DIR = os.path.join(BASE_DIR, "audit")
CHANGE_LOG = os.path.join(AUDIT_DIR, "question-bank-change-log.jsonl")

MAPPING = {
    'programming_concepts': {
        'Python Language Essentials': ('PYTHON-ESSENTIALS', 'PYTHON-SYNTAX-TYPES', 'Python Syntax, Built-in Data Types, Operators & Control Flow'),
        'Python Advanced & Object-Oriented': ('PYTHON-ADVANCED', 'PYTHON-FUNCTIONS', 'Functions, *args, **kwargs, Lambdas & Scope'),
        'Database Management Systems & Relational Model': ('DBMS-RELATIONAL', 'DBMS-ER-MODELING', 'Database Architecture, Schemas & Entity-Relationship (ER) Modeling'),
        'SQL Queries & DDL/DML': ('DBMS-SQL', 'DBMS-SQL-DML', 'Data Manipulation Language & Queries (SELECT, WHERE, GROUP BY, HAVING)'),
        'Database Design, Normalization & Transactions': ('DBMS-DESIGN-ACID', 'DBMS-TRANSACTIONS-ACID', 'Transaction Processing, ACID Properties & Serializability'),
    },
    'cosa': {
        'Windows Server & Active Directory': ('WINDOWS-AD', 'WINDOWS-AD-DS', 'Active Directory Domain Services, Forests, Trees & Trusts'),
        'Linux Storage & File Systems': ('LINUX-STORAGE', 'LINUX-FILESYSTEMS-MOUNT', 'File Systems (ext4, XFS), mkfs & /etc/fstab Mounting'),
    },
    'fundamental_computer_networks': {
        'Network Layer & Routing': ('NET-ROUTING', 'NET-ROUTING-PROTOCOLS', 'Routing Protocols (RIP, OSPF, EIGRP, BGP)'),
        'Application Layer Services & Protocols': ('NET-SERVICES', 'NET-HTTP-EMAIL', 'Web & Email Protocols (HTTP, HTTPS, SMTP, POP3, IMAP)'),
    }
}

C_TERMS = ['c-fundamentals', 'c-syntax', 'c-structs', 'c-arrays', 'c syntax', 'structures, unions']

def calculate_sha256(filepath):
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

def main():
    print("=" * 80)
    print("ALIGNING LEGACY TAXONOMY LABELS TO OFFICIAL SYLLABUS")
    print("=" * 80)
    
    total_aligned = 0
    change_log_entries = []
    
    for bank_key, t_map in MAPPING.items():
        fname = f"{bank_key}_final_question_bank.json"
        fpath = os.path.join(FINAL_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            bdata = json.load(f)
        
        bank_aligned = 0
        for q in bdata.get("questions", []):
            t_id = (q.get("topicId") or "").lower()
            st_id = (q.get("subtopicId") or "").lower()
            st_name = (q.get("subtopicName") or "").lower()
            top_name = q.get("topicName") or q.get("topic")
            
            is_legacy_c = any(t in t_id or t in st_id or t in st_name for t in C_TERMS)
            if is_legacy_c and top_name in t_map:
                new_t_id, new_st_id, new_st_name = t_map[top_name]
                old_t_id = q.get("topicId")
                old_st_id = q.get("subtopicId")
                old_st_name = q.get("subtopicName")
                
                q["topicId"] = new_t_id
                q["subtopicId"] = new_st_id
                q["subtopicName"] = new_st_name
                q["subtopic"] = new_st_name
                
                # Also ensure topic / topicName match
                q["topic"] = top_name
                q["topicName"] = top_name
                
                change_log_entries.append({
                    "action": "TAXONOMY_ALIGNMENT",
                    "questionId": q["id"],
                    "module": bank_key,
                    "topic": top_name,
                    "oldTopicId": old_t_id,
                    "newTopicId": new_t_id,
                    "oldSubtopicName": old_st_name,
                    "newSubtopicName": new_st_name,
                    "reason": "Aligned subtopic and topicId to official syllabus node, removing legacy C import artifact.",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "isReversible": True
                })
                bank_aligned += 1
                total_aligned += 1
        
        # Save updated bank
        with open(fpath, "w", encoding="utf-8") as f:
            json.dump(bdata, f, indent=2)
        print(f"✓ {bank_key}: aligned {bank_aligned} questions and saved to {fname}")
        
    # Append to change log
    with open(CHANGE_LOG, "a", encoding="utf-8") as f:
        for entry in change_log_entries:
            f.write(json.dumps(entry) + "\n")
    print(f"✓ Appended {len(change_log_entries)} audit entries to {CHANGE_LOG}")
    
    # Update manifest.json
    manifest_path = os.path.join(FINAL_DIR, "manifest.json")
    manifest = {
        "version": "2.1.0",
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
        "totalActiveQuestions": 7782,
        "modules": {
            "fundamental-computer-networks": {
                "file": "fundamental_computer_networks_final_question_bank.json",
                "questionCount": 2123,
                "sha256": calculate_sha256(os.path.join(FINAL_DIR, "fundamental_computer_networks_final_question_bank.json"))
            },
            "cosa": {
                "file": "cosa_final_question_bank.json",
                "questionCount": 2696,
                "sha256": calculate_sha256(os.path.join(FINAL_DIR, "cosa_final_question_bank.json"))
            },
            "programming-concepts": {
                "file": "programming_concepts_final_question_bank.json",
                "questionCount": 1697,
                "sha256": calculate_sha256(os.path.join(FINAL_DIR, "programming_concepts_final_question_bank.json"))
            },
            "it-infrastructure-devops": {
                "file": "it_infrastructure_devops_final_question_bank.json",
                "questionCount": 1266,
                "sha256": calculate_sha256(os.path.join(FINAL_DIR, "it_infrastructure_devops_final_question_bank.json"))
            }
        }
    }
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"✓ Updated manifest.json with fresh SHA-256 checksums.")
    print(f"Total questions aligned: {total_aligned}")

if __name__ == "__main__":
    main()
