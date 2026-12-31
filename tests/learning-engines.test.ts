import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateEvidenceMastery,
  confidenceWeight,
  MasteryAttemptEvent,
} from '@/services/learning/mastery.engine';
import {
  PRACTICE_MODES,
  selectAdaptiveQuestions,
  AdaptiveCandidateProfile,
} from '@/services/learning/adaptive.engine';
import {
  computeNextIntervalDays,
  buildNextRevisionRecord,
  classifyRevisionRecord,
} from '@/services/learning/srs.engine';
import {
  DEFAULT_STUDY_PLAN_CONFIG,
  evaluatePlanFeasibility,
  generateWeeklySchedule,
  redistributeIncompleteTasks,
} from '@/services/learning/planner.engine';
import {
  CCEE_PAPER_READINESS_SPECS,
  calculatePaperReadiness,
  calculateOverallCCEEReadiness,
} from '@/services/learning/readiness.engine';
import { sha256Hex, constantTimeEqual, createSeededRandom } from '@/utils/crypto';
import { addDaysToDateKey, diffDaysBetweenKeys } from '@/utils/dates';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { Question, StudyPlanTask } from '@/types';

function makeQuestion(id: string, subject = 'ndc', topic = 'Firewalls', difficulty: Question['difficulty'] = 'intermediate', text?: string): Question {
  return {
    question_id: id,
    id,
    subject,
    subjectId: subject,
    topic_id: `${subject}-${topic.toLowerCase().replace(/\s+/g, '-')}`,
    topicId: `${subject}-${topic.toLowerCase().replace(/\s+/g, '-')}`,
    subtopic_id: 'sub-1',
    subtopicId: 'sub-1',
    topic,
    subtopic: 'Basics',
    difficulty,
    question_type: 'conceptual',
    question_text: text || `Unique question ${id} covering ${topic} principles and practical verification.`,
    question: text || `Unique question ${id} covering ${topic} principles and practical verification.`,
    options: [
      { id: 'A', text: 'Option A' },
      { id: 'B', text: 'Option B' },
      { id: 'C', text: 'Option C' },
      { id: 'D', text: 'Option D' },
    ],
    correct_option_id: 'A',
    correctOptionId: 'A',
    explanation: 'Correct explanation.',
    option_explanations: { A: 'Right', B: 'Wrong', C: 'Wrong', D: 'Wrong' },
    source: { document_id: 'test-bank', section: 'Session 1' },
    tags: [],
    related_question_ids: [],
    estimated_time_seconds: 60,
  };
}

function emptyHistory(): AdaptiveCandidateProfile {
  return {
    attemptedIds: new Set(),
    incorrectIds: new Set(),
    correctIds: new Set(),
    missCounts: new Map(),
    bookmarkedIds: new Set(),
    lowConfidenceIds: new Set(),
    overconfidentMissIds: new Set(),
    weakTopics: new Set(),
    lastAttemptedAt: new Map(),
    revisions: new Map(),
  };
}

describe('Evidence-Based Mastery Engine', () => {
  const qs = Array.from({ length: 10 }, (_, i) => makeQuestion(`Q${i + 1}`, 'ndc', 'IPsec', i < 3 ? 'foundational' : i < 7 ? 'intermediate' : 'advanced'));

  it('returns not_assessed instead of 0% for untouched topics', () => {
    const res = calculateEvidenceMastery({ questions: qs, events: [], minSample: 5, subjectOrTopicLabel: 'IPsec' });
    expect(res.level).toBe('not_assessed');
    expect(res.scorePct).toBeNull();
    expect(res.evidenceConfidence).toBe('none');
    expect(res.isConfirmedMastery).toBe(false);
  });

  it('prevents memorizing a single repeated question from granting 100% mastery', () => {
    const repeatedEvents: MasteryAttemptEvent[] = Array.from({ length: 8 }, (_, i) => ({
      questionId: 'Q1',
      isCorrect: true,
      difficulty: 'foundational',
      confidence: 'confident',
      timestamp: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      isDelayedRevision: i >= 2,
    }));
    const res = calculateEvidenceMastery({ questions: qs, events: repeatedEvents, minSample: 5 });
    expect(res.uniqueAttempted).toBe(1);
    expect(res.uniqueCoveragePct).toBe(10);
    expect(res.isConfirmedMastery).toBe(false);
    expect(res.level).not.toBe('mastered');
    expect((res.scorePct ?? 0)).toBeLessThan(85);
  });

  it('weights confident correct higher than guessed correct', () => {
    expect(confidenceWeight(true, 'confident')).toBeGreaterThan(confidenceWeight(true, 'unsure'));
    expect(confidenceWeight(true, 'unsure')).toBeGreaterThan(confidenceWeight(true, 'guessed'));
    expect(confidenceWeight(false, 'confident')).toBe(0);
  });
});

describe('Adaptive Practice Engine', () => {
  it('defines all 15 practice modes', () => {
    expect(PRACTICE_MODES.length).toBe(15);
  });

  it('selects strictly unseen questions in unseen mode and stays deterministic with seed', () => {
    const pool = Array.from({ length: 20 }, (_, i) => makeQuestion(`AD-${i + 1}`));
    const history = emptyHistory();
    history.attemptedIds.add('AD-1');
    history.attemptedIds.add('AD-2');
    history.attemptedIds.add('AD-3');

    const run1 = selectAdaptiveQuestions({ pool, count: 10, modeId: 'unseen', history, seed: 4242 });
    const run2 = selectAdaptiveQuestions({ pool, count: 10, modeId: 'unseen', history, seed: 4242 });

    expect(run1.questions.map((q) => q.question_id)).toEqual(run2.questions.map((q) => q.question_id));
    expect(run1.questions.every((q) => !history.attemptedIds.has(q.question_id))).toBe(true);
    expect(run1.questions.length).toBe(10);
  });

  it('redistributes adaptive quotas cleanly when weak/mistake buckets are empty', () => {
    const pool = Array.from({ length: 12 }, (_, i) => makeQuestion(`UN-${i + 1}`));
    const result = selectAdaptiveQuestions({ pool, count: 8, modeId: 'adaptive', history: emptyHistory(), seed: 99 });
    expect(result.questions.length).toBe(8);
    expect(result.bucketCounts.unseen).toBe(2);
    expect(result.bucketCounts.fallback).toBe(6);
    expect(result.questions.every((q) => !emptyHistory().attemptedIds.has(q.question_id))).toBe(true);
  });

  it('suppresses near-duplicate question stems inside one session when alternatives exist', () => {
    const sharedText = 'Which Linux firewall utility configures stateful packet filtering rules inside kernel netfilter tables?';
    const pool = [
      makeQuestion('DUP-1', 'ndc', 'Firewall', 'intermediate', sharedText),
      makeQuestion('DUP-2', 'ndc', 'Firewall', 'intermediate', sharedText + ' (variant)'),
      makeQuestion('ALT-1', 'ndc', 'VPN', 'intermediate', 'How does IPsec ESP protect confidentiality of encapsulated IP datagrams?'),
      makeQuestion('ALT-2', 'ndc', 'IDS', 'intermediate', 'What differentiates anomaly-based intrusion detection from signature-based engines?'),
    ];
    const result = selectAdaptiveQuestions({ pool, count: 2, modeId: 'adaptive', history: emptyHistory(), seed: 7 });
    const ids = result.questions.map((q) => q.question_id);
    expect(ids.length).toBe(2);
    expect(ids.filter((id) => id.startsWith('DUP-')).length).toBeLessThanOrEqual(1);
  });
});

describe('Spaced Repetition Scheduler', () => {
  it('assigns expected intervals for incorrect, guessed, unsure, and confident reviews', () => {
    expect(computeNextIntervalDays({ isCorrect: false, confidence: 'confident' }).intervalDays).toBe(1);
    expect(computeNextIntervalDays({ isCorrect: true, confidence: 'guessed' }).intervalDays).toBe(1);
    expect(computeNextIntervalDays({ isCorrect: true, confidence: 'unsure' }).intervalDays).toBe(3);

    const first = buildNextRevisionRecord({
      profileId: 'mayur',
      question: makeQuestion('SRS-1'),
      isCorrect: true,
      confidence: 'confident',
      reviewedAtIso: '2026-12-01T10:00:00.000Z',
    });
    expect(first.intervalDays).toBe(7);

    const second = buildNextRevisionRecord({
      profileId: 'mayur',
      question: makeQuestion('SRS-1'),
      isCorrect: true,
      confidence: 'confident',
      previous: first,
      reviewedAtIso: '2026-12-08T10:00:00.000Z',
    });
    expect(second.intervalDays).toBe(14);

    const overdueBuckets = classifyRevisionRecord(first, '2026-12-10');
    expect(overdueBuckets).toContain('overdue');
    expect(overdueBuckets).toContain('recently_learned');
    expect(overdueBuckets).toContain('confidently_answered');
  });
});

describe('Study Planner Engine', () => {
  it('flags unrealistic schedules honestly when remaining workload exceeds available time', () => {
    const summary = evaluatePlanFeasibility({
      config: {
        ...DEFAULT_STUDY_PLAN_CONFIG,
        examDate: '2026-12-05',
        weekdayStudyMinutes: 30,
        weekendStudyMinutes: 30,
        revisionBufferDays: 1,
        restDays: [],
      },
      subjects: [
        {
          subject: 'security-concepts',
          totalQuestions: 400,
          unseenQuestions: 400,
          dueRevisions: 0,
          incorrectQuestions: 0,
          masteryPct: null,
          weight: 40,
        },
      ],
      todayKey: '2026-12-01',
    });
    expect(summary.isRealistic).toBe(false);
    expect(summary.warningMessage).toBeTruthy();
  });

  it('protects completed tasks and respects rest days when generating schedule', () => {
    const completedTask: StudyPlanTask = {
      id: 'done_1',
      profileId: 'sakshi',
      date: '2026-12-02', // Wednesday
      title: 'Already completed session',
      kind: 'new',
      questionCount: 20,
      estimatedMinutes: 30,
      status: 'completed',
      order: 0,
      updatedAt: new Date().toISOString(),
    };
    const tasks = generateWeeklySchedule({
      profileId: 'sakshi',
      config: {
        ...DEFAULT_STUDY_PLAN_CONFIG,
        restDays: [0], // Sunday rest day
      },
      subjects: [
        {
          subject: 'pki',
          totalQuestions: 200,
          unseenQuestions: 200,
          dueRevisions: 10,
          incorrectQuestions: 5,
          masteryPct: 40,
          weight: 20,
        },
      ],
      existingTasks: [completedTask],
      startDateKey: '2026-12-06', // Sunday
      days: 3,
    });
    expect(tasks.some((t) => t.id === 'done_1' && t.status === 'completed')).toBe(true);
    expect(tasks.filter((t) => t.date === '2026-12-06').length).toBe(0);
  });

  it('redistributes overdue pending tasks forward onto active days', () => {
    const overdue: StudyPlanTask = {
      id: 'ov_1',
      profileId: 'mayur',
      date: '2026-12-01',
      title: 'Missed NDC session',
      kind: 'new',
      questionCount: 20,
      estimatedMinutes: 30,
      status: 'pending',
      order: 0,
      updatedAt: new Date().toISOString(),
    };
    const updated = redistributeIncompleteTasks([overdue], DEFAULT_STUDY_PLAN_CONFIG, '2026-12-10');
    expect(updated[0].date >= '2026-12-10').toBe(true);
  });
});

describe('Paper Readiness Engine', () => {
  it('enforces configured paper compositions (ITISS05 75/25, ITISS06 100%, ITISS07 50/50)', () => {
    const s05 = CCEE_PAPER_READINESS_SPECS.find((s) => s.paperId === 'itiss05')!;
    const s06 = CCEE_PAPER_READINESS_SPECS.find((s) => s.paperId === 'itiss06')!;
    const s07 = CCEE_PAPER_READINESS_SPECS.find((s) => s.paperId === 'itiss07')!;

    expect(s05.weights.find((w) => w.subject === 'ndc')?.weight).toBeCloseTo(0.75);
    expect(s05.weights.find((w) => w.subject === 'compliance-audit')?.weight).toBeCloseTo(0.25);
    expect(s06.weights.find((w) => w.subject === 'security-concepts')?.weight).toBeCloseTo(1.0);
    expect(s07.weights.find((w) => w.subject === 'cyber-forensics')?.weight).toBeCloseTo(0.5);
    expect(s07.weights.find((w) => w.subject === 'pki')?.weight).toBeCloseTo(0.5);

    const unassessed = calculatePaperReadiness({
      spec: s05,
      subjectMasteries: {},
      completedAttempts: [],
    });
    expect(unassessed.readinessPct).toBeNull();
    expect(unassessed.statusLabel).toBe('Not assessed');

    const overall = calculateOverallCCEEReadiness({ subjectMasteries: {}, completedAttempts: [] });
    expect(overall.readinessPct).toBeNull();
  });
});

describe('Crypto & Date Utilities', () => {
  it('computes RFC SHA-256 test vector accurately and deterministic PRNG', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);

    const r1 = createSeededRandom(12345);
    const r2 = createSeededRandom(12345);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
  });

  it('performs local-date arithmetic consistently', () => {
    expect(addDaysToDateKey('2026-12-30', 3)).toBe('2027-01-02');
    expect(diffDaysBetweenKeys('2027-01-02', '2026-12-30')).toBe(3);
  });
});

describe('Reserved Mock Isolation & Backup v2 Safety', () => {
  beforeEach(async () => {
    await questionRepository.init();
  });

  it('keeps reserved_mock questions strictly isolated from normal practice queries', async () => {
    const reservedQ: Question = {
      ...makeQuestion('RSV-SET-A-001', 'ndc', 'IDS', 'intermediate', 'Reserved unseen mock question test'),
      origin: 'reserved_mock',
      mock_set_id: 'set-a',
    };
    await questionRepository.saveQuestions([reservedQ]);

    const normal = await questionRepository.getQuestions({ stage: 'ccee', subject: 'ndc' });
    expect(normal.some((q) => q.question_id === 'RSV-SET-A-001')).toBe(false);

    const allNormal = await questionRepository.getAllQuestions();
    expect(allNormal.some((q) => q.question_id === 'RSV-SET-A-001')).toBe(false);

    const reservedStore = await questionRepository.getReservedMockQuestions('set-a');
    expect(reservedStore.some((q) => q.question_id === 'RSV-SET-A-001')).toBe(true);
  });

  it('exports v2 backup without passwords and rejects cross-profile import', async () => {
    await questionRepository.savePersonalNote('mayur', {
      id: 'note_m_1',
      profileId: 'mayur',
      title: 'IPsec AH vs ESP',
      content: 'ESP encrypts payload.',
      tags: ['ipsec'],
      isBookmarked: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const backup = await questionRepository.exportProfileBackup('mayur');
    const serialized = JSON.stringify(backup);
    expect(serialized).not.toMatch(/password/i);
    expect(backup.profileId).toBe('mayur');
    expect(backup.personalNotes?.some((n) => n.id === 'note_m_1')).toBe(true);

    // Cross-profile import must be rejected
    await expect(questionRepository.previewProfileBackup('sakshi', backup)).rejects.toThrow(/belongs to/i);
    await expect(questionRepository.importProfileBackup('sakshi', backup)).rejects.toThrow(/belongs to/i);

    const preview = await questionRepository.previewProfileBackup('mayur', backup);
    expect(preview.notesCount).toBeGreaterThanOrEqual(1);
  });
});
