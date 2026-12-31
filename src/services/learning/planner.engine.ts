/**
 * Intelligent Daily Study Planner Engine.
 *
 * Computes realistic daily workloads accounting for:
 *  - Remaining unseen questions & weak topics
 *  - Revision buffer days, rest days, weekday/weekend/custom available hours
 *  - Average recorded answering speed + reading explanations + mistake analysis + mock exams
 *  - Honest feasibility warnings when full coverage cannot fit inside available time
 */
import { ProfileId, StudyPlanConfig, StudyPlanTask, Subject } from '@/types';
import {
  addDaysToDateKey,
  diffDaysBetweenKeys,
  getDayOfWeek,
  getTodayKey,
  isWeekendKey,
} from '@/utils/dates';
import { CCEE_SUBJECT_IDS, getSubjectShortTitle } from '@/data/subject-registry';

export const DEFAULT_STUDY_PLAN_CONFIG: StudyPlanConfig = {
  weekdayStudyMinutes: 120,
  weekendStudyMinutes: 240,
  customDailyMinutes: {},
  restDays: [],
  revisionBufferDays: 5,
  preferredDailyQuestionTarget: 30,
  preferredSessionMinutes: 30,
  subjectPriorities: {
    'security-concepts': 'high',
    ndc: 'high',
    pki: 'medium',
    'cyber-forensics': 'medium',
    'compliance-audit': 'medium',
  },
  masteryTargetPct: 85,
};

export interface SubjectPlanInput {
  subject: Subject;
  totalQuestions: number;
  unseenQuestions: number;
  dueRevisions: number;
  incorrectQuestions: number;
  masteryPct: number | null;
  weight: number; // relative exam weighting
}

export interface FeasibilitySummary {
  hasExamDate: boolean;
  daysUntilExam: number | null;
  availableStudyDays: number;
  effectiveNewContentDays: number;
  totalRemainingUnseen: number;
  dailyUniqueTarget: number;
  avgSecondsPerQuestionWithReview: number;
  estimatedTotalMinutesNeeded: number;
  totalAvailableMinutes: number;
  isRealistic: boolean;
  utilizationPct: number;
  warningMessage?: string;
}

export function getAvailableMinutesForDate(config: StudyPlanConfig, dateKey: string): number {
  const dow = getDayOfWeek(dateKey);
  if (config.restDays.includes(dow)) return 0;
  if (config.customDailyMinutes?.[dateKey] !== undefined) {
    return Math.max(0, config.customDailyMinutes[dateKey]);
  }
  const dowOverride = config.customDailyMinutes?.[String(dow)];
  if (dowOverride !== undefined) return Math.max(0, dowOverride);
  return isWeekendKey(dateKey) ? config.weekendStudyMinutes : config.weekdayStudyMinutes;
}

export function evaluatePlanFeasibility(params: {
  config: StudyPlanConfig;
  subjects: SubjectPlanInput[];
  recordedAvgSecondsPerQuestion?: number;
  plannedMockCount?: number;
  todayKey?: string;
}): FeasibilitySummary {
  const { config, subjects, plannedMockCount = 3 } = params;
  const todayKey = params.todayKey || getTodayKey();
  const totalRemainingUnseen = subjects.reduce((sum, s) => sum + s.unseenQuestions, 0);
  const totalDue = subjects.reduce((sum, s) => sum + s.dueRevisions, 0);
  const totalMistakes = subjects.reduce((sum, s) => sum + s.incorrectQuestions, 0);

  // Include explanation reading & brief reflection (~45s extra per question on average)
  const answerSecs = Math.max(30, Math.min(180, params.recordedAvgSecondsPerQuestion || 60));
  const avgSecondsPerQuestionWithReview = answerSecs + 45;

  const mockMinutes = plannedMockCount * 60; // ITISS05/06/07 ~45m + 15m review
  const reviewMinutes = Math.round(((totalDue + totalMistakes) * 75) / 60);
  const newContentMinutes = Math.round((totalRemainingUnseen * avgSecondsPerQuestionWithReview) / 60);
  const breakOverheadFactor = 1.12;
  const estimatedTotalMinutesNeeded = Math.round((newContentMinutes + reviewMinutes + mockMinutes) * breakOverheadFactor);

  if (!config.examDate) {
    const weeklyMinutes =
      Array.from({ length: 7 }, (_, i) => getAvailableMinutesForDate(config, addDaysToDateKey(todayKey, i))).reduce(
        (a, b) => a + b,
        0
      );
    const estDays = weeklyMinutes > 0 ? Math.ceil((estimatedTotalMinutesNeeded / weeklyMinutes) * 7) : 0;
    return {
      hasExamDate: false,
      daysUntilExam: null,
      availableStudyDays: estDays,
      effectiveNewContentDays: estDays,
      totalRemainingUnseen,
      dailyUniqueTarget: config.preferredDailyQuestionTarget,
      avgSecondsPerQuestionWithReview,
      estimatedTotalMinutesNeeded,
      totalAvailableMinutes: weeklyMinutes,
      isRealistic: true,
      utilizationPct: 0,
    };
  }

  const daysUntilExam = diffDaysBetweenKeys(config.examDate, todayKey);
  if (daysUntilExam <= 0) {
    return {
      hasExamDate: true,
      daysUntilExam,
      availableStudyDays: 0,
      effectiveNewContentDays: 0,
      totalRemainingUnseen,
      dailyUniqueTarget: totalRemainingUnseen,
      avgSecondsPerQuestionWithReview,
      estimatedTotalMinutesNeeded,
      totalAvailableMinutes: 0,
      isRealistic: totalRemainingUnseen === 0,
      utilizationPct: totalRemainingUnseen > 0 ? 999 : 0,
      warningMessage: 'Configured examination date is today or in the past. Prioritizing rapid revision and mock review.',
    };
  }

  let availableStudyDays = 0;
  let totalAvailableMinutes = 0;
  let effectiveNewContentDays = 0;
  const bufferStartOffset = Math.max(0, daysUntilExam - config.revisionBufferDays);

  for (let i = 0; i < daysUntilExam; i++) {
    const dk = addDaysToDateKey(todayKey, i);
    const mins = getAvailableMinutesForDate(config, dk);
    if (mins > 0) {
      availableStudyDays++;
      totalAvailableMinutes += mins;
      if (i < bufferStartOffset) {
        effectiveNewContentDays++;
      }
    }
  }

  const denomDays = Math.max(1, effectiveNewContentDays || availableStudyDays);
  const dailyUniqueTarget = Math.ceil(totalRemainingUnseen / denomDays);
  const utilizationPct = totalAvailableMinutes > 0 ? Math.round((estimatedTotalMinutesNeeded / totalAvailableMinutes) * 100) : 999;
  const isRealistic = utilizationPct <= 100;

  let warningMessage: string | undefined;
  if (!isRealistic) {
    const shortfallHours = Math.round((estimatedTotalMinutesNeeded - totalAvailableMinutes) / 60);
    warningMessage = `Full coverage needs ~${Math.round(estimatedTotalMinutesNeeded / 60)}h (incl. explanations, revision, and mocks), exceeding your ${Math.round(totalAvailableMinutes / 60)}h available by ~${shortfallHours}h. The planner prioritizes high-weight papers, weak topics, and mistakes first.`;
  }

  return {
    hasExamDate: true,
    daysUntilExam,
    availableStudyDays,
    effectiveNewContentDays,
    totalRemainingUnseen,
    dailyUniqueTarget,
    avgSecondsPerQuestionWithReview,
    estimatedTotalMinutesNeeded,
    totalAvailableMinutes,
    isRealistic,
    utilizationPct,
    warningMessage,
  };
}

/**
 * Generates a 7-day rolling schedule (preserving any existing completed tasks).
 */
export function generateWeeklySchedule(params: {
  profileId: ProfileId;
  config: StudyPlanConfig;
  subjects: SubjectPlanInput[];
  existingTasks: StudyPlanTask[];
  recordedAvgSecondsPerQuestion?: number;
  startDateKey?: string;
  days?: number;
}): StudyPlanTask[] {
  const { profileId, config, subjects, existingTasks } = params;
  const startDateKey = params.startDateKey || getTodayKey();
  const days = params.days ?? 14;
  const now = new Date().toISOString();

  // Protect completed tasks & manual tasks on dates in range
  const completedKeys = new Set<string>();
  const keptTasks: StudyPlanTask[] = [];
  for (const t of existingTasks) {
    if (t.status === 'completed' || t.isManual) {
      keptTasks.push(t);
      completedKeys.add(t.id);
    }
  }

  const feasibility = evaluatePlanFeasibility({
    config,
    subjects,
    recordedAvgSecondsPerQuestion: params.recordedAvgSecondsPerQuestion,
  });

  const priorityRank = (s: SubjectPlanInput) => {
    const p = config.subjectPriorities[s.subject] || 'medium';
    const base = p === 'high' ? 3 : p === 'medium' ? 2 : 1;
    const weaknessBoost = s.masteryPct !== null && s.masteryPct < 65 ? 1.5 : 0;
    return base * s.weight + weaknessBoost;
  };

  const orderedSubjects = [...subjects].sort((a, b) => priorityRank(b) - priorityRank(a));
  const cceeSubjects = orderedSubjects.filter((s) => CCEE_SUBJECT_IDS.includes(s.subject as any));
  const activePool = cceeSubjects.length > 0 ? cceeSubjects : orderedSubjects;
  if (activePool.length === 0) return keptTasks;

  const remainingUnseenBySubj = new Map<Subject, number>(
    activePool.map((s) => [s.subject, s.unseenQuestions])
  );
  const generated: StudyPlanTask[] = [];
  let subjCursor = 0;

  for (let dayOffset = 0; dayOffset < days; dayOffset++) {
    const dateKey = addDaysToDateKey(startDateKey, dayOffset);
    const availableMins = getAvailableMinutesForDate(config, dateKey);
    if (availableMins <= 0) continue; // Rest day

    const alreadyUsedMins = keptTasks
      .filter((t) => t.date === dateKey && t.status !== 'skipped')
      .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);

    let budgetMins = Math.max(0, availableMins - alreadyUsedMins);
    if (budgetMins < 15) continue;

    let order = keptTasks.filter((t) => t.date === dateKey).length;
    const isRevisionBufferDay =
      config.examDate &&
      diffDaysBetweenKeys(config.examDate, dateKey) <= config.revisionBufferDays &&
      diffDaysBetweenKeys(config.examDate, dateKey) >= 0;

    // 1. Overdue/due revision block (first 20-25% of budget)
    const totalDue = activePool.reduce((sum, s) => sum + s.dueRevisions, 0);
    if (dayOffset === 0 && totalDue > 0 && budgetMins >= 20) {
      const qCount = Math.min(20, Math.max(5, totalDue));
      const est = Math.min(Math.max(15, Math.round(qCount * 1.1)), Math.round(budgetMins * 0.35));
      const topDue = [...activePool].sort((a, b) => b.dueRevisions - a.dueRevisions)[0];
      generated.push({
        id: `plan_${profileId}_${dateKey}_rev`,
        profileId,
        date: dateKey,
        title: `Scheduled spaced revisions (${getSubjectShortTitle(topDue.subject)} & mixed)`,
        kind: 'revision',
        subject: topDue.subject,
        questionCount: qCount,
        estimatedMinutes: est,
        status: 'pending',
        order: order++,
        updatedAt: now,
      });
      budgetMins -= est;
    }

    // 2. Mistake analysis block (when unresolved mistakes exist)
    const worstMistakeSubj = [...activePool].sort((a, b) => b.incorrectQuestions - a.incorrectQuestions)[0];
    if (worstMistakeSubj && worstMistakeSubj.incorrectQuestions > 0 && budgetMins >= 20 && dayOffset % 2 === 0) {
      const qCount = Math.min(15, worstMistakeSubj.incorrectQuestions);
      const est = Math.min(Math.max(15, Math.round(qCount * 1.4)), Math.round(budgetMins * 0.35));
      generated.push({
        id: `plan_${profileId}_${dateKey}_mis`,
        profileId,
        date: dateKey,
        title: `Review ${getSubjectShortTitle(worstMistakeSubj.subject)} mistakes & explanations`,
        kind: 'mistakes',
        subject: worstMistakeSubj.subject,
        questionCount: qCount,
        estimatedMinutes: est,
        status: 'pending',
        order: order++,
        updatedAt: now,
      });
      budgetMins -= est;
    }

    // 3. Weekend or weekly mock examination block
    if (isWeekendKey(dateKey) && budgetMins >= 55 && (dayOffset === 0 || dayOffset % 6 === 0)) {
      const mockPapers = ['itiss05', 'itiss06', 'itiss07'];
      const paperId = mockPapers[Math.floor(dayOffset / 6) % mockPapers.length];
      const paperLabel = paperId.toUpperCase();
      generated.push({
        id: `plan_${profileId}_${dateKey}_mock_${paperId}`,
        profileId,
        date: dateKey,
        title: `Timed mock simulation — ${paperLabel}`,
        kind: 'mock_exam',
        paperId,
        questionCount: 40,
        estimatedMinutes: 50,
        status: 'pending',
        order: order++,
        updatedAt: now,
      });
      budgetMins -= 50;
    }

    // 4. New questions / weak topic drills filling remaining session budget
    while (budgetMins >= 20) {
      const targetSubj = activePool[subjCursor % activePool.length];
      subjCursor++;
      const remUnseen = remainingUnseenBySubj.get(targetSubj.subject) || 0;
      const sessionMins = Math.min(config.preferredSessionMinutes || 30, budgetMins);
      const minsPerQ = Math.max(1.2, feasibility.avgSecondsPerQuestionWithReview / 60);
      const qCount = Math.max(5, Math.min(config.preferredDailyQuestionTarget || 30, Math.floor(sessionMins / minsPerQ)));

      if (!isRevisionBufferDay && remUnseen > 0) {
        const picked = Math.min(qCount, remUnseen);
        remainingUnseenBySubj.set(targetSubj.subject, remUnseen - picked);
        generated.push({
          id: `plan_${profileId}_${dateKey}_new_${targetSubj.subject}_${order}`,
          profileId,
          date: dateKey,
          title: `${getSubjectShortTitle(targetSubj.subject)} — New unseen practice`,
          kind: 'new',
          subject: targetSubj.subject,
          questionCount: picked,
          estimatedMinutes: sessionMins,
          status: 'pending',
          order: order++,
          updatedAt: now,
        });
      } else {
        generated.push({
          id: `plan_${profileId}_${dateKey}_weak_${targetSubj.subject}_${order}`,
          profileId,
          date: dateKey,
          title: `${getSubjectShortTitle(targetSubj.subject)} — Weak-topic & retention drill`,
          kind: 'weak_topic',
          subject: targetSubj.subject,
          questionCount: qCount,
          estimatedMinutes: sessionMins,
          status: 'pending',
          order: order++,
          updatedAt: now,
        });
      }
      budgetMins -= sessionMins;
    }
  }

  return [...keptTasks, ...generated.filter((g) => !completedKeys.has(g.id))];
}

/**
 * Automatically redistributes pending past-due tasks forward starting from today.
 * Never mutates completed tasks.
 */
export function redistributeIncompleteTasks(
  tasks: StudyPlanTask[],
  config: StudyPlanConfig,
  todayKey: string = getTodayKey()
): StudyPlanTask[] {
  const overduePending = tasks.filter((t) => t.status === 'pending' && t.date < todayKey);
  if (overduePending.length === 0) return tasks;

  const updated = tasks.map((t) => ({ ...t }));
  const now = new Date().toISOString();
  let dayOffset = 0;

  for (const overdue of overduePending) {
    let targetDate = addDaysToDateKey(todayKey, dayOffset);
    let safety = 0;
    while (safety < 30) {
      const avail = getAvailableMinutesForDate(config, targetDate);
      const used = updated
        .filter((t) => t.date === targetDate && t.status !== 'skipped')
        .reduce((s, t) => s + t.estimatedMinutes, 0);
      if (avail > 0 && used + overdue.estimatedMinutes <= avail + 15) {
        break;
      }
      dayOffset++;
      safety++;
      targetDate = addDaysToDateKey(todayKey, dayOffset);
    }

    const idx = updated.findIndex((t) => t.id === overdue.id);
    if (idx >= 0) {
      updated[idx] = {
        ...updated[idx],
        date: targetDate,
        updatedAt: now,
      };
    }
  }

  return updated;
}
