import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { QuestionBankValidator } from '../src/services/validation/bank-validator';
import { IndexedDBRepository, questionRepository } from '../src/services/storage/indexeddb.repository';
import { QuizService } from '../src/services/quiz/quiz.service';
import { AnalyticsService } from '../src/services/analytics/analytics.service';
import {
  BUILT_IN_QUESTION_BANKS,
  CCEE_SUBJECT_IDS,
  EXPECTED_CCEE_TOTAL,
  EXPECTED_CMCE_TOTAL,
  EXPECTED_COMBINED_TOTAL,
} from '../src/data/subject-registry';
import {
  assessMastery,
  CCEE_EXAM_BLUEPRINTS,
  getExamBlueprintById,
} from '../src/data/exam-patterns';
import { Question } from '../src/types';

const FINAL_BANKS_DIR = path.resolve(__dirname, '../public/question-banks/final');
const LEGACY_SEED_DIR = path.resolve(__dirname, '../src/data/seed');

function createLocalFetcher(
  failFiles: Set<string> = new Set(),
  expectedBasePath = ''
): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const urlStr = String(input);
    const prefix = `${expectedBasePath}/question-banks/final/`;
    if (!urlStr.startsWith(prefix)) {
      return new Response('Unexpected base path or URL', { status: 404 });
    }
    const fileName = urlStr.slice(prefix.length);
    if (failFiles.has(fileName)) {
      return new Response('Simulated network failure', { status: 503, statusText: 'Service Unavailable' });
    }
    const fullPath = path.join(FINAL_BANKS_DIR, fileName);
    if (!fs.existsSync(fullPath)) {
      return new Response('Not found', { status: 404 });
    }
    const text = fs.readFileSync(fullPath, 'utf-8');
    return new Response(text, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}

describe('CCEE Strict Data Validation (Actual JSON Assets)', () => {
  it('validates all 5 CCEE question banks with exact counts, difficulties, unique IDs, no duplicate texts, and zero CMCE conflicts', () => {
    const cceeBanks = BUILT_IN_QUESTION_BANKS.filter((b) => b.stage === 'ccee');
    const cmceBanks = BUILT_IN_QUESTION_BANKS.filter((b) => b.stage === 'cmce');

    const cmceIds = new Set<string>();
    for (const bank of cmceBanks) {
      const raw = fs.readFileSync(path.join(FINAL_BANKS_DIR, bank.file), 'utf-8');
      const report = QuestionBankValidator.validateRawJson(raw, new Set(), {
        expectedSubject: bank.subject,
        allowEmptyOptionText: true,
      });
      expect(report.isValid, `${bank.file}: ${report.errors.map((e) => e.message).join('; ')}`).toBe(true);
      for (const q of report.validQuestions) cmceIds.add(q.question_id);
    }

    for (const fn of ['linux_question_bank.json', 'windows_question_bank.json', 'cross_platform_question_bank.json']) {
      const parsed = JSON.parse(fs.readFileSync(path.join(LEGACY_SEED_DIR, fn), 'utf-8'));
      for (const q of parsed.questions) cmceIds.add(q.question_id);
    }

    const seenCceeIds = new Set<string>();
    const seenCceeTexts = new Set<string>();
    const combinedDifficulty = { foundational: 0, intermediate: 0, advanced: 0 };

    for (const bank of cceeBanks) {
      const raw = fs.readFileSync(path.join(FINAL_BANKS_DIR, bank.file), 'utf-8');
      const report = QuestionBankValidator.validateBuiltInBank(raw, {
        expectedSubject: bank.subject,
        expectedCount: bank.expectedCount,
        expectedDifficultyCounts: bank.difficultyCounts,
      });

      expect(report.isValid, `${bank.file}: ${report.errors.map((e) => e.message).join('; ')}`).toBe(true);
      expect(report.validQuestions).toHaveLength(bank.expectedCount);

      combinedDifficulty.foundational += report.difficultyCounts.foundational || 0;
      combinedDifficulty.intermediate += report.difficultyCounts.intermediate || 0;
      combinedDifficulty.advanced += report.difficultyCounts.advanced || 0;

      for (const q of report.validQuestions) {
        expect(seenCceeIds.has(q.question_id), `Duplicate CCEE ID: ${q.question_id}`).toBe(false);
        expect(cmceIds.has(q.question_id), `Conflict with CMCE ID: ${q.question_id}`).toBe(false);
        seenCceeIds.add(q.question_id);

        const normText = q.question_text.trim().toLowerCase();
        expect(seenCceeTexts.has(normText), `Duplicate CCEE question text: ${q.question_id}`).toBe(false);
        seenCceeTexts.add(normText);

        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.id))).toEqual(new Set(['A', 'B', 'C', 'D']));
        expect(['A', 'B', 'C', 'D']).toContain(q.correct_option_id);
        expect(q.topic_id).toBeTruthy();
        expect(q.subtopic_id).toBeTruthy();
        expect(q.source?.document_id).toBeTruthy();
        expect(q.source?.section).toBeTruthy();
      }
    }

    expect(seenCceeIds.size).toBe(1200);
    expect(combinedDifficulty).toEqual({
      foundational: 360,
      intermediate: 540,
      advanced: 300,
    });
    expect(EXPECTED_CMCE_TOTAL).toBe(7782);
    expect(EXPECTED_CCEE_TOTAL).toBe(1200);
    expect(EXPECTED_COMBINED_TOTAL).toBe(8982);
  });
});

describe('Manifest-Based Safe Migration & Idempotency', () => {
  it('fresh installation loads all 4 CMCE + 5 CCEE banks respecting Vite base path', async () => {
    const repo = new IndexedDBRepository();
    const report = await repo.migrateBuiltInBanks({
      forceFetch: true,
      baseUrl: '/itiss',
      fetcher: createLocalFetcher(new Set(), '/itiss'),
    });

    expect(report.status).toBe('complete');
    expect(report.failedBanks).toEqual([]);
    expect(report.totalInserted).toBe(8982);

    const allQ = await repo.getAllQuestions();
    expect(allQ).toHaveLength(8982);

    // Topics automatically include all 34 CMCE topics + 24 CCEE topics = 58 topics
    const topics = await repo.getAllTopics();
    const cceeTopics = topics.filter((t) => CCEE_SUBJECT_IDS.includes(t.subject as any));
    const cmceTopics = topics.filter((t) => !CCEE_SUBJECT_IDS.includes(t.subject as any));
    expect(cmceTopics).toHaveLength(34);
    expect(cceeTopics).toHaveLength(24);
    expect(cceeTopics.some((t) => (t.sections || []).some((s) => s.includes('Session')))).toBe(true);
  });

  it('existing installation preserves CMCE questions, user imports, attempts, bookmarks, and detects conflicts without overwriting', async () => {
    const repo = new IndexedDBRepository();
    // Seed initial legacy CMCE 446 questions
    await repo.init();
    const initialCount = (await repo.getAllQuestions()).length;
    expect(initialCount).toBe(446);

    // Add a user-imported question whose ID collides with a CCEE question + another unique custom question
    const collidingId = 'ITISS05-NDC-A26-0015';
    const userCustomQ: Question = {
      question_id: 'USER-CUSTOM-001',
      subject: 'ndc',
      topic_id: 'CUSTOM-T1',
      subtopic_id: 'CUSTOM-S1',
      topic: 'Custom Topic',
      subtopic: 'Custom Subtopic',
      difficulty: 'foundational',
      question_type: 'conceptual',
      question_text: 'User custom question preserved across migration?',
      options: [
        { id: 'A', text: 'Yes' },
        { id: 'B', text: 'No' },
        { id: 'C', text: 'Maybe' },
        { id: 'D', text: 'Unknown' },
      ],
      correct_option_id: 'A',
      explanation: 'Migration never wipes user imports.',
      option_explanations: { A: 'Yes', B: 'No', C: 'Maybe', D: 'Unknown' },
      source: { document_id: 'user-import' },
      tags: ['custom'],
      origin: 'user_imported',
    };
    const collidingUserQ: Question = {
      ...userCustomQ,
      question_id: collidingId,
      question_text: 'USER MODIFIED VERSION — MUST NOT BE OVERWRITTEN',
    };
    await repo.saveQuestions([userCustomQ, collidingUserQ]);

    await repo.toggleBookmark('mayur', 'USER-CUSTOM-001');
    await repo.saveAttempt('mayur', {
      id: 'legacy_att_1',
      profileId: 'mayur',
      mode: 'practice',
      title: 'Legacy CMCE Practice',
      subjectFilter: 'linux',
      startedAt: new Date().toISOString(),
      totalQuestions: 1,
      timeSpentSeconds: 30,
      isCompleted: true,
      items: [],
    });

    const report = await repo.migrateBuiltInBanks({
      forceFetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(),
    });

    expect(report.status).toBe('complete');
    expect(report.totalConflicts).toBe(1);
    expect(report.warnings.some((w) => w.includes(collidingId))).toBe(true);

    // Verify existing user data & colliding ID preserved untouched
    expect((await repo.getQuestionById(collidingId))?.question_text).toBe('USER MODIFIED VERSION — MUST NOT BE OVERWRITTEN');
    expect(await repo.getQuestionById('USER-CUSTOM-001')).toBeDefined();
    expect(await repo.isBookmarked('mayur', 'USER-CUSTOM-001')).toBe(true);
    expect(await repo.getAttemptById('mayur', 'legacy_att_1')).toBeDefined();

    // All 446 legacy + 1 user custom + 1 colliding + 7782 final CMCE + 1199 non-conflicting CCEE
    const allAfter = await repo.getAllQuestions();
    expect(allAfter.length).toBe(446 + 2 + 7782 + 1199);

    // Repeated initialization produces ZERO duplicates and zero new inserts
    const secondReport = await repo.migrateBuiltInBanks({
      forceFetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(),
    });
    expect(secondReport.status).toBe('complete');
    expect(secondReport.totalInserted).toBe(0);
    expect((await repo.getAllQuestions()).length).toBe(allAfter.length);
  });

  it('partial bank failure is never reported complete and failed banks can be retried cleanly', async () => {
    const repo = new IndexedDBRepository();
    const partialReport = await repo.migrateBuiltInBanks({
      forceFetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(new Set(['pki_final_question_bank.json'])),
    });

    expect(partialReport.status).toBe('partial');
    expect(partialReport.failedBanks).toEqual(['ccee-pki']);
    expect((await repo.getAllQuestions()).length).toBe(8982 - 200);

    // Retry with working fetcher loads ONLY the missing PKI bank
    const retryReport = await repo.retryFailedMigrations({
      forceFetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(),
    });

    expect(retryReport.status).toBe('complete');
    expect(retryReport.failedBanks).toEqual([]);
    expect(retryReport.totalInserted).toBe(200);
    expect((await repo.getAllQuestions()).length).toBe(8982);
  });
});

describe('CCEE Quiz Engine, Combined Papers, Shuffling, Filtering, Analytics & Mastery', () => {
  beforeEach(async () => {
    await questionRepository.resetAllData();
    await questionRepository.migrateBuiltInBanks({
      forceFetch: true,
      forceRefetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(),
    });
  });

  it('retakes only explicitly filtered questions without bypassing stage filters', async () => {
    const qs = await questionRepository.getQuestions({ stage: 'ccee', subject: 'ndc', limit: 3 });
    const wanted = qs.slice(0, 2).map(q => q.question_id);
    const attempt = await QuizService.createAttempt('mayur', { stage: 'ccee', subject: 'ndc', topics: [], difficulty: 'mixed', questionCount: 20, questionIds: wanted, selection: 'all', mode: 'practice', randomizeQuestions: false, randomizeOptions: false });
    expect(attempt.items.map(item => item.questionId).sort()).toEqual([...wanted].sort());
  });

  it('launches individual practice quizzes for all 5 CCEE subjects and respects topic/difficulty filters', async () => {
    for (const subj of CCEE_SUBJECT_IDS) {
      const attempt = await QuizService.createAttempt('mayur', {
        stage: 'ccee',
        subject: subj,
        topics: [],
        difficulty: 'foundational',
        questionCount: 5,
        selection: 'all',
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: false,
      });
      expect(attempt.items).toHaveLength(5);
      for (const item of attempt.items) {
        expect(item.originalQuestion.subject).toBe(subj);
        expect(item.originalQuestion.difficulty).toBe('foundational');
      }
    }

    const scAdv = await questionRepository.getQuestions({ subject: 'security-concepts', difficulty: 'advanced' });
    expect(scAdv).toHaveLength(100);
    const ndcFound = await questionRepository.getQuestions({ subject: 'ndc', difficulty: 'foundational' });
    expect(ndcFound).toHaveLength(90);
    const pkiInter = await questionRepository.getQuestions({ subject: 'pki', difficulty: 'intermediate' });
    expect(pkiInter).toHaveLength(90);
    const cfAdv = await questionRepository.getQuestions({ subject: 'cyber-forensics', difficulty: 'advanced' });
    expect(cfAdv).toHaveLength(40);
    const caFound = await questionRepository.getQuestions({ subject: 'compliance-audit', difficulty: 'foundational' });
    expect(caFound).toHaveLength(42);
  });

  it('enforces strict PGCP-ITISS August 2026 allocations for ITISS05, ITISS06, ITISS07, and Full 120-Q mock with zero duplicates', async () => {
    const countBySubject = (items: { originalQuestion: Question }[]) => {
      const map: Record<string, number> = {};
      for (const item of items) {
        map[item.originalQuestion.subject] = (map[item.originalQuestion.subject] || 0) + 1;
      }
      return map;
    };

    const p5 = await QuizService.createBlueprintAttempt('mayur', getExamBlueprintById('itiss05')!);
    expect(p5.items).toHaveLength(40);
    expect(new Set(p5.items.map((i) => i.questionId)).size).toBe(40);
    expect(countBySubject(p5.items)).toEqual({ ndc: 30, 'compliance-audit': 10 });

    const p6 = await QuizService.createBlueprintAttempt('mayur', getExamBlueprintById('itiss06')!);
    expect(p6.items).toHaveLength(40);
    expect(new Set(p6.items.map((i) => i.questionId)).size).toBe(40);
    expect(countBySubject(p6.items)).toEqual({ 'security-concepts': 40 });

    const p7 = await QuizService.createBlueprintAttempt('mayur', getExamBlueprintById('itiss07')!);
    expect(p7.items).toHaveLength(40);
    expect(new Set(p7.items.map((i) => i.questionId)).size).toBe(40);
    expect(countBySubject(p7.items)).toEqual({ 'cyber-forensics': 20, pki: 20 });

    const full = await QuizService.createBlueprintAttempt('mayur', getExamBlueprintById('ccee-full-technical')!);
    expect(full.items).toHaveLength(120);
    expect(new Set(full.items.map((i) => i.questionId)).size).toBe(120);
    expect(countBySubject(full.items)).toEqual({
      ndc: 30,
      'compliance-audit': 10,
      'security-concepts': 40,
      'cyber-forensics': 20,
      pki: 20,
    });
    expect(CCEE_EXAM_BLUEPRINTS.map((b) => b.code)).toEqual(['ITISS05', 'ITISS06', 'ITISS07', 'CCEE-120']);
  });

  it('refuses cross-subject substitution when a required pool is insufficient', async () => {
    // Request impossible blueprint requiring 150 compliance-audit (only 140 exist)
    await expect(
      QuizService.createBlueprintAttempt('mayur', {
        id: 'impossible-paper',
        stage: 'ccee',
        code: 'TEST-SHORT',
        title: 'Shortfall Test',
        shortTitle: 'Shortfall',
        description: '',
        totalQuestions: 160,
        timeLimitMinutes: 60,
        allocations: [
          { subject: 'ndc', count: 10 },
          { subject: 'compliance-audit', count: 150 },
        ],
        isCombined: true,
        poolDisclaimer: '',
        accentColor: '',
        badgeVariant: 'default',
      })
    ).rejects.toThrow(/without cross-subject substitution/i);
  });

  it('evaluates answers correctly after option shuffling, preserves explanations, persists bookmarks & retries, and isolates CCEE analytics', async () => {
    const attempt = await QuizService.createAttempt('mayur', {
      stage: 'ccee',
      subject: 'pki',
      topics: [],
      difficulty: 'mixed',
      questionCount: 4,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: true,
    });

    // Verify option shuffling preserves all 4 original IDs and explanations
    for (const item of attempt.items) {
      expect(new Set(item.displayOptions.map((o) => o.id))).toEqual(new Set(['A', 'B', 'C', 'D']));
      const keyOpt = item.displayOptions.find((o) => o.id === item.originalQuestion.correct_option_id);
      expect(keyOpt).toBeDefined();
      expect(item.originalQuestion.option_explanations[keyOpt!.id]).toBeTruthy();
    }

    // Answer Q0 right, Q1 wrong, Q2 right, Q3 wrong
    attempt.items[0].selectedOptionId = attempt.items[0].originalQuestion.correct_option_id;
    attempt.items[1].selectedOptionId = attempt.items[1].displayOptions.find(
      (o) => o.id !== attempt.items[1].originalQuestion.correct_option_id
    )!.id;
    attempt.items[2].selectedOptionId = attempt.items[2].originalQuestion.correct_option_id;
    attempt.items[3].selectedOptionId = attempt.items[3].displayOptions.find(
      (o) => o.id !== attempt.items[3].originalQuestion.correct_option_id
    )!.id;

    await questionRepository.saveAttempt('mayur', attempt);
    const submitted = await QuizService.submitAttempt('mayur', attempt.id);
    expect(submitted.score?.correctCount).toBe(2);
    expect(submitted.score?.incorrectCount).toBe(2);
    expect(submitted.score?.accuracyPct).toBe(50);

    // Bookmark persists
    await questionRepository.toggleBookmark('mayur', attempt.items[1].questionId);
    expect(await questionRepository.isBookmarked('mayur', attempt.items[1].questionId)).toBe(true);

    // Attempt-scoped retry contains strictly the 2 wrong questions from THIS attempt
    const retry = await QuizService.createRetryIncorrectAttempt('mayur', submitted);
    expect(retry.items.map((i) => i.questionId).sort()).toEqual(
      [attempt.items[1].questionId, attempt.items[3].questionId].sort()
    );

    // Answer retry Qs correctly to test improvement & repeat vs first-attempt accuracy
    for (const item of retry.items) {
      item.selectedOptionId = item.originalQuestion.correct_option_id;
    }
    await questionRepository.saveAttempt('mayur', retry);
    await QuizService.submitAttempt('mayur', retry.id);

    // Verify previously_correct filter works
    const prevCorrect = await questionRepository.getQuestions({
      profileId: 'mayur',
      stage: 'ccee',
      subject: 'pki',
      selection: 'previously_correct',
    });
    expect(prevCorrect).toHaveLength(4);

    // Verify CCEE analytics are strictly isolated from CMCE analytics
    const cceeStats = await AnalyticsService.getAnalytics('mayur', { stage: 'ccee' });
    const cmceStats = await AnalyticsService.getAnalytics('mayur', { stage: 'cmce' });

    expect(cceeStats.totalQuestions).toBe(1200);
    expect(cceeStats.distinctAttemptedQuestions).toBe(4);
    expect(cceeStats.firstAttemptAccuracyPct).toBe(50); // 2/4 first attempt
    expect(cceeStats.repeatAccuracyPct).toBe(100); // 2/2 retry
    expect(cceeStats.improvedFromIncorrectCount).toBe(2);
    expect(cceeStats.bookmarkedCount).toBe(1);
    expect(cceeStats.mastery.isConfirmedMastery).toBe(false);

    // CMCE analytics remain completely untouched by CCEE attempts
    expect(cmceStats.distinctAttemptedQuestions).toBe(0);
    expect(cmceStats.totalAnsweredEvents).toBe(0);
    expect(cmceStats.bookmarkedCount).toBe(0);

    // Verify mastery classifier refuses to declare mastery from a small 5-question 100% quiz
    const smallQuiz = assessMastery({ accuracyPct: 100, uniqueAttempted: 5, totalQuestions: 200 });
    expect(smallQuiz.isConfirmedMastery).toBe(false);
    expect(smallQuiz.isSufficientSample).toBe(false);
    expect(smallQuiz.displayLabel).toContain('Provisional');
  });
});
