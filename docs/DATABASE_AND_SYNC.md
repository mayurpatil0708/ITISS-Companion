# Database Schema, Cloud Sync & Supabase Setup

## 1. IndexedDB v4 Local Schema (`src/services/storage/indexeddb.repository.ts`)

Upgraded additively from `DB_VERSION = 3` to `DB_VERSION = 4` without deleting or resetting existing student data.

### Shared Stores
- `questions`: 8,982 practice questions (7,782 CMCE + 1,200 CCEE), read-only for normal study.
- `topics`: Normalized topic & subtopic inventory.
- `reserved_mock_questions`: Strictly isolated holdout mock questions (`origin: 'reserved_mock'`), keyed by `question_id` with `mock_set_id` index.

### Profile-Scoped Stores
- `attempts` (existing; indexed by `profileId`)
- `bookmarks` (existing; composite key `${profileId}::${questionId}`)
- `profile_meta` (existing; keyed by `profileId`)
- `revision_schedule` (v4; composite key `${profileId}::${questionId}`)
- `mistake_notes` (v4; composite key `${profileId}::${questionId}`)
- `personal_notes` (v4; `id`, indexed by `profileId`)
- `study_plan_tasks` (v4; `id`, indexed by `profileId` & `date`)
- `syllabus_progress` (v4; composite key `${profileId}::${entryId}`)
- `practice_presets` (v4; `id`, indexed by `profileId`)
- `question_issues` (v4; `id`, indexed by `profileId`)
- `sync_queue` (v4; `id`, indexed by `profileId` & `status`)

## 2. Optional Supabase PostgreSQL Setup

The migration file [`supabase/migrations/0001_nexus_schema.sql`](../supabase/migrations/0001_nexus_schema.sql) defines 14 tables with primary keys, foreign keys, unique constraints, indexes, and Row Level Security (`auth.uid() = user_id` on every profile-owned table; `questions` read-only excluding `reserved_mock`).

### Configuration Steps (Manual)
1. Create a Supabase project (do not commit credentials or `service_role` keys to Git).
2. Run `supabase/migrations/0001_nexus_schema.sql` in the Supabase SQL Editor.
3. Disable public sign-ups in Supabase Auth settings and create exactly two email/password users (one for Mayur, one for Sakshi).
4. Copy `.env.example` to `.env.local` (and set matching variables in Vercel Project Settings):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (publishable anon key only — client refuses `service_role` keys)
   - `VITE_MAYUR_AUTH_EMAIL`
   - `VITE_SAKSHI_AUTH_EMAIL`
   - `VITE_ENABLE_CLOUD_SYNC=true`
5. Rebuild and verify sync status in **Settings → Account & Sync Status**.

## 3. Offline Sync Queue Behavior

- Changes enqueue only when cloud sync is configured (prevents unbounded queue growth in local-only mode).
- Flushes use idempotent PostgREST upserts (`Prefer: resolution=merge-duplicates,return=minimal`) scoped by `session.userId`.
- Failed items keep local data intact and retry up to 5 times with `lastError` surfaced honestly.
