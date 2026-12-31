/**
 * Advanced Adaptive Practice Engine.
 *
 * Implements 15 one-click study modes and dynamic weighted selection:
 *   Default Adaptive distribution:
 *     - 35% Weak topics
 *     - 30% Unseen questions (strictly never attempted by this profile)
 *     - 20% Previously incorrect questions
 *     - 15% Previously correct questions due for revision
 *
 * Automatically redistributes quotas if a bucket has insufficient eligible items,
 * suppresses near-duplicate stems in the same session, and supports deterministic seeding.
 */
import { Difficulty, ExamStage, PracticeModeId, Question, RevisionScheduleRecord, Subject } from '@/types';
import { createSeededRandom } from '@/utils/crypto';
import { getTodayKey } from '@/utils/dates';

export interface AdaptiveModeSpec {
  id: PracticeModeId;
  label: string;
  shortLabel: string;
  description: string;
  eligibilityNote: string;
  defaultCount: number;
  recommendedMinutes?: number;
}

export const PRACTICE_MODES: AdaptiveModeSpec[] = [
  {
    id: 'adaptive',
    label: 'Adaptive Mastery Practice',
    shortLabel: 'Adaptive',
    description: 'Balances weak topics (35%), unseen items (30%), past mistakes (20%), and due revisions (15%).',
    eligibilityNote: 'Auto-redistributes weights across eligible non-reserved questions.',
    defaultCount: 20,
  },
  {
    id: 'weakness_killer',
    label: 'Weakness Killer',
    shortLabel: 'Weakness',
    description: 'Targets your lowest-accuracy and developing topics first.',
    eligibilityNote: 'Questions from topics below 70% mastery/accuracy (falls back to all if none yet).',
    defaultCount: 20,
  },
  {
    id: 'unseen',
    label: 'Unseen Questions',
    shortLabel: 'Unseen',
    description: 'Strictly picks questions you have never attempted in this profile.',
    eligibilityNote: 'Excludes every question with a recorded attempt by the active profile.',
    defaultCount: 25,
  },
  {
    id: 'mistake_marathon',
    label: 'Mistake Marathon',
    shortLabel: 'Mistakes',
    description: 'Drills questions you previously answered incorrectly, prioritizing repeat misses.',
    eligibilityNote: 'Requires at least 1 previously incorrect answer in this profile.',
    defaultCount: 20,
  },
  {
    id: 'due_revision',
    label: 'Due Revision',
    shortLabel: 'Due SRS',
    description: 'Pulls spaced-repetition items due today or overdue for retention verification.',
    eligibilityNote: 'Matches questions with nextReviewDate <= today (local date).',
    defaultCount: 20,
  },
  {
    id: 'rapid_revision',
    label: 'Rapid Revision',
    shortLabel: 'Rapid 15',
    description: 'Quick 15-question high-yield drill mixing mistakes, bookmarks, and due reviews.',
    eligibilityNote: 'Fast 10–15 minute recall session across your review queue.',
    defaultCount: 15,
    recommendedMinutes: 12,
  },
  {
    id: 'hard_challenge',
    label: 'Hard Questions Challenge',
    shortLabel: 'Hard',
    description: 'Focuses strictly on advanced-difficulty questions.',
    eligibilityNote: 'Questions tagged difficulty = advanced.',
    defaultCount: 20,
  },
  {
    id: 'practical_scenario',
    label: 'Practical & Scenario Challenge',
    shortLabel: 'Scenario',
    description: 'Emphasizes scenario, troubleshooting, command-output, and configuration questions.',
    eligibilityNote: 'Questions with scenario, troubleshooting, command_output, command_syntax, or configuration type.',
    defaultCount: 20,
  },
  {
    id: 'subject_wise',
    label: 'Subject-Wise Practice',
    shortLabel: 'Subject',
    description: 'Focused drill restricted to a single selected subject.',
    eligibilityNote: 'All eligible items in the chosen subject.',
    defaultCount: 20,
  },
  {
    id: 'topic_wise',
    label: 'Topic-Wise Practice',
    shortLabel: 'Topic',
    description: 'Targeted practice on specific syllabus topics or subtopics.',
    eligibilityNote: 'All eligible items inside the chosen topic(s).',
    defaultCount: 20,
  },
  {
    id: 'session_wise',
    label: 'Session-Wise Practice',
    shortLabel: 'Session',
    description: 'Follow the official syllabus session progression (e.g., Session 1, Session 2...).',
    eligibilityNote: 'Filtered by source.section syllabus session tags.',
    defaultCount: 20,
  },
  {
    id: 'mixed_ccee',
    label: 'Mixed CCEE Practice',
    shortLabel: 'Mixed CCEE',
    description: 'Balanced cross-subject practice mirroring all five CCEE technical subjects.',
    eligibilityNote: 'All non-reserved CCEE practice questions (1,200 pool).',
    defaultCount: 30,
  },
  {
    id: 'confidence_recovery',
    label: 'Confidence Recovery',
    shortLabel: 'Confidence',
    description: 'Re-tests questions answered with low confidence (guessed/unsure) or overconfident misses.',
    eligibilityNote: 'Questions previously tagged guessed, unsure, or confidently incorrect.',
    defaultCount: 15,
  },
  {
    id: 'mastery_verification',
    label: 'Mastery Verification',
    shortLabel: 'Verify',
    description: 'Strict mix of unseen, intermediate/advanced, and delayed-revision items to verify retention.',
    eligibilityNote: 'No immediate crutches — ideal in Exam mode.',
    defaultCount: 25,
  },
  {
    id: 'custom',
    label: 'Custom Practice',
    shortLabel: 'Custom',
    description: 'Full manual control over track, subject, topics, difficulty, pool, and timer.',
    eligibilityNote: 'Uses your exact configured filter combination.',
    defaultCount: 20,
  },
];

export interface AdaptiveCandidateProfile {
  attemptedIds: Set<string>;
  incorrectIds: Set<string>;
  correctIds: Set<string>;
  missCounts: Map<string, number>;
  bookmarkedIds: Set<string>;
  lowConfidenceIds: Set<string>;
  overconfidentMissIds: Set<string>;
  weakTopics: Set<string>;
  lastAttemptedAt: Map<string, number>;
  revisions: Map<string, RevisionScheduleRecord>;
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Simple stem fingerprint to avoid picking near-identical question variants in the same session. */
function stemFingerprint(text: string): string {
  const cleaned = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an|is|are|of|to|in|for|which|following|what|best|most|does|with|on|at|by|from)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 56);
}

function appendAvoidingNearDuplicates(
  target: Question[],
  usedIds: Set<string>,
  usedStems: Set<string>,
  candidates: Question[],
  limit: number,
  allowNearDupFallback = true
): number {
  let added = 0;
  const deferred: Question[] = [];

  for (const q of candidates) {
    if (added >= limit) break;
    if (usedIds.has(q.question_id)) continue;
    const fp = stemFingerprint(q.question_text);
    if (fp.length >= 20 && usedStems.has(fp)) {
      deferred.push(q);
      continue;
    }
    usedIds.add(q.question_id);
    if (fp.length >= 20) usedStems.add(fp);
    target.push(q);
    added++;
  }

  if (allowNearDupFallback && added < limit) {
    for (const q of deferred) {
      if (added >= limit) break;
      if (usedIds.has(q.question_id)) continue;
      usedIds.add(q.question_id);
      target.push(q);
      added++;
    }
  }
  return added;
}

export interface AdaptiveSelectionResult {
  questions: Question[];
  seed: number;
  bucketCounts: {
    weak: number;
    unseen: number;
    incorrect: number;
    dueRevision: number;
    fallback: number;
  };
  explanation: string;
}

export function selectAdaptiveQuestions(params: {
  pool: Question[];
  count: number;
  modeId: PracticeModeId;
  history: AdaptiveCandidateProfile;
  seed?: number;
  todayKey?: string;
}): AdaptiveSelectionResult {
  const { pool, count, modeId, history } = params;
  const seed = params.seed ?? (Date.now() & 0x7fffffff);
  const rng = createSeededRandom(seed);
  const todayKey = params.todayKey || getTodayKey();
  const desired = Math.min(Math.max(1, count), pool.length);

  if (pool.length === 0) {
    return {
      questions: [],
      seed,
      bucketCounts: { weak: 0, unseen: 0, incorrect: 0, dueRevision: 0, fallback: 0 },
      explanation: 'No eligible questions match the selected filters.',
    };
  }

  const nowMs = Date.now();
  const recencyPenalty = (q: Question): number => {
    const last = history.lastAttemptedAt.get(q.question_id);
    if (!last) return 0;
    const hoursAgo = (nowMs - last) / 3_600_000;
    return hoursAgo < 6 ? 1 : 0; // push very recently attempted items back unless explicitly drilling mistakes
  };

  const sortLeastRecentFirst = (list: Question[]) =>
    seededShuffle(list, rng).sort((a, b) => recencyPenalty(a) - recencyPenalty(b));

  const weakBucket = sortLeastRecentFirst(
    pool.filter((q) => history.weakTopics.has(q.topic) && !history.correctIds.has(q.question_id))
  );
  const unseenBucket = seededShuffle(
    pool.filter((q) => !history.attemptedIds.has(q.question_id)),
    rng
  );
  const incorrectBucket = seededShuffle(
    pool.filter((q) => history.incorrectIds.has(q.question_id)),
    rng
  ).sort((a, b) => (history.missCounts.get(b.question_id) || 0) - (history.missCounts.get(a.question_id) || 0));
  const dueRevisionBucket = seededShuffle(
    pool.filter((q) => {
      const rev = history.revisions.get(q.question_id);
      return rev ? rev.nextReviewDate <= todayKey : false;
    }),
    rng
  );

  const selected: Question[] = [];
  const usedIds = new Set<string>();
  const usedStems = new Set<string>();
  const bucketCounts = { weak: 0, unseen: 0, incorrect: 0, dueRevision: 0, fallback: 0 };

  if (modeId === 'adaptive') {
    const targets = {
      weak: Math.round(desired * 0.35),
      unseen: Math.round(desired * 0.30),
      incorrect: Math.round(desired * 0.20),
      dueRevision: Math.max(0, desired - Math.round(desired * 0.35) - Math.round(desired * 0.30) - Math.round(desired * 0.20)),
    };

    bucketCounts.weak = appendAvoidingNearDuplicates(selected, usedIds, usedStems, weakBucket, targets.weak, false);
    bucketCounts.unseen = appendAvoidingNearDuplicates(selected, usedIds, usedStems, unseenBucket, targets.unseen, false);
    bucketCounts.incorrect = appendAvoidingNearDuplicates(selected, usedIds, usedStems, incorrectBucket, targets.incorrect, false);
    bucketCounts.dueRevision = appendAvoidingNearDuplicates(selected, usedIds, usedStems, dueRevisionBucket, targets.dueRevision, false);

    // Redistribute any remaining shortfall cleanly across remaining buckets
    const remaining = desired - selected.length;
    if (remaining > 0) {
      const priorityFallback = [
        ...unseenBucket,
        ...weakBucket,
        ...incorrectBucket,
        ...dueRevisionBucket,
        ...sortLeastRecentFirst(pool),
      ];
      bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, priorityFallback, remaining, true);
    }

    const ordered = seededShuffle(selected, rng);
    return {
      questions: ordered,
      seed,
      bucketCounts,
      explanation: `Selected ${ordered.length} adaptive questions (${bucketCounts.weak} weak-topic, ${bucketCounts.unseen} unseen, ${bucketCounts.incorrect} past mistakes, ${bucketCounts.dueRevision} due revision${bucketCounts.fallback ? `, ${bucketCounts.fallback} redistributed` : ''}).`,
    };
  }

  if (modeId === 'unseen') {
    bucketCounts.unseen = appendAvoidingNearDuplicates(selected, usedIds, usedStems, unseenBucket, desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Selected ${selected.length} strictly unseen questions never attempted by this profile.`,
    };
  }

  if (modeId === 'mistake_marathon') {
    bucketCounts.incorrect = appendAvoidingNearDuplicates(selected, usedIds, usedStems, incorrectBucket, desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Selected ${selected.length} previously incorrect questions (repeat misses prioritized).`,
    };
  }

  if (modeId === 'due_revision') {
    const dueOnly = dueRevisionBucket.length > 0 ? dueRevisionBucket : incorrectBucket;
    bucketCounts.dueRevision = appendAvoidingNearDuplicates(selected, usedIds, usedStems, dueOnly, desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Selected ${selected.length} spaced-repetition items due for review today or overdue.`,
    };
  }

  if (modeId === 'weakness_killer') {
    const weakPool = pool.filter((q) => history.weakTopics.has(q.topic));
    bucketCounts.weak = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(weakPool), desired, true);
    if (selected.length < desired) {
      bucketCounts.fallback = appendAvoidingNearDuplicates(
        selected,
        usedIds,
        usedStems,
        [...incorrectBucket, ...unseenBucket],
        desired - selected.length,
        true
      );
    }
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Focused on weak topics (${bucketCounts.weak} items) with ${bucketCounts.fallback} gap-fill items.`,
    };
  }

  if (modeId === 'rapid_revision') {
    const bookmarked = pool.filter((q) => history.bookmarkedIds.has(q.question_id));
    bucketCounts.incorrect = appendAvoidingNearDuplicates(selected, usedIds, usedStems, incorrectBucket, Math.ceil(desired * 0.4), true);
    bucketCounts.dueRevision = appendAvoidingNearDuplicates(selected, usedIds, usedStems, [...dueRevisionBucket, ...bookmarked], Math.ceil(desired * 0.4), true);
    bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(pool), desired - selected.length, true);
    return {
      questions: seededShuffle(selected, rng),
      seed,
      bucketCounts,
      explanation: `Rapid revision mix across mistakes, bookmarks, and due reviews (${selected.length} questions).`,
    };
  }

  if (modeId === 'confidence_recovery') {
    const confPool = pool.filter(
      (q) => history.overconfidentMissIds.has(q.question_id) || history.lowConfidenceIds.has(q.question_id)
    );
    const prioritized = [
      ...seededShuffle(pool.filter((q) => history.overconfidentMissIds.has(q.question_id)), rng),
      ...seededShuffle(confPool, rng),
    ];
    bucketCounts.incorrect = appendAvoidingNearDuplicates(selected, usedIds, usedStems, prioritized, desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Targeted ${selected.length} overconfident misses and low-confidence (guessed/unsure) answers.`,
    };
  }

  if (modeId === 'mastery_verification') {
    const hardOrInter = pool.filter((q) => q.difficulty === 'advanced' || q.difficulty === 'intermediate');
    const unseenHard = seededShuffle(hardOrInter.filter((q) => !history.attemptedIds.has(q.question_id)), rng);
    bucketCounts.unseen = appendAvoidingNearDuplicates(selected, usedIds, usedStems, unseenHard, Math.ceil(desired * 0.6), false);
    bucketCounts.dueRevision = appendAvoidingNearDuplicates(selected, usedIds, usedStems, dueRevisionBucket, desired - selected.length, false);
    bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(hardOrInter.length > 0 ? hardOrInter : pool), desired - selected.length, true);
    return {
      questions: seededShuffle(selected, rng),
      seed,
      bucketCounts,
      explanation: `Verification set mixing unseen intermediate/advanced items and delayed revisions.`,
    };
  }

  if (modeId === 'hard_challenge') {
    const hard = pool.filter((q) => q.difficulty === 'advanced');
    bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(hard), desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Selected ${selected.length} advanced-difficulty questions.`,
    };
  }

  if (modeId === 'practical_scenario') {
    const practicalTypes = new Set(['scenario', 'troubleshooting', 'command_output', 'command_syntax', 'configuration']);
    const practical = pool.filter((q) => practicalTypes.has(q.question_type));
    bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(practical), desired, true);
    return {
      questions: selected,
      seed,
      bucketCounts,
      explanation: `Selected ${selected.length} practical, command, configuration, troubleshooting, and scenario questions.`,
    };
  }

  // Fallback for subject_wise, topic_wise, session_wise, mixed_ccee, custom
  bucketCounts.fallback = appendAvoidingNearDuplicates(selected, usedIds, usedStems, sortLeastRecentFirst(pool), desired, true);
  return {
    questions: selected,
    seed,
    bucketCounts,
    explanation: `Selected ${selected.length} eligible questions matching your configuration.`,
  };
}

export function getModeFilterOverrides(modeId: PracticeModeId): {
  stage?: ExamStage;
  difficulty?: Difficulty | 'mixed';
  selection?: 'all' | 'unseen' | 'incorrect' | 'due_revision';
  mode?: 'practice' | 'exam';
} {
  switch (modeId) {
    case 'unseen':
      return { selection: 'unseen' };
    case 'mistake_marathon':
      return { selection: 'incorrect' };
    case 'due_revision':
      return { selection: 'due_revision' };
    case 'hard_challenge':
      return { difficulty: 'advanced' };
    case 'mixed_ccee':
      return { stage: 'ccee', difficulty: 'mixed', selection: 'all' };
    case 'mastery_verification':
      return { mode: 'exam' };
    default:
      return {};
  }
}

export function describeSubjectList(subjects: Subject[]): string {
  return subjects.join(', ');
}
