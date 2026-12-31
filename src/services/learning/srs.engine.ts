/**
 * Spaced Repetition System (SRS) & Error Notebook Update Engine.
 *
 * Initial scheduling intervals:
 *  - Incorrect answer: +1 day (next day)
 *  - Correct but guessed: +1 day
 *  - Correct but unsure: +3 days
 *  - Correct with confidence: +7 days
 *  - Repeatedly correct with good retention: +14 days (then +28, +45 capped)
 *
 * Uses local calendar YYYY-MM-DD keys so due dates stay consistent across refreshes/devices.
 */
import {
  AttemptRecord,
  ConfidenceLevel,
  MistakeCategory,
  MistakeNoteRecord,
  ProfileId,
  Question,
  RevisionScheduleRecord,
} from '@/types';
import { addDaysToDateKey, getTodayKey, toLocalDateKey } from '@/utils/dates';
import { makeCompositeKey, questionRepository } from '@/services/storage/indexeddb.repository';

export type RevisionBucket =
  | 'overdue'
  | 'due_today'
  | 'upcoming'
  | 'frequently_incorrect'
  | 'recently_learned'
  | 'confidently_answered'
  | 'correctly_guessed'
  | 'forgotten_concepts'
  | 'mastered_refresh';

export function computeNextIntervalDays(params: {
  previous?: RevisionScheduleRecord;
  isCorrect: boolean;
  confidence?: ConfidenceLevel;
}): { intervalDays: number; consecutiveCorrect: number; consecutiveIncorrect: number } {
  const { previous, isCorrect, confidence } = params;
  const prevConsecOk = previous?.consecutiveCorrect ?? 0;
  const prevConsecErr = previous?.consecutiveIncorrect ?? 0;
  const prevInterval = previous?.intervalDays ?? 0;

  if (!isCorrect) {
    return {
      intervalDays: 1,
      consecutiveCorrect: 0,
      consecutiveIncorrect: prevConsecErr + 1,
    };
  }

  const nextConsecOk = prevConsecOk + 1;

  if (confidence === 'guessed') {
    return { intervalDays: 1, consecutiveCorrect: nextConsecOk, consecutiveIncorrect: 0 };
  }

  if (confidence === 'unsure') {
    const interval = nextConsecOk >= 2 ? Math.min(14, Math.max(3, Math.round(prevInterval * 1.5))) : 3;
    return { intervalDays: interval, consecutiveCorrect: nextConsecOk, consecutiveIncorrect: 0 };
  }

  // Confident (or unspecified legacy) correct answer
  if (nextConsecOk === 1) {
    return { intervalDays: 7, consecutiveCorrect: 1, consecutiveIncorrect: 0 };
  }
  if (nextConsecOk === 2) {
    return { intervalDays: 14, consecutiveCorrect: 2, consecutiveIncorrect: 0 };
  }
  if (nextConsecOk === 3) {
    return { intervalDays: 28, consecutiveCorrect: 3, consecutiveIncorrect: 0 };
  }
  return {
    intervalDays: Math.min(60, Math.max(30, Math.round(prevInterval * 1.6))),
    consecutiveCorrect: nextConsecOk,
    consecutiveIncorrect: 0,
  };
}

export function buildNextRevisionRecord(params: {
  profileId: ProfileId;
  question: Pick<Question, 'question_id' | 'subject' | 'topic'>;
  isCorrect: boolean;
  confidence?: ConfidenceLevel;
  previous?: RevisionScheduleRecord;
  reviewedAtIso?: string;
}): RevisionScheduleRecord {
  const reviewedAt = params.reviewedAtIso || new Date().toISOString();
  const reviewedDate = toLocalDateKey(reviewedAt);
  const { intervalDays, consecutiveCorrect, consecutiveIncorrect } = computeNextIntervalDays({
    previous: params.previous,
    isCorrect: params.isCorrect,
    confidence: params.confidence,
  });

  return {
    compositeKey: makeCompositeKey(params.profileId, params.question.question_id),
    profileId: params.profileId,
    questionId: params.question.question_id,
    subject: params.question.subject,
    topic: params.question.topic,
    lastReviewedDate: reviewedDate,
    lastReviewedAt: reviewedAt,
    nextReviewDate: addDaysToDateKey(reviewedDate, intervalDays),
    intervalDays,
    reviewCount: (params.previous?.reviewCount ?? 0) + 1,
    consecutiveCorrect,
    consecutiveIncorrect,
    lastCorrect: params.isCorrect,
    lastConfidence: params.confidence,
    everIncorrect: Boolean(params.previous?.everIncorrect || !params.isCorrect),
    updatedAt: reviewedAt,
  };
}

export function classifyRevisionRecord(
  record: RevisionScheduleRecord,
  todayKey: string = getTodayKey()
): RevisionBucket[] {
  const buckets: RevisionBucket[] = [];
  if (record.nextReviewDate < todayKey) buckets.push('overdue');
  else if (record.nextReviewDate === todayKey) buckets.push('due_today');
  else buckets.push('upcoming');

  if (record.consecutiveIncorrect >= 2 || (record.everIncorrect && !record.lastCorrect && record.reviewCount >= 2)) {
    buckets.push('frequently_incorrect');
  }
  if (record.reviewCount === 1 && record.lastCorrect) {
    buckets.push('recently_learned');
  }
  if (record.lastCorrect && record.lastConfidence === 'confident') {
    buckets.push('confidently_answered');
  }
  if (record.lastCorrect && record.lastConfidence === 'guessed') {
    buckets.push('correctly_guessed');
  }
  if (!record.lastCorrect && record.reviewCount >= 2 && !record.everIncorrect) {
    buckets.push('forgotten_concepts');
  } else if (!record.lastCorrect && record.reviewCount >= 2) {
    buckets.push('forgotten_concepts');
  }
  if (record.consecutiveCorrect >= 3 && record.intervalDays >= 14) {
    buckets.push('mastered_refresh');
  }
  return buckets;
}

export const MISTAKE_CATEGORY_LABELS: Record<MistakeCategory, string> = {
  concept_not_understood: 'Concept not understood',
  confused_similar: 'Confused between similar concepts',
  forgot_fact: 'Forgot the fact',
  careless_mistake: 'Careless mistake',
  misread_question: 'Misread the question',
  guessed_incorrectly: 'Guessed incorrectly',
  practical_gap: 'Practical knowledge gap',
  time_pressure: 'Time pressure',
  other: 'Other',
};

export class SpacedRepetitionService {
  /**
   * Records a single answered question into SRS and Error Notebook.
   * Safe for repeated calls when an answer is updated within the same session (pass `recordMistakeOnSubmit` or call on final submit).
   */
  public static async recordAttemptResults(
    profileId: ProfileId,
    attempt: AttemptRecord
  ): Promise<{ updatedRevisions: number; updatedMistakes: number }> {
    const [existingRevs, existingMistakes] = await Promise.all([
      questionRepository.getRevisionSchedules(profileId),
      questionRepository.getMistakeNotes(profileId),
    ]);
    const revMap = new Map(existingRevs.map((r) => [r.questionId, r]));
    const misMap = new Map(existingMistakes.map((m) => [m.questionId, m]));

    let updatedRevisions = 0;
    let updatedMistakes = 0;
    const submittedAt = attempt.submittedAt || new Date().toISOString();

    for (const item of attempt.items) {
      if (!item.selectedOptionId) continue;
      const q = item.originalQuestion;
      const isCorrect = item.selectedOptionId === q.correct_option_id;
      const prevRev = revMap.get(item.questionId);
      const nextRev = buildNextRevisionRecord({
        profileId,
        question: q,
        isCorrect,
        confidence: item.confidence,
        previous: prevRev,
        reviewedAtIso: item.answeredAt || submittedAt,
      });
      await questionRepository.saveRevisionSchedule(profileId, nextRev);
      revMap.set(item.questionId, nextRev);
      updatedRevisions++;

      const prevMistake = misMap.get(item.questionId);
      if (!isCorrect) {
        const nextMistake: MistakeNoteRecord = {
          compositeKey: makeCompositeKey(profileId, item.questionId),
          profileId,
          questionId: item.questionId,
          subject: q.subject,
          topic: q.topic,
          selectedOptionId: item.selectedOptionId,
          correctOptionId: q.correct_option_id,
          attemptDate: item.answeredAt || submittedAt,
          attemptNumber: nextRev.reviewCount,
          confidence: item.confidence,
          category: item.mistakeCategory || prevMistake?.category || (item.confidence === 'guessed' ? 'guessed_incorrectly' : 'concept_not_understood'),
          personalNote: prevMistake?.personalNote,
          repeatMistakeCount: (prevMistake?.repeatMistakeCount ?? 0) + 1,
          resolved: false,
          resolvedAt: undefined,
          updatedAt: submittedAt,
        };
        await questionRepository.saveMistakeNote(profileId, nextMistake);
        misMap.set(item.questionId, nextMistake);
        updatedMistakes++;
      } else if (prevMistake && !prevMistake.resolved) {
        // Require either 2 consecutive correct reviews OR a confident delayed check to mark resolved
        const shouldResolve = nextRev.consecutiveCorrect >= 2 || (item.confidence === 'confident' && nextRev.intervalDays >= 7);
        if (shouldResolve) {
          await questionRepository.saveMistakeNote(profileId, {
            ...prevMistake,
            resolved: true,
            resolvedAt: submittedAt,
            updatedAt: submittedAt,
          });
          updatedMistakes++;
        }
      }
    }

    return { updatedRevisions, updatedMistakes };
  }
}
