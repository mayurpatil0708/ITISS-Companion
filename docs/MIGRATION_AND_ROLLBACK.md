# Question Bank Validation, Migration & Rollback Procedure

## 1. Preserved Question Banks

All 8,982 existing practice questions remain byte-for-byte unchanged in `public/question-banks/final/`:
- **CMCE**: 7,782 (`fcn`: 2,123, `cosa`: 2,696, `pc`: 1,697, `iimd`: 1,266)
- **CCEE**: 1,200 (`security-concepts`: 400, `ndc`: 300, `pki`: 200, `cyber-forensics`: 160, `compliance-audit`: 140)

Full structural audit results are generated into:
- `audit/ccee-cmce-quality-report.json`
- `audit/ccee-cmce-quality-report.md`
- Interactive UI tab: **Question Bank → Quality Diagnostics**

No questions are auto-deleted or auto-merged based on text similarity.

## 2. Backup & Restore (Schema v2.0.0)

Each profile exports a standalone JSON backup (`Settings → Study Progress Backup`) containing attempts, bookmarks, personal notes, error notebook records, SRS schedules, planner tasks, presets, syllabus progress, and preferences — never passwords or auth tokens.

- **Import Safety**: Enforces 25 MB limit, Zod schema validation, strict profile ownership check (blocks importing Mayur's backup into Sakshi's profile and vice versa), preview modal with duplicate counts, and a choice between **Safe Merge** or **Replace with in-memory rollback**.

## 3. Migration & Rollback

- **Git Checkpoints**: Original branch refs remain untouched (`codex/study-workspace` at `72f43eb`, `origin/main` at `5341b9d`, clean merge baseline at `05dd069`).
- **IndexedDB Migration**: `DB_VERSION = 4` only creates new object stores; existing v2/v3 records remain intact.
- **Rolling Back Code**:
  1. Export personal backups for both Mayur and Sakshi from **Settings** first.
  2. Switch back to the prior commit (`git checkout 05dd069` or `5341b9d`).
  3. Re-install/build if needed; because older versions open IndexedDB at version 3, users rolling back to v3 in the same browser should import their exported backup into a clean browser profile (IndexedDB does not downgrade `DB_VERSION` in place).
- **Vercel Compatibility**: `vercel.json` SPA rewrites and static security/cache headers remain compatible.
