import {
  Question,
  Subject,
  Difficulty,
  ExamStage,
  QuestionOrigin,
  QuestionType,
  AttemptRecord,
  BookmarkRecord,
  TopicItem,
  UserPreferences,
  MigrationReport,
  ProfileId,
  ProfileProgressMeta,
  ProfileStudyBackup,
} from '@/types';

export interface QuestionFilter {
  /** Required when selection depends on attempts or bookmarks. */
  profileId?: ProfileId;
  stage?: ExamStage | 'all';
  subject?: Subject | 'all';
  topics?: string[];
  subtopics?: string[];
  difficulty?: Difficulty | 'mixed';
  questionType?: QuestionType | 'all';
  origin?: QuestionOrigin | 'all';
  selection?:
    | 'all'
    | 'unseen'
    | 'incorrect'
    | 'bookmarked'
    | 'randomized'
    | 'previously_attempted'
    | 'previously_correct';
  searchQuery?: string;
  limit?: number;
}

export interface ResetOptions {
  preserveUserImported?: boolean;
  preserveProgress?: boolean;
  /** Required when preserveProgress is false to confirm affecting both profiles. */
  confirmAllProfiles?: boolean;
}

export type AttemptAccessResult = 'owned' | 'forbidden' | 'not_found';

export interface BackupImportResult {
  attemptsImported: number;
  attemptsSkippedConflicts: number;
  bookmarksImported: number;
  preferencesRestored: boolean;
  warnings: string[];
}

export interface IQuestionRepository {
  // Shared Questions
  getAllQuestions(): Promise<Question[]>;
  getQuestions(filter?: QuestionFilter): Promise<Question[]>;
  getQuestionById(id: string): Promise<Question | undefined>;
  saveQuestions(questions: Question[]): Promise<number>;
  updateQuestion(question: Question): Promise<void>;
  deleteQuestion(id: string): Promise<void>;
  clearQuestions(): Promise<void>;

  // Profile-Scoped Attempts & History (explicit profileId required)
  getAllAttempts(profileId: ProfileId): Promise<AttemptRecord[]>;
  getAttemptById(profileId: ProfileId, id: string): Promise<AttemptRecord | undefined>;
  getAttemptAccess(profileId: ProfileId, id: string): Promise<AttemptAccessResult>;
  saveAttempt(profileId: ProfileId, attempt: AttemptRecord): Promise<void>;
  deleteAttempt(profileId: ProfileId, id: string): Promise<void>;
  clearAttempts(profileId: ProfileId): Promise<void>;

  // Profile-Scoped Bookmarks (explicit profileId required)
  getBookmarks(profileId: ProfileId): Promise<BookmarkRecord[]>;
  toggleBookmark(profileId: ProfileId, questionId: string, notes?: string): Promise<boolean>;
  saveBookmark(profileId: ProfileId, bookmark: BookmarkRecord): Promise<void>;
  isBookmarked(profileId: ProfileId, questionId: string): Promise<boolean>;
  clearBookmarks(profileId: ProfileId): Promise<void>;

  // Shared Topic Inventory
  getAllTopics(): Promise<TopicItem[]>;
  saveTopics(topics: TopicItem[]): Promise<void>;

  // Profile-Scoped Preferences & Metadata
  getPreferences(profileId: ProfileId): UserPreferences;
  savePreferences(profileId: ProfileId, prefs: Partial<UserPreferences>): void;
  getProfileMeta(profileId: ProfileId): Promise<ProfileProgressMeta | null>;
  saveProfileMeta(profileId: ProfileId, meta: Partial<Omit<ProfileProgressMeta, 'profileId'>>): Promise<void>;
  resetProfileProgress(profileId: ProfileId): Promise<void>;

  // Profile Backup & Restore
  exportProfileBackup(profileId: ProfileId): Promise<ProfileStudyBackup>;
  importProfileBackup(profileId: ProfileId, rawJson: string | unknown): Promise<BackupImportResult>;

  // Shared Bank Seeding, Migration & Reset
  isSeeded(): Promise<boolean>;
  seedInitialData(): Promise<number>;
  getLastMigrationReport(): MigrationReport | null;
  retryFailedMigrations(): Promise<MigrationReport>;
  resetBuiltInBanks(options?: ResetOptions): Promise<MigrationReport>;
  resetAllData(options?: { confirmAllProfiles?: boolean }): Promise<void>;
}
