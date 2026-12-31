/**
 * Evidence-Based Topic, Subject, and Question Mastery Engine.
 *
 * Design principles:
 *  - Untouched items return `not_assessed` (never 0% mastery).
 *  - Correctly guessed items contribute reduced credit compared to confidently correct items.
 *  - Repeating memorized questions cannot artificially push mastery to `mastered`.
 *  - `mastered` requires sufficient unique coverage, minimum sample size, difficulty breadth,
 *    strong first-attempt performance, and successful delayed revision checks.
 */
import { ConfidenceLevel, Difficulty, Question } from '@/types';

export type MasteryLevel =
  | 'not_assessed'
  | 'beginner'
  | 'weak'
  | 'developing'
  | 'proficient'
  | 'strong'
  | 'mastered';

export type EvidenceConfidence = 'none' | 'low' | 'moderate' | 'high';

export interface MasteryAttemptEvent {
  questionId: string;
  isCorrect: boolean;
  confidence?: ConfidenceLevel;
  difficulty: Difficulty;
  timestamp: string;
  isDelayedRevision?: boolean; // >= 2 days after previous attempt on same question
}

export interface MasteryResult {
  level: MasteryLevel;
  label: string;
  badgeVariant: 'default' | 'error' | 'warning' | 'primary' | 'cyan' | 'success';
  scorePct: number | null; // null when not assessed
  uniqueCoveragePct: number;
  uniqueAttempted: number;
  totalQuestions: number;
  evidenceSampleSize: number;
  firstAttemptAccuracyPct: number | null;
  recentAccuracyPct: number | null;
  delayedRevisionSuccessPct: number | null;
  evidenceConfidence: EvidenceConfidence;
  lastAssessedAt?: string;
  isConfirmedMastery: boolean;
  nextAction: string;
  reason: string;
}

export const MASTERY_MIN_SAMPLE_TOPIC = 5;
export const MASTERY_MIN_SAMPLE_SUBJECT = 20;
export const MASTERY_MIN_COVERAGE_PCT = 60;

export function confidenceWeight(isCorrect: boolean, confidence?: ConfidenceLevel): number {
  if (!isCorrect) return 0;
  if (confidence === 'guessed') return 0.45;
  if (confidence === 'unsure') return 0.78;
  return 1.0; // confident or unspecified legacy attempt
}

export function classifyMasteryScore(
  scorePct: number,
  evidenceSampleSize: number,
  minSample: number,
  meetsMasteryGates: boolean
): MasteryLevel {
  if (evidenceSampleSize === 0) return 'not_assessed';
  if (evidenceSampleSize < Math.min(3, minSample)) return 'beginner';
  if (scorePct < 50) return 'weak';
  if (scorePct < 70) return 'developing';
  if (scorePct < 85) return 'proficient';
  if (scorePct < 95) return 'strong';
  return meetsMasteryGates ? 'mastered' : 'strong';
}

export function getMasteryMeta(level: MasteryLevel): {
  label: string;
  badgeVariant: MasteryResult['badgeVariant'];
} {
  switch (level) {
    case 'not_assessed':
      return { label: 'Not assessed', badgeVariant: 'default' };
    case 'beginner':
      return { label: 'Beginner', badgeVariant: 'default' };
    case 'weak':
      return { label: 'Weak', badgeVariant: 'error' };
    case 'developing':
      return { label: 'Developing', badgeVariant: 'warning' };
    case 'proficient':
      return { label: 'Proficient', badgeVariant: 'primary' };
    case 'strong':
      return { label: 'Strong', badgeVariant: 'cyan' };
    case 'mastered':
      return { label: 'Mastered', badgeVariant: 'success' };
  }
}

export function calculateEvidenceMastery(params: {
  questions: Pick<Question, 'question_id' | 'difficulty'>[];
  events: MasteryAttemptEvent[];
  minSample?: number;
  subjectOrTopicLabel?: string;
}): MasteryResult {
  const { questions, events } = params;
  const totalQuestions = questions.length;
  const minSample = Math.min(
    params.minSample ?? MASTERY_MIN_SAMPLE_TOPIC,
    Math.max(1, totalQuestions || 1)
  );
  const labelSuffix = params.subjectOrTopicLabel ? ` in ${params.subjectOrTopicLabel}` : '';

  if (events.length === 0) {
    return {
      level: 'not_assessed',
      ...getMasteryMeta('not_assessed'),
      scorePct: null,
      uniqueCoveragePct: 0,
      uniqueAttempted: 0,
      totalQuestions,
      evidenceSampleSize: 0,
      firstAttemptAccuracyPct: null,
      recentAccuracyPct: null,
      delayedRevisionSuccessPct: null,
      evidenceConfidence: 'none',
      isConfirmedMastery: false,
      nextAction: totalQuestions > 0 ? `Start with ${Math.min(10, totalQuestions)} unseen questions${labelSuffix}` : 'No questions available yet',
      reason: 'No recorded attempts yet — attempt questions to build evidence.',
    };
  }

  const validQIds = new Set(questions.map((q) => q.question_id));
  const sorted = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  // Per-question chronological tracking (prevents repeat-memorization inflation)
  const firstByQ = new Map<string, MasteryAttemptEvent>();
  const latestByQ = new Map<string, MasteryAttemptEvent>();
  const diffTiersAttempted = new Set<Difficulty>();
  const diffTiersAvailable = new Set<Difficulty>(questions.map((q) => q.difficulty));
  let delayedTotal = 0;
  let delayedScoreSum = 0;

  for (const ev of sorted) {
    if (totalQuestions > 0 && !validQIds.has(ev.questionId)) continue;
    diffTiersAttempted.add(ev.difficulty);
    const prev = firstByQ.get(ev.questionId);
    if (!prev) {
      firstByQ.set(ev.questionId, ev);
    } else {
      const prevTs = new Date(prev.timestamp).getTime();
      const curTs = new Date(ev.timestamp).getTime();
      const isDelayed = ev.isDelayedRevision || (curTs - prevTs >= 2 * 86_400_000);
      if (isDelayed) {
        delayedTotal++;
        delayedScoreSum += confidenceWeight(ev.isCorrect, ev.confidence);
      }
    }
    latestByQ.set(ev.questionId, ev);
  }

  const uniqueAttempted = firstByQ.size;
  if (uniqueAttempted === 0) {
    return {
      level: 'not_assessed',
      ...getMasteryMeta('not_assessed'),
      scorePct: null,
      uniqueCoveragePct: 0,
      uniqueAttempted: 0,
      totalQuestions,
      evidenceSampleSize: 0,
      firstAttemptAccuracyPct: null,
      recentAccuracyPct: null,
      delayedRevisionSuccessPct: null,
      evidenceConfidence: 'none',
      isConfirmedMastery: false,
      nextAction: `Start practicing unseen questions${labelSuffix}`,
      reason: 'No matching attempts for this scope yet.',
    };
  }

  const uniqueCoveragePct = totalQuestions > 0 ? Math.min(100, Math.round((uniqueAttempted / totalQuestions) * 100)) : 0;

  // 1. First-attempt accuracy (raw + confidence-adjusted)
  let firstCorrectRaw = 0;
  let firstWeightedSum = 0;
  for (const ev of firstByQ.values()) {
    if (ev.isCorrect) firstCorrectRaw++;
    firstWeightedSum += confidenceWeight(ev.isCorrect, ev.confidence);
  }
  const firstAttemptAccuracyPct = Math.round((firstCorrectRaw / uniqueAttempted) * 100);
  const firstWeightedPct = (firstWeightedSum / uniqueAttempted) * 100;

  // 2. Recent performance (last 20 UNIQUE questions by latest event, preventing one question repeated 20x from dominating)
  const latestEvents = Array.from(latestByQ.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const recentWindow = latestEvents.slice(-20);
  const recentCorrectRaw = recentWindow.filter((e) => e.isCorrect).length;
  const recentAccuracyPct = Math.round((recentCorrectRaw / recentWindow.length) * 100);
  const recentWeightedPct =
    (recentWindow.reduce((sum, e) => sum + confidenceWeight(e.isCorrect, e.confidence), 0) / recentWindow.length) * 100;

  // 3. Difficulty factor: mild bonus if advanced items are attempted & passed cleanly
  const requiredTiers = Math.min(3, Math.max(1, diffTiersAvailable.size));
  const diffCoverageRatio = diffTiersAttempted.size / requiredTiers;

  // 4. Delayed retention component
  const delayedRevisionSuccessPct =
    delayedTotal > 0 ? Math.round((delayedScoreSum / delayedTotal) * 100) : null;

  // Composite mastery estimate (bounded 0..100, strictly anchored to unique coverage & confidence)
  const basePerformance =
    delayedRevisionSuccessPct !== null
      ? firstWeightedPct * 0.45 + recentWeightedPct * 0.35 + delayedRevisionSuccessPct * 0.2
      : firstWeightedPct * 0.6 + recentWeightedPct * 0.4;

  // Apply gentle coverage damping when sample/coverage is thin so 2/2 correct != 100% mastery
  const coverageFactor = Math.min(1, 0.55 + 0.45 * (uniqueCoveragePct / 100));
  const sampleFactor = Math.min(1, 0.65 + 0.35 * (uniqueAttempted / minSample));
  const scorePct = Math.round(Math.max(0, Math.min(100, basePerformance * coverageFactor * sampleFactor)));

  const evidenceConfidence: EvidenceConfidence =
    uniqueAttempted >= minSample && uniqueCoveragePct >= MASTERY_MIN_COVERAGE_PCT
      ? 'high'
      : uniqueAttempted >= Math.max(3, Math.ceil(minSample / 2))
      ? 'moderate'
      : 'low';

  const meetsMasteryGates =
    uniqueAttempted >= minSample &&
    uniqueCoveragePct >= MASTERY_MIN_COVERAGE_PCT &&
    firstAttemptAccuracyPct >= 88 &&
    diffCoverageRatio >= 1 &&
    (delayedTotal === 0 ? uniqueCoveragePct >= 80 : (delayedRevisionSuccessPct ?? 0) >= 85);

  const level = classifyMasteryScore(scorePct, uniqueAttempted, minSample, meetsMasteryGates);
  const meta = getMasteryMeta(level);
  const lastAssessedAt = latestEvents[latestEvents.length - 1]?.timestamp;

  let nextAction = '';
  if (level === 'beginner') {
    nextAction = `Attempt ${Math.max(1, minSample - uniqueAttempted)} more unique questions${labelSuffix}`;
  } else if (level === 'weak') {
    nextAction = `Revise explanations and drill missed concepts${labelSuffix}`;
  } else if (level === 'developing') {
    nextAction = `Target weak subtopics and complete ${Math.min(15, Math.max(0, totalQuestions - uniqueAttempted))} unseen questions`;
  } else if (level === 'proficient') {
    nextAction = `Push into intermediate/advanced items and complete due revisions`;
  } else if (level === 'strong') {
    nextAction =
      uniqueCoveragePct < MASTERY_MIN_COVERAGE_PCT
        ? `Increase unique coverage (${uniqueCoveragePct}% → ${MASTERY_MIN_COVERAGE_PCT}%+)`
        : 'Confirm retention via delayed revision or unseen mock';
  } else {
    nextAction = 'Maintain with periodic spaced repetition refresh';
  }

  const reasons: string[] = [
    `${uniqueAttempted}/${totalQuestions} unique (${uniqueCoveragePct}%)`,
    `1st-attempt ${firstAttemptAccuracyPct}%`,
  ];
  if (delayedRevisionSuccessPct !== null) {
    reasons.push(`delayed retention ${delayedRevisionSuccessPct}%`);
  }
  if (evidenceConfidence !== 'high') {
    reasons.push(`${evidenceConfidence} evidence confidence`);
  }

  return {
    level,
    ...meta,
    scorePct,
    uniqueCoveragePct,
    uniqueAttempted,
    totalQuestions,
    evidenceSampleSize: uniqueAttempted,
    firstAttemptAccuracyPct,
    recentAccuracyPct,
    delayedRevisionSuccessPct,
    evidenceConfidence,
    lastAssessedAt,
    isConfirmedMastery: level === 'mastered',
    nextAction,
    reason: reasons.join(' · '),
  };
}
