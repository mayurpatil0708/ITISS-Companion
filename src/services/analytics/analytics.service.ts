import { Question, AttemptRecord, Subject, Difficulty, ExamStage, ProfileId } from '@/types';
import { questionRepository } from '../storage/indexeddb.repository';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  getQuestionStage,
  getSubjectStage,
} from '@/data/subject-registry';
import { assessMastery, MasteryAssessment } from '@/data/exam-patterns';

export interface SubjectAnalytics {
  subject: Subject;
  stage: ExamStage | null;
  totalQuestions: number;
  totalTopics: number;
  coveredTopics: number;
  topicCoveragePct: number;
  /** Unique questions attempted at least once */
  attemptedQuestions: number;
  /** Total answer events (including repeats) */
  totalAnswerEvents: number;
  correctAnswers: number;
  incorrectAnswers: number;
  remainingQuestions: number;
  accuracyPct: number;
  firstAttemptAccuracyPct: number;
  repeatAccuracyPct: number;
  recentAccuracyPct: number;
  firstAttemptSampleSize: number;
  repeatSampleSize: number;
  improvedFromIncorrectCount: number;
  coveragePct: number;
  difficultyBreakdown: Record<Difficulty, { total: number; attempted: number; uniqueAttempted: number; correct: number; accuracyPct: number }>;
  mastery: MasteryAssessment;
}

export interface TopicAnalytics {
  topicId?: string;
  topic: string;
  subject: Subject;
  stage: ExamStage | null;
  totalQuestions: number;
  uniqueAttempted: number;
  attempted: number;
  correct: number;
  accuracyPct: number;
  coveragePct: number;
  isWeakArea: boolean;
}

export interface DailyActivityPoint {
  date: string;
  attempts: number;
  answeredCount: number;
  correctCount: number;
  studyTimeSeconds: number;
}

export interface StudyMilestone {
  id: string;
  label: string;
  achieved: boolean;
  detail: string;
}

export interface OverallAnalytics {
  profileId: ProfileId;
  stageFilter: ExamStage | 'all';
  totalQuestions: number;
  distinctAttemptedQuestions: number;
  totalAnsweredEvents: number;
  totalCorrectEvents: number;
  totalIncorrectEvents: number;
  uniqueCorrectLatest: number;
  uniqueIncorrectLatest: number;
  remainingQuestions: number;
  bookmarkedCount: number;
  totalAttempts: number;
  completedAttempts: number;
  totalStudyTimeSeconds: number;
  todayAnsweredCount: number;
  todayStudyTimeSeconds: number;
  overallAccuracyPct: number;
  firstAttemptAccuracyPct: number;
  repeatAccuracyPct: number;
  recentAccuracyPct: number;
  improvedFromIncorrectCount: number;
  studyStreakDays: number;
  trendPct?: number; // positive or negative improvement if >= 6 completed attempts exist
  mastery: MasteryAssessment;
  subjectBreakdown: Record<Subject, SubjectAnalytics>;
  topicBreakdown: TopicAnalytics[];
  weakTopics: TopicAnalytics[];
  difficultyBreakdown: Record<Difficulty, { total: number; attempted: number; uniqueAttempted: number; correct: number; accuracyPct: number }>;
  timelineData: { date: string; attempts: number; scoreAvg: number; questionCount: number }[];
  dailyActivity: DailyActivityPoint[];
  studyMilestones: StudyMilestone[];
  frequentlyMissedQuestions: { question: Question; missCount: number }[];
}

export interface AnalyticsOptions {
  stage?: ExamStage | 'all';
}

function emptyDifficultyStats() {
  return {
    foundational: { total: 0, attempted: 0, uniqueAttempted: 0, correct: 0, accuracyPct: 0 },
    intermediate: { total: 0, attempted: 0, uniqueAttempted: 0, correct: 0, accuracyPct: 0 },
    advanced: { total: 0, attempted: 0, uniqueAttempted: 0, correct: 0, accuracyPct: 0 },
  };
}

export class AnalyticsService {
  /**
   * Computes user study streak in days based on attempt timestamps
   */
  public static calculateStreak(attempts: AttemptRecord[]): number {
    if (attempts.length === 0) return 0;

    const dates = new Set<string>();
    for (const a of attempts) {
      if (a.startedAt) {
        dates.add(new Date(a.startedAt).toISOString().split('T')[0]);
      }
    }

    const sortedDates = Array.from(dates).sort().reverse();
    if (sortedDates.length === 0) return 0;

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    // If candidate didn't study today or yesterday, streak is 0
    if (sortedDates[0] !== todayStr && sortedDates[0] !== yesterdayStr) {
      return 0;
    }

    let streak = 0;
    let expectedDate = new Date(sortedDates[0]);

    for (const dateStr of sortedDates) {
      const d = new Date(dateStr);
      const diffDays = Math.round((expectedDate.getTime() - d.getTime()) / (1000 * 3600 * 24));
      if (diffDays <= 1) {
        streak++;
        expectedDate = d;
      } else {
        break;
      }
    }

    return streak;
  }

  /**
   * Calculates comprehensive analytics across questions, attempts, and topics.
   * Pass `{ stage: 'ccee' }` or `{ stage: 'cmce' }` to strictly isolate analytics per stage.
   */
  public static async getAnalytics(profileId: ProfileId, options?: AnalyticsOptions): Promise<OverallAnalytics> {
    const stageFilter: ExamStage | 'all' = options?.stage || 'all';
    const [allQuestions, allAttempts, allBookmarks] = await Promise.all([
      questionRepository.getAllQuestions(),
      questionRepository.getAllAttempts(profileId),
      questionRepository.getBookmarks(profileId),
    ]);

    const questions =
      stageFilter === 'all'
        ? allQuestions
        : allQuestions.filter((q) => getQuestionStage(q) === stageFilter);

    const questionMap = new Map<string, Question>();
    for (const q of questions) {
      questionMap.set(q.question_id, q);
    }
    const allQuestionMap = new Map<string, Question>();
    for (const q of allQuestions) {
      allQuestionMap.set(q.question_id, q);
    }

    const scopedBookmarkCount =
      stageFilter === 'all'
        ? allBookmarks.length
        : allBookmarks.filter((b) => {
            const q = allQuestionMap.get(b.questionId);
            return q ? getQuestionStage(q) === stageFilter : false;
          }).length;

    // Sort attempts chronologically (oldest -> newest) for honest first-attempt vs repeat tracking
    const chronologicalAttempts = [...allAttempts].sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

    // Filter attempts relevant to stageFilter (attempts containing at least 1 question from this stage)
    const relevantAttempts: AttemptRecord[] = [];
    const attemptScopedScores: {
      startedAt: string;
      accuracyPct: number;
      questionCount: number;
      answeredCount: number;
      correctCount: number;
      studyTimeSeconds: number;
      isCompleted: boolean;
    }[] = [];

    let totalStudyTimeSeconds = 0;

    for (const att of chronologicalAttempts) {
      const relevantItems = att.items.filter((item) => {
        if (stageFilter === 'all') return true;
        const q = allQuestionMap.get(item.questionId) || item.originalQuestion;
        return getQuestionStage(q) === stageFilter;
      });
      if (stageFilter === 'all' || relevantItems.length > 0) {
        relevantAttempts.push(att);
        const answered = relevantItems.filter((i) => i.selectedOptionId);
        const correct = answered.filter((i) => {
          const q = allQuestionMap.get(i.questionId) || i.originalQuestion;
          return i.selectedOptionId === q.correct_option_id;
        }).length;
        const itemTimeSum = relevantItems.reduce((sum, i) => sum + (i.timeSpentSeconds || 0), 0);
        const isFullyInStage = stageFilter === 'all' || relevantItems.length === att.items.length;
        const scopedTime = isFullyInStage
          ? Math.max(att.timeSpentSeconds || 0, itemTimeSum)
          : itemTimeSum;
        totalStudyTimeSeconds += scopedTime;
        attemptScopedScores.push({
          startedAt: att.startedAt,
          accuracyPct: relevantItems.length > 0 ? Math.round((correct / relevantItems.length) * 100) : 0,
          questionCount: relevantItems.length,
          answeredCount: answered.length,
          correctCount: correct,
          studyTimeSeconds: scopedTime,
          isCompleted: att.isCompleted,
        });
      }
    }

    const totalQuestions = questions.length;
    const totalAttempts = relevantAttempts.length;
    const completedAttempts = relevantAttempts.filter((a) => a.isCompleted).length;

    // Accumulate question-level chronological histories (strictly scoped to stageFilter)
    const distinctAttemptedIds = new Set<string>();
    const firstResultByQ = new Map<string, boolean>();
    const latestResultByQ = new Map<string, boolean>();
    const everWrongIds = new Set<string>();
    const recentEvents: boolean[] = [];

    let totalAnsweredEvents = 0;
    let totalCorrectEvents = 0;
    let totalIncorrectEvents = 0;
    let firstAttemptCorrect = 0;
    let firstAttemptTotal = 0;
    let repeatCorrect = 0;
    let repeatTotal = 0;

    const questionMissCounts: Record<string, number> = {};
    const topicAttemptMap: Record<string, { total: number; correct: number; uniqueIds: Set<string>; subject: Subject; topicId?: string }> = {};

    const diffStats = emptyDifficultyStats();
    const diffUniqueIds: Record<Difficulty, Set<string>> = {
      foundational: new Set(),
      intermediate: new Set(),
      advanced: new Set(),
    };

    for (const q of questions) {
      if (diffStats[q.difficulty]) {
        diffStats[q.difficulty].total++;
      }
    }

    // Subject buckets
    const subjectBreakdown: Record<Subject, SubjectAnalytics> = {};
    const topicsBySubject: Record<Subject, Set<string>> = {};
    const coveredTopicsBySubject: Record<Subject, Set<string>> = {};
    const attemptedBySubject: Record<Subject, Set<string>> = {};
    const subjEvents: Record<Subject, { total: number; correct: number; incorrect: number; firstTotal: number; firstCorrect: number; repeatTotal: number; repeatCorrect: number; recent: boolean[]; diff: ReturnType<typeof emptyDifficultyStats>; diffUnique: Record<Difficulty, Set<string>> }> = {};

    const ensureSubject = (s: Subject) => {
      if (!subjectBreakdown[s]) {
        subjectBreakdown[s] = {
          subject: s,
          stage: getSubjectStage(s),
          totalQuestions: 0,
          totalTopics: 0,
          coveredTopics: 0,
          topicCoveragePct: 0,
          attemptedQuestions: 0,
          totalAnswerEvents: 0,
          correctAnswers: 0,
          incorrectAnswers: 0,
          remainingQuestions: 0,
          accuracyPct: 0,
          firstAttemptAccuracyPct: 0,
          repeatAccuracyPct: 0,
          recentAccuracyPct: 0,
          firstAttemptSampleSize: 0,
          repeatSampleSize: 0,
          improvedFromIncorrectCount: 0,
          coveragePct: 0,
          difficultyBreakdown: emptyDifficultyStats(),
          mastery: assessMastery({ accuracyPct: 0, uniqueAttempted: 0, totalQuestions: 0 }),
        };
        topicsBySubject[s] = new Set();
        coveredTopicsBySubject[s] = new Set();
        attemptedBySubject[s] = new Set();
        subjEvents[s] = {
          total: 0,
          correct: 0,
          incorrect: 0,
          firstTotal: 0,
          firstCorrect: 0,
          repeatTotal: 0,
          repeatCorrect: 0,
          recent: [],
          diff: emptyDifficultyStats(),
          diffUnique: {
            foundational: new Set(),
            intermediate: new Set(),
            advanced: new Set(),
          },
        };
      }
    };

    const defaultSubjects: Subject[] =
      stageFilter === 'ccee'
        ? [...CCEE_SUBJECT_IDS]
        : stageFilter === 'cmce'
        ? [...CMCE_PRIMARY_SUBJECT_IDS, 'linux', 'windows', 'cross_platform']
        : [...CMCE_PRIMARY_SUBJECT_IDS, 'linux', 'windows', 'cross_platform', ...CCEE_SUBJECT_IDS];

    for (const s of defaultSubjects) {
      ensureSubject(s);
    }

    for (const q of questions) {
      const s = q.subject || 'cosa';
      ensureSubject(s);
      subjectBreakdown[s].totalQuestions++;
      topicsBySubject[s].add(q.topic);
      if (subjEvents[s].diff[q.difficulty]) {
        subjEvents[s].diff[q.difficulty].total++;
      }
    }

    // Track per-question subject mapping for improvement count
    const qSubjectMap = new Map<string, Subject>();

    for (const att of chronologicalAttempts) {
      for (const item of att.items) {
        if (!item.selectedOptionId) continue;

        const originalQ = allQuestionMap.get(item.questionId) || item.originalQuestion;
        if (stageFilter !== 'all' && getQuestionStage(originalQ) !== stageFilter) continue;

        const isCorrect = item.selectedOptionId === originalQ.correct_option_id;
        const s = originalQ.subject || 'cosa';
        ensureSubject(s);
        qSubjectMap.set(item.questionId, s);

        totalAnsweredEvents++;
        recentEvents.push(isCorrect);
        subjEvents[s].total++;
        subjEvents[s].recent.push(isCorrect);

        if (isCorrect) {
          totalCorrectEvents++;
          subjEvents[s].correct++;
        } else {
          totalIncorrectEvents++;
          subjEvents[s].incorrect++;
          everWrongIds.add(item.questionId);
          questionMissCounts[item.questionId] = (questionMissCounts[item.questionId] || 0) + 1;
        }

        if (!firstResultByQ.has(item.questionId)) {
          firstResultByQ.set(item.questionId, isCorrect);
          firstAttemptTotal++;
          subjEvents[s].firstTotal++;
          if (isCorrect) {
            firstAttemptCorrect++;
            subjEvents[s].firstCorrect++;
          }
        } else {
          repeatTotal++;
          subjEvents[s].repeatTotal++;
          if (isCorrect) {
            repeatCorrect++;
            subjEvents[s].repeatCorrect++;
          }
        }

        latestResultByQ.set(item.questionId, isCorrect);
        distinctAttemptedIds.add(item.questionId);
        attemptedBySubject[s].add(item.questionId);
        coveredTopicsBySubject[s].add(originalQ.topic);

        // Topic stats
        const top = originalQ.topic;
        if (!topicAttemptMap[top]) {
          topicAttemptMap[top] = {
            total: 0,
            correct: 0,
            uniqueIds: new Set(),
            subject: s,
            topicId: originalQ.topic_id,
          };
        }
        topicAttemptMap[top].total++;
        topicAttemptMap[top].uniqueIds.add(item.questionId);
        if (isCorrect) topicAttemptMap[top].correct++;

        // Difficulty stats (overall + per subject)
        if (diffStats[originalQ.difficulty]) {
          diffStats[originalQ.difficulty].attempted++;
          diffUniqueIds[originalQ.difficulty].add(item.questionId);
          if (isCorrect) diffStats[originalQ.difficulty].correct++;
        }
        if (subjEvents[s].diff[originalQ.difficulty]) {
          subjEvents[s].diff[originalQ.difficulty].attempted++;
          subjEvents[s].diffUnique[originalQ.difficulty].add(item.questionId);
          if (isCorrect) subjEvents[s].diff[originalQ.difficulty].correct++;
        }
      }
    }

    // Unique latest correct/incorrect & improvement count
    let uniqueCorrectLatest = 0;
    let uniqueIncorrectLatest = 0;
    let improvedFromIncorrectCount = 0;
    const improvedBySubject: Record<string, number> = {};

    for (const [qId, latestOk] of latestResultByQ.entries()) {
      if (latestOk) {
        uniqueCorrectLatest++;
        if (everWrongIds.has(qId)) {
          improvedFromIncorrectCount++;
          const subj = qSubjectMap.get(qId);
          if (subj) improvedBySubject[subj] = (improvedBySubject[subj] || 0) + 1;
        }
      } else {
        uniqueIncorrectLatest++;
      }
    }

    const overallAccuracyPct =
      totalAnsweredEvents > 0 ? Math.round((totalCorrectEvents / totalAnsweredEvents) * 100) : 0;
    const firstAttemptAccuracyPct =
      firstAttemptTotal > 0 ? Math.round((firstAttemptCorrect / firstAttemptTotal) * 100) : 0;
    const repeatAccuracyPct =
      repeatTotal > 0 ? Math.round((repeatCorrect / repeatTotal) * 100) : 0;
    const recentSlice = recentEvents.slice(-50);
    const recentAccuracyPct =
      recentSlice.length > 0
        ? Math.round((recentSlice.filter(Boolean).length / recentSlice.length) * 100)
        : 0;

    const studyStreakDays = this.calculateStreak(relevantAttempts);

    // Trend calculation if at least 6 completed attempts exist (newest first)
    let trendPct: number | undefined;
    const completedDesc = [...attemptScopedScores]
      .filter((a) => a.isCompleted)
      .reverse();
    if (completedDesc.length >= 6) {
      const recent3 = completedDesc.slice(0, 3);
      const prior3 = completedDesc.slice(3, 6);
      const recentAvg = recent3.reduce((acc, c) => acc + c.accuracyPct, 0) / recent3.length;
      const priorAvg = prior3.reduce((acc, c) => acc + c.accuracyPct, 0) / prior3.length;
      trendPct = Math.round(recentAvg - priorAvg);
    }

    // Finalize per-subject analytics
    for (const [subKey, stats] of Object.entries(subjectBreakdown)) {
      const s = subKey as Subject;
      const ev = subjEvents[s];
      stats.totalTopics = topicsBySubject[s].size;
      stats.coveredTopics = coveredTopicsBySubject[s].size;
      stats.topicCoveragePct =
        stats.totalTopics > 0 ? Math.round((stats.coveredTopics / stats.totalTopics) * 100) : 0;
      stats.attemptedQuestions = attemptedBySubject[s].size;
      stats.totalAnswerEvents = ev.total;
      stats.correctAnswers = ev.correct;
      stats.incorrectAnswers = ev.incorrect;
      stats.remainingQuestions = Math.max(0, stats.totalQuestions - stats.attemptedQuestions);
      stats.coveragePct =
        stats.totalQuestions > 0 ? Math.round((stats.attemptedQuestions / stats.totalQuestions) * 100) : 0;
      stats.accuracyPct = ev.total > 0 ? Math.round((ev.correct / ev.total) * 100) : 0;
      stats.firstAttemptSampleSize = ev.firstTotal;
      stats.repeatSampleSize = ev.repeatTotal;
      stats.firstAttemptAccuracyPct =
        ev.firstTotal > 0 ? Math.round((ev.firstCorrect / ev.firstTotal) * 100) : 0;
      stats.repeatAccuracyPct =
        ev.repeatTotal > 0 ? Math.round((ev.repeatCorrect / ev.repeatTotal) * 100) : 0;
      const subjRecent = ev.recent.slice(-30);
      stats.recentAccuracyPct =
        subjRecent.length > 0
          ? Math.round((subjRecent.filter(Boolean).length / subjRecent.length) * 100)
          : 0;
      stats.improvedFromIncorrectCount = improvedBySubject[s] || 0;

      let diffTiersAttempted = 0;
      for (const d of ['foundational', 'intermediate', 'advanced'] as Difficulty[]) {
        ev.diff[d].uniqueAttempted = ev.diffUnique[d].size;
        ev.diff[d].accuracyPct =
          ev.diff[d].attempted > 0
            ? Math.round((ev.diff[d].correct / ev.diff[d].attempted) * 100)
            : 0;
        if (ev.diff[d].uniqueAttempted > 0) diffTiersAttempted++;
      }
      stats.difficultyBreakdown = ev.diff;
      stats.mastery = assessMastery({
        accuracyPct: stats.accuracyPct,
        uniqueAttempted: stats.attemptedQuestions,
        totalQuestions: stats.totalQuestions,
        topicCoveragePct: stats.topicCoveragePct,
        firstAttemptAccuracyPct: stats.firstAttemptAccuracyPct,
        difficultyAttemptedCount: diffTiersAttempted,
      });
    }

    // Topic breakdown and meaningful weak topics
    const topicBreakdown: TopicAnalytics[] = [];
    const topicQuestionCounts: Record<string, { total: number; subject: Subject; topicId?: string }> = {};

    for (const q of questions) {
      if (!topicQuestionCounts[q.topic]) {
        topicQuestionCounts[q.topic] = { total: 0, subject: q.subject, topicId: q.topic_id };
      }
      topicQuestionCounts[q.topic].total++;
    }

    let coveredOverallTopics = 0;
    for (const [topicName, info] of Object.entries(topicQuestionCounts)) {
      const attStats = topicAttemptMap[topicName] || {
        total: 0,
        correct: 0,
        uniqueIds: new Set<string>(),
        subject: info.subject,
        topicId: info.topicId,
      };
      if (attStats.uniqueIds.size > 0) coveredOverallTopics++;
      const accuracy = attStats.total > 0 ? Math.round((attStats.correct / attStats.total) * 100) : 0;
      const isWeak = attStats.total >= 3 && accuracy < 65;

      topicBreakdown.push({
        topicId: info.topicId,
        topic: topicName,
        subject: info.subject,
        stage: getSubjectStage(info.subject),
        totalQuestions: info.total,
        uniqueAttempted: attStats.uniqueIds.size,
        attempted: attStats.total,
        correct: attStats.correct,
        accuracyPct: accuracy,
        coveragePct: info.total > 0 ? Math.round((attStats.uniqueIds.size / info.total) * 100) : 0,
        isWeakArea: isWeak,
      });
    }

    const weakTopics = topicBreakdown
      .filter((t) => t.isWeakArea)
      .sort((a, b) => a.accuracyPct - b.accuracyPct || b.attempted - a.attempted);

    const frequentlyMissedQuestions = Object.entries(questionMissCounts)
      .map(([qId, count]) => ({
        question: questionMap.get(qId)!,
        missCount: count,
      }))
      .filter((item) => item.question)
      .sort((a, b) => b.missCount - a.missCount)
      .slice(0, 10);

    // Timeline & daily activity data (aggregated by date, real recorded attempts only)
    const dateMap: Record<
      string,
      {
        count: number;
        totalScore: number;
        completedCount: number;
        questionCount: number;
        answeredCount: number;
        correctCount: number;
        studyTimeSeconds: number;
      }
    > = {};
    for (const a of attemptScopedScores) {
      const date = a.startedAt.split('T')[0];
      if (!dateMap[date]) {
        dateMap[date] = {
          count: 0,
          totalScore: 0,
          completedCount: 0,
          questionCount: 0,
          answeredCount: 0,
          correctCount: 0,
          studyTimeSeconds: 0,
        };
      }
      dateMap[date].count++;
      dateMap[date].questionCount += a.questionCount;
      dateMap[date].answeredCount += a.answeredCount;
      dateMap[date].correctCount += a.correctCount;
      dateMap[date].studyTimeSeconds += a.studyTimeSeconds;
      if (a.isCompleted) {
        dateMap[date].totalScore += a.accuracyPct;
        dateMap[date].completedCount++;
      }
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const todayStats = dateMap[todayStr];
    const todayAnsweredCount = todayStats?.answeredCount ?? 0;
    const todayStudyTimeSeconds = todayStats?.studyTimeSeconds ?? 0;

    const sortedDateEntries = Object.entries(dateMap).sort(([a], [b]) => a.localeCompare(b)).slice(-14);

    const timelineData = sortedDateEntries.map(([date, d]) => ({
      date,
      attempts: d.count,
      scoreAvg: d.completedCount > 0 ? Math.round(d.totalScore / d.completedCount) : 0,
      questionCount: d.questionCount,
    }));

    const dailyActivity: DailyActivityPoint[] = sortedDateEntries.map(([date, d]) => ({
      date,
      attempts: d.count,
      answeredCount: d.answeredCount,
      correctCount: d.correctCount,
      studyTimeSeconds: d.studyTimeSeconds,
    }));

    const completedMocks = relevantAttempts.filter((a) => a.isCompleted && a.mode === 'exam').length;
    const studyMilestones: StudyMilestone[] = [
      {
        id: 'first-answer',
        label: 'First Step',
        achieved: distinctAttemptedIds.size >= 1,
        detail: distinctAttemptedIds.size >= 1 ? `${distinctAttemptedIds.size} unique answered` : 'Answer your first question',
      },
      {
        id: 'unique-100',
        label: '100 Unique Questions',
        achieved: distinctAttemptedIds.size >= 100,
        detail: `${Math.min(distinctAttemptedIds.size, 100)} / 100 unique`,
      },
      {
        id: 'first-mock',
        label: 'Mock Completed',
        achieved: completedMocks >= 1,
        detail: completedMocks >= 1 ? `${completedMocks} mock exam(s) completed` : 'Finish 1 timed mock exam',
      },
      {
        id: 'streak-7',
        label: '7-Day Streak',
        achieved: studyStreakDays >= 7,
        detail: `${Math.min(studyStreakDays, 7)} / 7 consecutive days`,
      },
      {
        id: 'accuracy-80',
        label: '80% Accuracy (50+ Qs)',
        achieved: totalAnsweredEvents >= 50 && overallAccuracyPct >= 80,
        detail:
          totalAnsweredEvents >= 50
            ? `${overallAccuracyPct}% across ${totalAnsweredEvents} answers`
            : `${totalAnsweredEvents} / 50 answers logged`,
      },
    ];

    // Overall difficulty breakdown
    let overallDiffTiersAttempted = 0;
    for (const d of ['foundational', 'intermediate', 'advanced'] as Difficulty[]) {
      diffStats[d].uniqueAttempted = diffUniqueIds[d].size;
      diffStats[d].accuracyPct =
        diffStats[d].attempted > 0
          ? Math.round((diffStats[d].correct / diffStats[d].attempted) * 100)
          : 0;
      if (diffStats[d].uniqueAttempted > 0) overallDiffTiersAttempted++;
    }

    const overallTopicCoveragePct =
      topicBreakdown.length > 0
        ? Math.round((coveredOverallTopics / topicBreakdown.length) * 100)
        : 0;

    const mastery = assessMastery({
      accuracyPct: overallAccuracyPct,
      uniqueAttempted: distinctAttemptedIds.size,
      totalQuestions,
      topicCoveragePct: overallTopicCoveragePct,
      firstAttemptAccuracyPct,
      difficultyAttemptedCount: overallDiffTiersAttempted,
    });

    return {
      profileId,
      stageFilter,
      totalQuestions,
      distinctAttemptedQuestions: distinctAttemptedIds.size,
      totalAnsweredEvents,
      totalCorrectEvents,
      totalIncorrectEvents,
      uniqueCorrectLatest,
      uniqueIncorrectLatest,
      remainingQuestions: Math.max(0, totalQuestions - distinctAttemptedIds.size),
      bookmarkedCount: scopedBookmarkCount,
      totalAttempts,
      completedAttempts,
      totalStudyTimeSeconds,
      todayAnsweredCount,
      todayStudyTimeSeconds,
      overallAccuracyPct,
      firstAttemptAccuracyPct,
      repeatAccuracyPct,
      recentAccuracyPct,
      improvedFromIncorrectCount,
      studyStreakDays,
      trendPct,
      mastery,
      subjectBreakdown,
      topicBreakdown,
      weakTopics,
      difficultyBreakdown: diffStats,
      timelineData,
      dailyActivity,
      studyMilestones,
      frequentlyMissedQuestions,
    };
  }
}
