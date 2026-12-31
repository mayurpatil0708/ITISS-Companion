import {
  Question,
  QuestionOption,
  AttemptRecord,
  QuizQuestionItem,
  Subject,
  Difficulty,
  ExamStage,
  ProfileId,
  PracticeModeId,
  ConfidenceLevel,
  MockSetId,
} from '@/types';
import { questionRepository } from '../storage/indexeddb.repository';
import { ExamPaperBlueprint } from '@/data/exam-patterns';
import { getSubjectShortTitle, getSubjectStage, matchesSubjectFilter } from '@/data/subject-registry';
import { createSeededRandom } from '@/utils/crypto';
import { AdaptiveCandidateProfile, selectAdaptiveQuestions } from '@/services/learning/adaptive.engine';
import { SpacedRepetitionService } from '@/services/learning/srs.engine';
import { getTodayKey } from '@/utils/dates';

export interface PracticeConfig {
  questionIds?: string[]; // explicit notebook selection, still subject to bank and stage filters
  stage?: ExamStage | 'all';
  subject: Subject | 'all';
  topics: string[];
  subtopics?: string[];
  sections?: string[];
  difficulty: Difficulty | 'mixed';
  questionType?: Question['question_type'] | 'all';
  confidenceFilter?: ConfidenceLevel | 'all';
  revisionFilter?: 'all' | 'due' | 'overdue' | 'upcoming';
  practiceModeId?: PracticeModeId;
  questionCount: number;
  selection:
    | 'all'
    | 'unseen'
    | 'incorrect'
    | 'bookmarked'
    | 'randomized'
    | 'previously_attempted'
    | 'previously_correct'
    | 'due_revision';
  mode: 'practice' | 'exam';
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  timeLimitMinutes?: number;
  /** When true, orders previously incorrect items first, then unseen, then previously correct. */
  prioritizeRevision?: boolean;
  /** Optional explicit seed for reproducible session generation */
  seed?: number;
  /** Optional custom title override */
  customTitle?: string;
}

export interface QuizScoreBreakdown {
  rawScore: number;
  total: number;
  accuracyPct: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  timeSpentSeconds: number;
  subjectBreakdown?: Record<Subject, { total: number; correct: number; incorrect: number; unanswered: number; accuracyPct: number }>;
  topicBreakdown: Record<string, { total: number; correct: number; accuracyPct: number }>;
  difficultyBreakdown: Record<Difficulty, { total: number; correct: number; accuracyPct: number }>;
}

export class QuizService {
  /**
   * Helper to shuffle an array immutably (optionally seeded for deterministic session restore)
   */
  public static shuffle<T>(array: T[], rng: () => number = Math.random): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  private static submitLocks = new Map<string, Promise<AttemptRecord>>();

  /**
   * Sorts options in canonical sequence:
   * Alphabetical A, B, C, D, ... or ascending alphanumeric order.
   */
  public static sortOptionsCanonically(options: QuestionOption[]): QuestionOption[] {
    return [...options].sort((a, b) => {
      const idA = String(a.id).trim().toUpperCase();
      const idB = String(b.id).trim().toUpperCase();
      return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  /**
   * Prepare options for display.
   * Guarantees canonical A, B, C, D sequence unless randomize is explicitly true.
   * Preserves stable option IDs across all modes so correct keys & explanations stay intact.
   */
  public static prepareDisplayOptions(
    options: QuestionOption[],
    randomize: boolean = false,
    rng?: () => number
  ): QuestionOption[] {
    if (randomize) {
      return this.shuffle(options, rng);
    }
    return this.sortOptionsCanonically(options);
  }

  /**
   * Removes any duplicate question IDs while preserving order.
   */
  private static dedupeQuestions(questions: Question[]): Question[] {
    const seen = new Set<string>();
    const out: Question[] = [];
    for (const q of questions) {
      if (!seen.has(q.question_id)) {
        seen.add(q.question_id);
        out.push(q);
      }
    }
    return out;
  }

  /**
   * Prioritizes revision items: previously incorrect first, then never attempted, then remaining.
   */
  private static async prioritizeForRevision(
    profileId: ProfileId,
    questions: Question[],
    randomizeWithinBuckets: boolean
  ): Promise<Question[]> {
    const attempts = await questionRepository.getAllAttempts(profileId);
    const incorrectIds = new Set<string>();
    const attemptedIds = new Set<string>();

    for (const att of attempts) {
      for (const item of att.items) {
        if (item.selectedOptionId) {
          attemptedIds.add(item.questionId);
          if (item.selectedOptionId !== item.originalQuestion.correct_option_id) {
            incorrectIds.add(item.questionId);
          }
        }
      }
    }

    const bucketIncorrect: Question[] = [];
    const bucketUnseen: Question[] = [];
    const bucketOther: Question[] = [];

    for (const q of questions) {
      if (incorrectIds.has(q.question_id)) bucketIncorrect.push(q);
      else if (!attemptedIds.has(q.question_id)) bucketUnseen.push(q);
      else bucketOther.push(q);
    }

    const maybeShuffle = (list: Question[]) => (randomizeWithinBuckets ? this.shuffle(list) : list);
    return [
      ...maybeShuffle(bucketIncorrect),
      ...maybeShuffle(bucketUnseen),
      ...maybeShuffle(bucketOther),
    ];
  }

  private static async buildAdaptiveProfile(profileId: ProfileId): Promise<AdaptiveCandidateProfile> {
    const [attempts, bookmarks, revisions] = await Promise.all([
      questionRepository.getAllAttempts(profileId),
      questionRepository.getBookmarks(profileId),
      questionRepository.getRevisionSchedules(profileId),
    ]);

    const attemptedIds = new Set<string>();
    const incorrectIds = new Set<string>();
    const correctIds = new Set<string>();
    const missCounts = new Map<string, number>();
    const lowConfidenceIds = new Set<string>();
    const overconfidentMissIds = new Set<string>();
    const lastAttemptedAt = new Map<string, number>();
    const topicStats = new Map<string, { total: number; correct: number }>();

    const chrono = [...attempts].sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );
    for (const att of chrono) {
      const ts = new Date(att.submittedAt || att.startedAt).getTime();
      for (const item of att.items) {
        if (!item.selectedOptionId) continue;
        const q = item.originalQuestion;
        const isCorrect = item.selectedOptionId === q.correct_option_id;
        attemptedIds.add(item.questionId);
        lastAttemptedAt.set(item.questionId, ts);

        if (isCorrect) {
          correctIds.add(item.questionId);
        } else {
          incorrectIds.add(item.questionId);
          missCounts.set(item.questionId, (missCounts.get(item.questionId) || 0) + 1);
          if (item.confidence === 'confident') overconfidentMissIds.add(item.questionId);
        }
        if (item.confidence === 'guessed' || item.confidence === 'unsure') {
          lowConfidenceIds.add(item.questionId);
        }

        const tKey = q.topic || 'General';
        const prev = topicStats.get(tKey) || { total: 0, correct: 0 };
        prev.total++;
        if (isCorrect) prev.correct++;
        topicStats.set(tKey, prev);
      }
    }

    const weakTopics = new Set<string>();
    for (const [topic, st] of topicStats.entries()) {
      if (st.total >= 2 && st.correct / st.total < 0.7) {
        weakTopics.add(topic);
      }
    }

    return {
      attemptedIds,
      incorrectIds,
      correctIds,
      missCounts,
      bookmarkedIds: new Set(bookmarks.map((b) => b.questionId)),
      lowConfidenceIds,
      overconfidentMissIds,
      weakTopics,
      lastAttemptedAt,
      revisions: new Map(revisions.map((r) => [r.questionId, r])),
    };
  }

  /**
   * Generates a new quiz attempt from practice configuration (supports all 15 adaptive/quick modes)
   */
  public static async createAttempt(profileId: ProfileId, config: PracticeConfig): Promise<AttemptRecord> {
    const seed = config.seed ?? (Date.now() & 0x7fffffff);
    const rng = createSeededRandom(seed);

    let eligibleQuestions = this.dedupeQuestions(
      await questionRepository.getQuestions({
        profileId,
        stage: config.stage,
        subject: config.subject,
        topics: config.topics,
        subtopics: config.subtopics,
        sections: config.sections,
        difficulty: config.difficulty,
        questionType: config.questionType,
        confidence: config.confidenceFilter,
        revisionStatus: config.revisionFilter,
        excludeReservedMock: true,
        selection: config.selection,
      })
    );

    if (config.questionIds) {
      const allowed = new Set(config.questionIds);
      eligibleQuestions = eligibleQuestions.filter(q => allowed.has(q.question_id));
    }
    if (eligibleQuestions.length === 0) {
      throw new Error('No questions match the selected criteria. Try adjusting your subject, topics, or difficulty.');
    }

    let selectedQuestions = [...eligibleQuestions];
    if (config.practiceModeId && config.practiceModeId !== 'custom') {
      const history = await this.buildAdaptiveProfile(profileId);
      const adaptiveRes = selectAdaptiveQuestions({
        pool: eligibleQuestions,
        count: config.questionCount,
        modeId: config.practiceModeId,
        history,
        seed,
        todayKey: getTodayKey(),
      });
      selectedQuestions = adaptiveRes.questions;
      if (selectedQuestions.length === 0) {
        throw new Error('No questions match this adaptive mode yet. Try practicing unseen questions first.');
      }
    } else {
      if (config.prioritizeRevision) {
        selectedQuestions = await this.prioritizeForRevision(profileId, selectedQuestions, config.randomizeQuestions);
      } else if (config.randomizeQuestions) {
        selectedQuestions = this.shuffle(selectedQuestions, rng);
      }
      const count = Math.min(config.questionCount, selectedQuestions.length);
      selectedQuestions = selectedQuestions.slice(0, count);
    }

    const items: QuizQuestionItem[] = selectedQuestions.map((q, idx) => ({
      questionId: q.question_id,
      originalQuestion: q,
      displayOptions: this.prepareDisplayOptions(q.options, config.randomizeOptions, rng),
      selectedOptionId: null,
      isMarkedForReview: false,
      timeSpentSeconds: 0,
      visited: idx === 0,
      eliminatedOptionIds: [],
    }));

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const deadlineAt = config.timeLimitMinutes
      ? new Date(nowMs + config.timeLimitMinutes * 60_000).toISOString()
      : undefined;
    const subjectTitle =
      config.subject === 'all'
        ? config.stage && config.stage !== 'all'
          ? config.stage.toUpperCase()
          : 'Comprehensive'
        : getSubjectShortTitle(config.subject);
    const modeTitle = config.mode === 'exam' ? 'Mock Exam' : 'Practice Session';
    const derivedStage =
      config.stage && config.stage !== 'all'
        ? config.stage
        : config.subject !== 'all'
        ? getSubjectStage(config.subject) || undefined
        : 'all';

    const attempt: AttemptRecord = {
      id: `attempt_${nowMs}_${Math.random().toString(36).substring(2, 9)}`,
      profileId,
      mode: config.mode,
      title: config.customTitle || `${subjectTitle} ${modeTitle}`,
      subjectFilter: config.subject,
      examStage: derivedStage,
      topicFilter: config.topics,
      subtopicFilter: config.subtopics,
      difficultyFilter: config.difficulty,
      timeLimitMinutes: config.timeLimitMinutes,
      deadlineAt,
      currentIndex: 0,
      sessionSeed: seed,
      practiceModeId: config.practiceModeId,
      isStrictExam: config.mode === 'exam' && Boolean(config.timeLimitMinutes),
      pauseAllowed: config.mode !== 'exam',
      startedAt: now,
      totalQuestions: items.length,
      timeSpentSeconds: 0,
      isCompleted: false,
      items,
    };

    await questionRepository.saveAttempt(profileId, attempt);
    return attempt;
  }

  /**
   * Generates a reserved unseen mock exam strictly from the isolated holdout bank.
   * Refuses cross-subject substitution and tracks first-exposure vs repeat status.
   */
  public static async createReservedMockAttempt(
    profileId: ProfileId,
    blueprint: ExamPaperBlueprint,
    mockSetId: MockSetId,
    options?: { randomizeOptions?: boolean; seed?: number }
  ): Promise<AttemptRecord> {
    const reservedAll = await questionRepository.getReservedMockQuestions(mockSetId);
    if (reservedAll.length === 0) {
      throw new Error(
        `Reserved Mock ${mockSetId.toUpperCase()} question bank is not populated yet. Use bank-based mock papers until verified holdout questions are added.`
      );
    }

    const seed = options?.seed ?? (Date.now() & 0x7fffffff);
    const rng = createSeededRandom(seed);
    const selectedQuestions: Question[] = [];
    const usedIds = new Set<string>();
    const shortfalls: string[] = [];
    const pools: { subject: Subject; needed: number; pool: Question[] }[] = [];

    for (const alloc of blueprint.allocations) {
      const pool = this.dedupeQuestions(
        reservedAll.filter((q) => matchesSubjectFilter(q.subject, alloc.subject))
      ).filter((q) => !usedIds.has(q.question_id));
      if (pool.length < alloc.count) {
        shortfalls.push(`${getSubjectShortTitle(alloc.subject)}: need ${alloc.count}, available ${pool.length}`);
      } else {
        pools.push({ subject: alloc.subject, needed: alloc.count, pool });
      }
    }

    if (shortfalls.length > 0) {
      throw new Error(
        `Reserved ${mockSetId.toUpperCase()} cannot build ${blueprint.code} without cross-subject substitution: ${shortfalls.join('; ')}.`
      );
    }

    for (const entry of pools) {
      for (const q of this.shuffle(entry.pool, rng).slice(0, entry.needed)) {
        usedIds.add(q.question_id);
        selectedQuestions.push(q);
      }
    }

    const meta = await questionRepository.getProfileMeta(profileId);
    const alreadyExposed = (meta?.exposedMockSets || []).includes(mockSetId);
    const nowMs = Date.now();
    const attempt: AttemptRecord = {
      id: `mock_${mockSetId}_${nowMs}_${Math.random().toString(36).substring(2, 8)}`,
      profileId,
      mode: 'exam',
      title: `${blueprint.title} (${mockSetId.toUpperCase()})`,
      subjectFilter: blueprint.allocations.length === 1 ? blueprint.allocations[0].subject : 'all',
      examStage: blueprint.stage,
      paperId: blueprint.id,
      paperCode: blueprint.code,
      paperAllocations: blueprint.allocations,
      isCombinedMock: blueprint.isCombined,
      isReservedMock: true,
      mockSetId,
      isFirstExposureMock: !alreadyExposed,
      isStrictExam: true,
      pauseAllowed: false,
      timeLimitMinutes: blueprint.timeLimitMinutes,
      deadlineAt: new Date(nowMs + blueprint.timeLimitMinutes * 60_000).toISOString(),
      currentIndex: 0,
      sessionSeed: seed,
      startedAt: new Date(nowMs).toISOString(),
      totalQuestions: selectedQuestions.length,
      timeSpentSeconds: 0,
      isCompleted: false,
      items: selectedQuestions.map((q, idx) => ({
        questionId: q.question_id,
        originalQuestion: q,
        displayOptions: this.prepareDisplayOptions(q.options, options?.randomizeOptions ?? false, rng),
        selectedOptionId: null,
        isMarkedForReview: false,
        timeSpentSeconds: 0,
        visited: idx === 0,
        eliminatedOptionIds: [],
      })),
    };

    await questionRepository.saveAttempt(profileId, attempt);
    return attempt;
  }

  /**
   * Generates a paper-pattern mock examination strictly enforcing subject-wise allocations.
   * NEVER silently substitutes questions from another subject when a pool is insufficient.
   * Guarantees zero duplicate question IDs across the entire generated examination.
   */
  public static async createBlueprintAttempt(
    profileId: ProfileId,
    blueprint: ExamPaperBlueprint,
    options?: {
      randomizeOptions?: boolean;
      selection?: PracticeConfig['selection'];
      difficulty?: Difficulty | 'mixed';
    }
  ): Promise<AttemptRecord> {
    const randomizeOptions = options?.randomizeOptions ?? false;
    const selection = options?.selection ?? 'all';
    const difficulty = options?.difficulty ?? 'mixed';

    const selectedQuestions: Question[] = [];
    const usedIds = new Set<string>();
    const shortfalls: string[] = [];
    const subjectPools: { subject: Subject; needed: number; pool: Question[] }[] = [];

    // First verify ALL subject pools meet exact required counts before saving anything
    for (const alloc of blueprint.allocations) {
      const pool = this.dedupeQuestions(
        await questionRepository.getQuestions({
          profileId,
          subject: alloc.subject,
          difficulty,
          selection: selection === 'randomized' ? 'all' : selection,
        })
      ).filter((q) => !usedIds.has(q.question_id));

      if (pool.length < alloc.count) {
        shortfalls.push(
          `${getSubjectShortTitle(alloc.subject)} (${alloc.subject}): need ${alloc.count}, available ${pool.length}`
        );
      } else {
        subjectPools.push({ subject: alloc.subject, needed: alloc.count, pool });
      }
    }

    if (shortfalls.length > 0) {
      throw new Error(
        `Cannot generate ${blueprint.code} mock exam without cross-subject substitution. Insufficient question pool for: ${shortfalls.join('; ')}.`
      );
    }

    for (const entry of subjectPools) {
      const shuffled = this.shuffle(entry.pool);
      const picked: Question[] = [];
      for (const q of shuffled) {
        if (picked.length >= entry.needed) break;
        if (!usedIds.has(q.question_id)) {
          usedIds.add(q.question_id);
          picked.push(q);
        }
      }
      if (picked.length !== entry.needed) {
        throw new Error(
          `Allocation mismatch for ${entry.subject}: picked ${picked.length} of ${entry.needed} unique questions.`
        );
      }
      selectedQuestions.push(...picked);
    }

    const nowMs = Date.now();
    const items: QuizQuestionItem[] = selectedQuestions.map((q, idx) => ({
      questionId: q.question_id,
      originalQuestion: q,
      displayOptions: this.prepareDisplayOptions(q.options, randomizeOptions),
      selectedOptionId: null,
      isMarkedForReview: false,
      timeSpentSeconds: 0,
      visited: idx === 0,
      eliminatedOptionIds: [],
    }));

    const attempt: AttemptRecord = {
      id: `attempt_${nowMs}_${Math.random().toString(36).substring(2, 9)}`,
      profileId,
      mode: 'exam',
      title: blueprint.title,
      subjectFilter: blueprint.allocations.length === 1 ? blueprint.allocations[0].subject : 'all',
      examStage: blueprint.stage,
      paperId: blueprint.id,
      paperCode: blueprint.code,
      paperAllocations: blueprint.allocations,
      isCombinedMock: blueprint.isCombined,
      difficultyFilter: difficulty,
      timeLimitMinutes: blueprint.timeLimitMinutes,
      deadlineAt: new Date(nowMs + blueprint.timeLimitMinutes * 60_000).toISOString(),
      currentIndex: 0,
      isStrictExam: true,
      pauseAllowed: false,
      startedAt: new Date(nowMs).toISOString(),
      totalQuestions: items.length,
      timeSpentSeconds: 0,
      isCompleted: false,
      items,
    };

    await questionRepository.saveAttempt(profileId, attempt);
    return attempt;
  }

  /**
   * Creates a retry practice session scoped strictly to the incorrect questions from a specific attempt.
   */
  public static async createRetryIncorrectAttempt(
    profileId: ProfileId,
    sourceAttempt: AttemptRecord,
    options?: { randomizeQuestions?: boolean; randomizeOptions?: boolean }
  ): Promise<AttemptRecord> {
    if (sourceAttempt.profileId !== profileId) {
      throw new Error('Cannot retry an attempt belonging to a different candidate profile.');
    }

    const incorrectQuestions = this.dedupeQuestions(
      sourceAttempt.items
        .filter((item) => item.selectedOptionId && item.selectedOptionId !== item.originalQuestion.correct_option_id)
        .map((item) => item.originalQuestion)
    );

    if (incorrectQuestions.length === 0) {
      throw new Error('No incorrect answers found in this attempt to retry.');
    }

    const ordered = options?.randomizeQuestions ? this.shuffle(incorrectQuestions) : incorrectQuestions;
    const items: QuizQuestionItem[] = ordered.map((q) => ({
      questionId: q.question_id,
      originalQuestion: q,
      displayOptions: this.prepareDisplayOptions(q.options, options?.randomizeOptions ?? false),
      selectedOptionId: null,
      isMarkedForReview: false,
      timeSpentSeconds: 0,
    }));

    const attempt: AttemptRecord = {
      id: `attempt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      profileId,
      mode: 'practice',
      title: `Retry Incorrect — ${sourceAttempt.title}`,
      subjectFilter: sourceAttempt.subjectFilter,
      examStage: sourceAttempt.examStage,
      startedAt: new Date().toISOString(),
      totalQuestions: items.length,
      timeSpentSeconds: 0,
      isCompleted: false,
      items,
    };

    await questionRepository.saveAttempt(profileId, attempt);
    return attempt;
  }

  /**
   * Calculates detailed score breakdown for a completed or in-progress attempt
   */
  public static calculateScore(attempt: AttemptRecord): QuizScoreBreakdown {
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;

    const subjectStats: Record<Subject, { total: number; correct: number; incorrect: number; unanswered: number }> = {};
    const topicStats: Record<string, { total: number; correct: number }> = {};
    const diffStats: Record<Difficulty, { total: number; correct: number }> = {
      foundational: { total: 0, correct: 0 },
      intermediate: { total: 0, correct: 0 },
      advanced: { total: 0, correct: 0 },
    };

    for (const item of attempt.items) {
      const q = item.originalQuestion;
      const subj = q.subject || 'unknown';
      const topic = q.topic || 'General';
      const diff = q.difficulty || 'intermediate';

      if (!subjectStats[subj]) {
        subjectStats[subj] = { total: 0, correct: 0, incorrect: 0, unanswered: 0 };
      }
      subjectStats[subj].total++;

      if (!topicStats[topic]) {
        topicStats[topic] = { total: 0, correct: 0 };
      }
      topicStats[topic].total++;

      if (diffStats[diff]) {
        diffStats[diff].total++;
      }

      if (!item.selectedOptionId) {
        unansweredCount++;
        subjectStats[subj].unanswered++;
      } else if (item.selectedOptionId === q.correct_option_id) {
        correctCount++;
        subjectStats[subj].correct++;
        topicStats[topic].correct++;
        if (diffStats[diff]) diffStats[diff].correct++;
      } else {
        incorrectCount++;
        subjectStats[subj].incorrect++;
      }
    }

    const total = attempt.items.length;
    const accuracyPct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    const subjectBreakdown: QuizScoreBreakdown['subjectBreakdown'] = {};
    for (const [subj, stats] of Object.entries(subjectStats)) {
      subjectBreakdown[subj] = {
        ...stats,
        accuracyPct: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
      };
    }

    const topicBreakdown: Record<string, { total: number; correct: number; accuracyPct: number }> = {};
    for (const [top, stats] of Object.entries(topicStats)) {
      topicBreakdown[top] = {
        total: stats.total,
        correct: stats.correct,
        accuracyPct: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
      };
    }

    const difficultyBreakdown: Record<Difficulty, { total: number; correct: number; accuracyPct: number }> = {
      foundational: {
        total: diffStats.foundational.total,
        correct: diffStats.foundational.correct,
        accuracyPct:
          diffStats.foundational.total > 0
            ? Math.round((diffStats.foundational.correct / diffStats.foundational.total) * 100)
            : 0,
      },
      intermediate: {
        total: diffStats.intermediate.total,
        correct: diffStats.intermediate.correct,
        accuracyPct:
          diffStats.intermediate.total > 0
            ? Math.round((diffStats.intermediate.correct / diffStats.intermediate.total) * 100)
            : 0,
      },
      advanced: {
        total: diffStats.advanced.total,
        correct: diffStats.advanced.correct,
        accuracyPct:
          diffStats.advanced.total > 0
            ? Math.round((diffStats.advanced.correct / diffStats.advanced.total) * 100)
            : 0,
      },
    };

    return {
      rawScore: correctCount,
      total,
      accuracyPct,
      correctCount,
      incorrectCount,
      unansweredCount,
      timeSpentSeconds: attempt.timeSpentSeconds,
      subjectBreakdown,
      topicBreakdown,
      difficultyBreakdown,
    };
  }

  /**
   * Finalizes an attempt submission safely, guarding against duplicate submits or expiry races.
   * Automatically updates Spaced Repetition & Error Notebook records.
   */
  public static async submitAttempt(
    profileId: ProfileId,
    attemptId: string,
    options?: { submittedVia?: 'manual' | 'timeout' }
  ): Promise<AttemptRecord> {
    const lockKey = `${profileId}::${attemptId}`;
    const existingLock = this.submitLocks.get(lockKey);
    if (existingLock) return existingLock;

    const task = (async () => {
      const attempt = await questionRepository.getAttemptById(profileId, attemptId);
      if (!attempt) {
        throw new Error(`Attempt ${attemptId} not found for profile ${profileId}`);
      }

      if (attempt.isCompleted) {
        return attempt; // Safe idempotent return
      }

      const score = this.calculateScore(attempt);

      attempt.isCompleted = true;
      attempt.submittedAt = new Date().toISOString();
      attempt.submittedVia = options?.submittedVia || 'manual';
      attempt.score = {
        rawScore: score.rawScore,
        total: score.total,
        accuracyPct: score.accuracyPct,
        correctCount: score.correctCount,
        incorrectCount: score.incorrectCount,
        unansweredCount: score.unansweredCount,
      };

      await questionRepository.saveAttempt(profileId, attempt);

      // Mark reserved mock set as exposed for this profile after submission
      if (attempt.isReservedMock && attempt.mockSetId) {
        const meta = await questionRepository.getProfileMeta(profileId);
        const prev = meta?.exposedMockSets || [];
        if (!prev.includes(attempt.mockSetId)) {
          await questionRepository.saveProfileMeta(profileId, {
            exposedMockSets: [...prev, attempt.mockSetId],
          });
        }
      }

      // Update Spaced Repetition & Error Notebook (best-effort; never fail submission)
      try {
        await SpacedRepetitionService.recordAttemptResults(profileId, attempt);
      } catch (err) {
        console.warn('SRS/Mistake update warning after submit:', err);
      }

      return attempt;
    })();

    this.submitLocks.set(lockKey, task);
    try {
      return await task;
    } finally {
      this.submitLocks.delete(lockKey);
    }
  }
}
