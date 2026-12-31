import { z } from 'zod';
import { ProfileId } from '@/config/profiles.config';

export type { ProfileId };
export type ExamStage = 'cmce' | 'ccee';

export type QuestionOrigin = 'verified_cmce' | 'syllabus_practice' | 'user_imported' | 'reserved_mock';

export type ConfidenceLevel = 'confident' | 'unsure' | 'guessed';

export type MistakeCategory =
  | 'concept_not_understood'
  | 'confused_similar'
  | 'forgot_fact'
  | 'careless_mistake'
  | 'misread_question'
  | 'guessed_incorrectly'
  | 'practical_gap'
  | 'time_pressure'
  | 'other';

export type MockSetId = 'set-a' | 'set-b';

export type PracticeModeId =
  | 'adaptive'
  | 'weakness_killer'
  | 'unseen'
  | 'mistake_marathon'
  | 'due_revision'
  | 'rapid_revision'
  | 'hard_challenge'
  | 'practical_scenario'
  | 'subject_wise'
  | 'topic_wise'
  | 'session_wise'
  | 'mixed_ccee'
  | 'confidence_recovery'
  | 'mastery_verification'
  | 'custom';

export type Subject =
  | 'linux'
  | 'windows'
  | 'cross_platform'
  | 'cosa'
  | 'fundamental-computer-networks'
  | 'fcn'
  | 'programming-concepts'
  | 'pc'
  | 'it-infrastructure-devops'
  | 'iimd'
  | 'itid'
  | 'ndc'
  | 'compliance-audit'
  | 'security-concepts'
  | 'cyber-forensics'
  | 'pki'
  | string;

export type Difficulty = 'foundational' | 'intermediate' | 'advanced';

export type QuestionType =
  | 'conceptual'
  | 'command_syntax'
  | 'troubleshooting'
  | 'comparison'
  | 'scenario'
  | 'sequence'
  | 'configuration'
  | 'security'
  | 'command_output';

export interface QuestionOption {
  id: 'A' | 'B' | 'C' | 'D' | string;
  text: string;
}

export interface QuestionSource {
  document_id?: string;
  pdf_page_start?: number | null;
  pdf_page_end?: number | null;
  printed_page?: number | string | null;
  section?: string;
  evidence_summary?: string;
  [key: string]: any;
}

export interface Question {
  question_id: string;
  id?: string;
  subject: Subject;
  subjectId?: string;
  topic_id: string;
  topicId?: string;
  subtopic_id: string;
  subtopicId?: string;
  topic: string;
  topicName?: string;
  subtopic: string;
  subtopicName?: string;
  difficulty: Difficulty;
  question_type: QuestionType;
  questionType?: QuestionType;
  question_text: string;
  question?: string;
  options: QuestionOption[];
  correct_option_id: 'A' | 'B' | 'C' | 'D' | string;
  correctOptionId?: 'A' | 'B' | 'C' | 'D' | string;
  correctOptionIds?: string[];
  explanation: string;
  option_explanations: Record<string, string>;
  optionExplanations?: Record<string, string>;
  source: QuestionSource;
  tags: string[];
  related_question_ids?: string[];
  estimated_time_seconds?: number;
  /** Origin tracking for seed vs syllabus-practice vs user-imported vs reserved mock items */
  origin?: QuestionOrigin;
  /** Built-in bank ID that seeded this question, if applicable */
  bank_id?: string;
  /** Reserved unseen mock set identifier, when origin === 'reserved_mock' */
  mock_set_id?: MockSetId;
  /** Official paper code (e.g., ITISS05, ITISS06, ITISS07) when known */
  paper_code?: string;
  /** Question bank schema version / revision stamp */
  question_version?: number;
}

export interface QuestionBankFile {
  schema_version: string;
  subject: Subject;
  question_count: number;
  questions: Question[];
}

export interface TopicSubtopic {
  subtopic_id: string;
  subtopic: string;
  description?: string;
  concepts_to_cover?: string[];
  planned_question_count?: number;
  actual_question_count?: number;
  coverage_status?: string;
  sections?: string[];
  tags?: string[];
  difficulty_counts?: Record<Difficulty, number>;
}

export interface TopicItem {
  topic_id: string;
  subject: Subject;
  stage?: ExamStage;
  topic: string;
  question_count?: number;
  sections?: string[];
  tags?: string[];
  difficulty_counts?: Record<Difficulty, number>;
  subtopics: TopicSubtopic[];
}

export interface TopicInventoryFile {
  schema_version: string;
  hierarchy: string;
  topics: TopicItem[];
}

export interface QuizQuestionItem {
  questionId: string;
  originalQuestion: Question;
  displayOptions: QuestionOption[]; // May be randomized or ordered
  selectedOptionId: string | null;
  isMarkedForReview: boolean;
  timeSpentSeconds: number;
  /** Optional learner confidence recorded separately from correctness */
  confidence?: ConfidenceLevel;
  /** Option IDs struck through / eliminated by candidate */
  eliminatedOptionIds?: string[];
  /** Whether the candidate has viewed this question during the session */
  visited?: boolean;
  /** ISO timestamp when this answer was last selected */
  answeredAt?: string;
  /** Optional mistake classification added during review */
  mistakeCategory?: MistakeCategory;
}

export interface AttemptRecord {
  id: string;
  /** Mandatory candidate profile owner */
  profileId: ProfileId;
  mode: 'practice' | 'exam';
  title: string;
  subjectFilter: Subject | 'all';
  examStage?: ExamStage | 'all';
  paperId?: string;
  paperCode?: string;
  paperAllocations?: { subject: Subject; count: number }[];
  isCombinedMock?: boolean;
  topicFilter?: string[];
  subtopicFilter?: string[];
  difficultyFilter?: Difficulty | 'mixed';
  timeLimitMinutes?: number;
  /** Absolute ISO deadline timestamp for timed exams (survives refresh & background tabs) */
  deadlineAt?: string;
  /** Last active question index for seamless session restoration */
  currentIndex?: number;
  /** Deterministic seed used when creating shuffled sessions */
  sessionSeed?: number;
  /** Optional adaptive/quick mode identifier */
  practiceModeId?: PracticeModeId;
  /** True when the attempt uses reserved unseen mock set questions */
  isReservedMock?: boolean;
  mockSetId?: MockSetId;
  /** True if this was the profile's first exposure to the reserved mock set */
  isFirstExposureMock?: boolean;
  /** Strict exam simulation locks unrestricted pause and hides feedback */
  isStrictExam?: boolean;
  pauseAllowed?: boolean;
  submittedVia?: 'manual' | 'timeout';
  startedAt: string; // ISO
  submittedAt?: string; // ISO
  totalQuestions: number;
  timeSpentSeconds: number;
  isCompleted: boolean;
  items: QuizQuestionItem[];
  score?: {
    rawScore: number;
    total: number;
    accuracyPct: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
  };
}

export interface BankMigrationDiagnostic {
  bankId: string;
  subject: Subject;
  stage: ExamStage;
  file: string;
  version: string;
  status: 'loaded' | 'up_to_date' | 'failed' | 'conflict_skipped' | 'fallback_loaded';
  insertedCount: number;
  skippedExistingCount: number;
  conflictIds: string[];
  expectedCount?: number;
  error?: string;
}

export interface MigrationReport {
  status: 'complete' | 'partial' | 'failed';
  startedAt: string;
  completedAt: string;
  banks: BankMigrationDiagnostic[];
  totalInserted: number;
  totalConflicts: number;
  failedBanks: string[];
  warnings: string[];
}

export interface BookmarkRecord {
  /** Composite key: `${profileId}::${questionId}` */
  compositeKey?: string;
  profileId: ProfileId;
  questionId: string;
  bookmarkedAt: string;
  notes?: string;
}

export interface ProfileProgressMeta {
  profileId: ProfileId;
  lastVisitedSubject?: string;
  lastVisitedStage?: ExamStage;
  lastVisitedRoute?: string;
  lastVisitedTopic?: string;
  lastBackupAt?: string;
  lastSyncAt?: string;
  backupHistory?: { exportedAt: string; attemptsCount: number; bookmarksCount: number; notesCount: number }[];
  recentlySelectedFilters?: { label: string; subject: string; topics: string[]; updatedAt: string }[];
  /** Profiles with completed first exposure to a reserved mock set */
  exposedMockSets?: MockSetId[];
  /** Whether optional comparison view is explicitly enabled by this user */
  updatedAt: string;
}

export interface RevisionScheduleRecord {
  /** Composite key: `${profileId}::${questionId}` */
  compositeKey: string;
  profileId: ProfileId;
  questionId: string;
  subject: Subject;
  topic: string;
  lastReviewedDate: string; // local YYYY-MM-DD
  lastReviewedAt: string; // ISO
  nextReviewDate: string; // local YYYY-MM-DD
  intervalDays: number;
  reviewCount: number;
  consecutiveCorrect: number;
  consecutiveIncorrect: number;
  lastCorrect: boolean;
  lastConfidence?: ConfidenceLevel;
  everIncorrect: boolean;
  updatedAt: string;
}

export interface MistakeNoteRecord {
  /** Composite key: `${profileId}::${questionId}` */
  compositeKey: string;
  profileId: ProfileId;
  questionId: string;
  subject: Subject;
  topic: string;
  selectedOptionId: string;
  correctOptionId: string;
  attemptDate: string; // ISO
  attemptNumber: number;
  confidence?: ConfidenceLevel;
  category: MistakeCategory;
  personalNote?: string;
  repeatMistakeCount: number;
  resolved: boolean;
  resolvedAt?: string;
  updatedAt: string;
}

export interface PersonalNoteRecord {
  id: string;
  profileId: ProfileId;
  title: string;
  content: string; // Markdown (safely rendered)
  subject?: Subject;
  topic?: string;
  questionId?: string;
  tags: string[];
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlanConfig {
  examDate?: string; // YYYY-MM-DD
  weekdayStudyMinutes: number;
  weekendStudyMinutes: number;
  customDailyMinutes: Record<string, number>; // optional per-weekday or YYYY-MM-DD overrides
  restDays: number[]; // 0=Sun..6=Sat
  revisionBufferDays: number;
  preferredDailyQuestionTarget: number;
  preferredSessionMinutes: number;
  subjectPriorities: Record<string, 'high' | 'medium' | 'low'>;
  masteryTargetPct: number;
}

export type StudyTaskKind = 'new' | 'weak_topic' | 'revision' | 'mistakes' | 'mock_exam' | 'syllabus';
export type StudyTaskStatus = 'pending' | 'completed' | 'skipped' | 'rescheduled';

export interface StudyPlanTask {
  id: string;
  profileId: ProfileId;
  date: string; // YYYY-MM-DD
  title: string;
  kind: StudyTaskKind;
  subject?: Subject;
  topic?: string;
  questionCount: number;
  estimatedMinutes: number;
  actualMinutes?: number;
  status: StudyTaskStatus;
  order: number;
  isManual?: boolean;
  paperId?: string;
  completedAt?: string;
  updatedAt: string;
}

export interface SyllabusProgressRecord {
  /** Composite key: `${profileId}::${entryId}` */
  compositeKey: string;
  profileId: ProfileId;
  entryId: string;
  subject: Subject;
  sessionLabel: string;
  studied: boolean;
  studiedAt?: string;
  updatedAt: string;
}

export interface PracticePresetRecord {
  id: string;
  profileId: ProfileId;
  name: string;
  config: {
    stage: ExamStage | 'all';
    subject: Subject | 'all';
    topics: string[];
    subtopics: string[];
    sections?: string[];
    difficulty: Difficulty | 'mixed';
    questionType?: QuestionType | 'all';
    selection: string;
    mode: 'practice' | 'exam';
    practiceModeId?: PracticeModeId;
    questionCount: number;
    randomizeQuestions: boolean;
    randomizeOptions: boolean;
    prioritizeRevision: boolean;
    enableTimer: boolean;
    timerMinutes: number;
    confidenceFilter?: ConfidenceLevel | 'all';
    masteryFilter?: string;
    revisionFilter?: 'all' | 'due' | 'overdue' | 'upcoming';
    bookmarkedOnly?: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface QuestionIssueReport {
  id: string;
  profileId: ProfileId;
  questionId: string;
  subject: Subject;
  reason: 'wrong_answer' | 'ambiguous' | 'typo' | 'explanation' | 'duplicate' | 'other';
  description: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  profileId: ProfileId;
  entity: 'attempt' | 'bookmark' | 'note' | 'revision' | 'mistake' | 'task' | 'syllabus' | 'preset' | 'settings';
  recordId: string;
  operation: 'upsert' | 'delete';
  payload?: unknown;
  attempts: number;
  lastError?: string;
  status: 'pending' | 'syncing' | 'failed' | 'synced';
  createdAt: string;
  updatedAt: string;
}

export interface ProfileStudyBackup {
  schemaVersion: string;
  app: string;
  profileId: ProfileId;
  questionBankVersion?: string;
  exportedAt: string;
  attempts: AttemptRecord[];
  bookmarks: BookmarkRecord[];
  preferences: UserPreferences;
  progressMeta?: ProfileProgressMeta | null;
  revisionSchedule?: RevisionScheduleRecord[];
  mistakeNotes?: MistakeNoteRecord[];
  personalNotes?: PersonalNoteRecord[];
  studyPlanConfig?: StudyPlanConfig;
  studyPlanTasks?: StudyPlanTask[];
  syllabusProgress?: SyllabusProgressRecord[];
  practicePresets?: PracticePresetRecord[];
  questionIssues?: QuestionIssueReport[];
}

export interface UserPreferences {
  theme: 'dark' | 'light' | 'system';
  userName: string;
  sidebarCollapsed: boolean;
  practicePassingThreshold: number;
  soundEnabled: boolean;
  keyboardShortcutsEnabled: boolean;
  defaultTimerMinutes: number;
  dailyQuestionTarget?: number;
  dailyMinutesTarget?: number;
  preferredTrack?: ExamStage;
  examDate?: string;
  weekdayStudyMinutes?: number;
  weekendStudyMinutes?: number;
  restDays?: number[];
  revisionBufferDays?: number;
  preferredSessionMinutes?: number;
  masteryTargetPct?: number;
  preferredDifficulty?: Difficulty | 'mixed';
  defaultShuffleOptions?: boolean;
  defaultShuffleQuestions?: boolean;
  defaultPracticeTimerEnabled?: boolean;
  confirmBeforeLogout?: boolean;
  reducedMotion?: boolean;
  compactLayout?: boolean;
  textScale?: 'normal' | 'large';
  reminders?: {
    revision: boolean;
    dailyStudy: boolean;
    examCountdown: boolean;
    upcomingMock: boolean;
    silent: boolean;
  };
  studyPlanConfig?: StudyPlanConfig;
}

export const ProfileBackupSchema = z.object({
  schemaVersion: z.string(),
  app: z.string().optional(),
  profileId: z.enum(['mayur', 'sakshi']),
  questionBankVersion: z.string().optional(),
  exportedAt: z.string(),
  attempts: z.array(z.any()),
  bookmarks: z.array(z.any()),
  preferences: z.object({
    theme: z.enum(['dark', 'light', 'system']).optional(),
    userName: z.string().optional(),
    sidebarCollapsed: z.boolean().optional(),
    practicePassingThreshold: z.number().min(10).max(100).optional(),
    soundEnabled: z.boolean().optional(),
    keyboardShortcutsEnabled: z.boolean().optional(),
    defaultTimerMinutes: z.number().min(5).max(240).optional(),
    dailyQuestionTarget: z.number().min(1).max(500).optional(),
    dailyMinutesTarget: z.number().min(5).max(480).optional(),
    preferredTrack: z.enum(['cmce', 'ccee']).optional(),
    examDate: z.string().optional(),
  }).passthrough(),
  progressMeta: z.any().nullable().optional(),
  revisionSchedule: z.array(z.any()).optional(),
  mistakeNotes: z.array(z.any()).optional(),
  personalNotes: z.array(z.any()).optional(),
  studyPlanConfig: z.any().optional(),
  studyPlanTasks: z.array(z.any()).optional(),
  syllabusProgress: z.array(z.any()).optional(),
  practicePresets: z.array(z.any()).optional(),
  questionIssues: z.array(z.any()).optional(),
});

// Zod Validation Schemas
export const QuestionOptionSchema = z.object({
  id: z.string(),
  text: z.string().min(1, 'Option text cannot be empty'),
});

export const QuestionSourceSchema = z.object({
  document_id: z.string().optional(),
  pdf_page_start: z.number().nullable().optional(),
  pdf_page_end: z.number().nullable().optional(),
  printed_page: z.union([z.number(), z.string()]).nullable().optional(),
  section: z.string().optional(),
  evidence_summary: z.string().optional(),
}).passthrough();

export const QuestionSchema = z.object({
  question_id: z.string().optional(),
  id: z.string().optional(),
  subject: z.string(),
  subjectId: z.string().optional(),
  topic_id: z.string().optional(),
  topicId: z.string().optional(),
  subtopic_id: z.string().optional(),
  subtopicId: z.string().optional(),
  topic: z.string().optional(),
  topicName: z.string().optional(),
  subtopic: z.string().optional(),
  subtopicName: z.string().optional(),
  difficulty: z.string().optional().default('intermediate'),
  question_type: z.string().optional().default('conceptual'),
  questionType: z.string().optional(),
  question_text: z.string().optional(),
  question: z.string().optional(),
  options: z.array(QuestionOptionSchema).min(2, 'Must contain at least 2 options'),
  correct_option_id: z.string().optional(),
  correctOptionId: z.string().optional(),
  correctOptionIds: z.array(z.string()).optional(),
  explanation: z.string().optional().default(''),
  option_explanations: z.record(z.string()).optional().default({}),
  optionExplanations: z.record(z.string()).optional().default({}),
  source: z.any().optional().default({ document_id: 'unknown' }),
  tags: z.array(z.string()).optional().default([]),
  related_question_ids: z.array(z.string()).optional().default([]),
  estimated_time_seconds: z.number().optional().default(60),
}).passthrough();

export const QuestionBankFileSchema = z.object({
  schema_version: z.string().optional().default('1.0.0'),
  subject: z.string().optional(),
  question_count: z.number().optional(),
  questions: z.array(z.any()),
}).passthrough();

export const CombinedManifestSchema = z.object({
  schema_version: z.string().optional(),
  subjects: z.array(z.string()).optional(),
  questions_generated: z.number().optional(),
  question_counts_by_subject: z.record(z.number()).optional(),
}).passthrough();
