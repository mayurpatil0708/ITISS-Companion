-- NEXUS CCEE & CMCE Academy — Supabase PostgreSQL Schema & Row Level Security
-- Migration: 0001_nexus_schema.sql
--
-- Security model:
--   - Public registration should be disabled in Supabase Auth settings.
--   - Create exactly two Auth users: Mayur and Sakshi, mapped in `profiles`.
--   - Every student-owned row stores `user_id uuid NOT NULL REFERENCES auth.users(id)`.
--   - RLS strictly enforces `auth.uid() = user_id` on SELECT/INSERT/UPDATE/DELETE.
--   - Question banks are shared read-only to authenticated users; reserved mocks
--     can be delivered exclusively via Edge Functions if strict holdout protection is required.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_slug TEXT NOT NULL UNIQUE CHECK (profile_slug IN ('mayur', 'sakshi')),
  display_name TEXT NOT NULL,
  preferred_track TEXT NOT NULL DEFAULT 'ccee' CHECK (preferred_track IN ('cmce', 'ccee')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Shared Read-Only Question Bank References
CREATE TABLE IF NOT EXISTS public.questions (
  question_id TEXT PRIMARY KEY,
  stage TEXT NOT NULL CHECK (stage IN ('cmce', 'ccee')),
  subject TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  subtopic_id TEXT NOT NULL,
  subtopic TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('foundational', 'intermediate', 'advanced')),
  question_type TEXT NOT NULL,
  origin TEXT NOT NULL CHECK (origin IN ('verified_cmce', 'syllabus_practice', 'reserved_mock', 'user_imported')),
  mock_set_id TEXT CHECK (mock_set_id IN ('set-a', 'set-b')),
  paper_code TEXT,
  payload JSONB NOT NULL,
  question_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_stage_subject ON public.questions (stage, subject);
CREATE INDEX IF NOT EXISTS idx_questions_topic ON public.questions (topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_origin ON public.questions (origin, mock_set_id);

-- 3. Practice & Mock Examination Attempts
CREATE TABLE IF NOT EXISTS public.attempts (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('practice', 'exam')),
  exam_stage TEXT CHECK (exam_stage IN ('cmce', 'ccee', 'all')),
  subject_filter TEXT NOT NULL,
  paper_id TEXT,
  paper_code TEXT,
  is_reserved_mock BOOLEAN NOT NULL DEFAULT FALSE,
  mock_set_id TEXT CHECK (mock_set_id IN ('set-a', 'set-b')),
  is_first_exposure_mock BOOLEAN,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  total_questions INTEGER NOT NULL CHECK (total_questions >= 0),
  time_spent_seconds INTEGER NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  score JSONB,
  payload JSONB NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_started ON public.attempts (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_user_completed ON public.attempts (user_id, is_completed);

-- 4. Normalized Question Attempts (for fast server analytics)
CREATE TABLE IF NOT EXISTS public.question_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id TEXT NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  selected_option_id TEXT,
  is_correct BOOLEAN,
  confidence TEXT CHECK (confidence IN ('confident', 'unsure', 'guessed')),
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_q_attempts_user_q ON public.question_attempts (user_id, question_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS idx_q_attempts_user_subject ON public.question_attempts (user_id, subject);

-- 5. Bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  notes TEXT,
  bookmarked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, question_id)
);

-- 6. Personal Markdown Notes
CREATE TABLE IF NOT EXISTS public.personal_notes (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  subject TEXT,
  topic TEXT,
  question_id TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON public.personal_notes (user_id, updated_at DESC);

-- 7. Spaced Repetition Schedule
CREATE TABLE IF NOT EXISTS public.revision_schedule (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  last_reviewed_date DATE NOT NULL,
  next_review_date DATE NOT NULL,
  interval_days INTEGER NOT NULL DEFAULT 1,
  review_count INTEGER NOT NULL DEFAULT 0,
  consecutive_correct INTEGER NOT NULL DEFAULT 0,
  consecutive_incorrect INTEGER NOT NULL DEFAULT 0,
  last_correct BOOLEAN NOT NULL DEFAULT FALSE,
  last_confidence TEXT CHECK (last_confidence IN ('confident', 'unsure', 'guessed')),
  ever_incorrect BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_revision_user_due ON public.revision_schedule (user_id, next_review_date);

-- 8. Mistake Classifications (Error Notebook)
CREATE TABLE IF NOT EXISTS public.mistake_notes (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT NOT NULL,
  selected_option_id TEXT NOT NULL,
  correct_option_id TEXT NOT NULL,
  category TEXT NOT NULL,
  personal_note TEXT,
  repeat_mistake_count INTEGER NOT NULL DEFAULT 1,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  attempt_date TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, question_id)
);

-- 9. Study Plans & Tasks
CREATE TABLE IF NOT EXISTS public.study_plan_tasks (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_date DATE NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  subject TEXT,
  topic TEXT,
  question_count INTEGER NOT NULL DEFAULT 0,
  estimated_minutes INTEGER NOT NULL DEFAULT 0,
  actual_minutes INTEGER,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'skipped', 'rescheduled')),
  task_order INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_plan_tasks_user_date ON public.study_plan_tasks (user_id, task_date);

-- 10. Syllabus Progress
CREATE TABLE IF NOT EXISTS public.syllabus_progress (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  session_label TEXT NOT NULL,
  studied BOOLEAN NOT NULL DEFAULT FALSE,
  studied_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, entry_id)
);

-- 11. Practice Presets
CREATE TABLE IF NOT EXISTS public.practice_presets (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  config JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. User Settings & Study Goals
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  study_goals JSONB NOT NULL DEFAULT '{}'::jsonb,
  progress_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Question Issue Reports
CREATE TABLE IF NOT EXISTS public.question_issues (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  reason TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Sync Metadata
CREATE TABLE IF NOT EXISTS public.sync_metadata (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  last_synced_at TIMESTAMPTZ,
  client_version TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Enable Row Level Security (RLS) ──────────────────────────
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revision_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plan_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_metadata ENABLE ROW LEVEL SECURITY;

-- Shared non-reserved practice questions: read-only for authenticated users
CREATE POLICY "questions_read_practice" ON public.questions
  FOR SELECT TO authenticated
  USING (origin <> 'reserved_mock');

-- Strict owner-only policies for every student-owned table
CREATE POLICY "profiles_own" ON public.profiles
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "attempts_own" ON public.attempts
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "q_attempts_own" ON public.question_attempts
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "bookmarks_own" ON public.bookmarks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notes_own" ON public.personal_notes
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "revision_own" ON public.revision_schedule
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "mistakes_own" ON public.mistake_notes
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "tasks_own" ON public.study_plan_tasks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "syllabus_own" ON public.syllabus_progress
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "presets_own" ON public.practice_presets
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "settings_own" ON public.user_settings
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "issues_own" ON public.question_issues
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "sync_meta_own" ON public.sync_metadata
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
