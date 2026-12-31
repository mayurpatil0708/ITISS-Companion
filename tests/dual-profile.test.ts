import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  CANDIDATE_PROFILES,
  PROFILE_LIST,
  getBackupFilename,
  getPreferencesStorageKey,
  getStageStorageKey,
  isValidProfileId,
  validateProfileCredentials,
} from '../src/config/profiles.config';
import { questionRepository, IndexedDBRepository } from '../src/services/storage/indexeddb.repository';
import { QuizService } from '../src/services/quiz/quiz.service';
import { AnalyticsService } from '../src/services/analytics/analytics.service';
import { ProfileBackupSchema } from '../src/types';

const FINAL_BANKS_DIR = path.resolve(__dirname, '../public/question-banks/final');

function createLocalFetcher(): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const urlStr = String(input);
    const prefix = '/question-banks/final/';
    const fileName = urlStr.startsWith(prefix) ? urlStr.slice(prefix.length) : path.basename(urlStr);
    const fullPath = path.join(FINAL_BANKS_DIR, fileName);
    if (!fs.existsSync(fullPath)) {
      return new Response('Not found', { status: 404 });
    }
    return new Response(fs.readFileSync(fullPath, 'utf-8'), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}

describe('Dual Profile Configuration & Credential Verification', () => {
  it('defines strictly two fixed profiles (mayur and sakshi) with expected metadata', () => {
    expect(PROFILE_LIST).toHaveLength(2);
    expect(CANDIDATE_PROFILES.mayur.displayName).toBe('Mayur');
    expect(CANDIDATE_PROFILES.mayur.avatarInitials).toBe('M');
    expect(CANDIDATE_PROFILES.mayur.accentColorName).toBe('indigo');
    expect(CANDIDATE_PROFILES.sakshi.displayName).toBe('Sakshi');
    expect(CANDIDATE_PROFILES.sakshi.avatarInitials).toBe('S');
    expect(CANDIDATE_PROFILES.sakshi.accentColorName).toBe('rose');
    expect(isValidProfileId('mayur')).toBe(true);
    expect(isValidProfileId('sakshi')).toBe(true);
    expect(isValidProfileId('admin')).toBe(false);
    expect(getPreferencesStorageKey('mayur')).toBe('nexus_user_preferences_mayur');
    expect(getPreferencesStorageKey('sakshi')).toBe('nexus_user_preferences_sakshi');
    expect(getStageStorageKey('mayur')).toBe('itiss_selected_exam_stage_mayur');
    expect(getStageStorageKey('sakshi')).toBe('itiss_selected_exam_stage_sakshi');
    expect(getBackupFilename('mayur')).toBe('ITISS_Mayur_Study_Backup.json');
    expect(getBackupFilename('sakshi')).toBe('ITISS_Sakshi_Study_Backup.json');
  });

  it('accepts each profile password strictly for its own profile and rejects wrong/cross-profile passwords', () => {
    expect(validateProfileCredentials('mayur', '0708@mayur')).toBe(true);
    expect(validateProfileCredentials('sakshi', '0708@sakshi')).toBe(true);

    // Wrong passwords
    expect(validateProfileCredentials('mayur', 'wrong')).toBe(false);
    expect(validateProfileCredentials('sakshi', '')).toBe(false);

    // Cross-profile passwords MUST be rejected
    expect(validateProfileCredentials('mayur', '0708@sakshi')).toBe(false);
    expect(validateProfileCredentials('sakshi', '0708@mayur')).toBe(false);
  });
});

describe('Complete Profile Isolation (Shared Bank, Isolated Tracking)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await questionRepository.resetAllData({ confirmAllProfiles: true });
    await questionRepository.migrateBuiltInBanks({
      forceFetch: true,
      forceRefetch: true,
      baseUrl: '',
      fetcher: createLocalFetcher(),
    });
  });

  it('shares all 1,200 CCEE questions without duplication while isolating 100 NDC attempt stats (85% vs 0%)', async () => {
    const allQuestions = await questionRepository.getAllQuestions();
    const ndcQuestions = allQuestions.filter((q) => q.subject === 'ndc');
    const cceeQuestions = allQuestions.filter((q) =>
      ['ndc', 'compliance-audit', 'security-concepts', 'cyber-forensics', 'pki'].includes(q.subject)
    );
    expect(cceeQuestions).toHaveLength(1200);
    expect(new Set(cceeQuestions.map((q) => q.question_id)).size).toBe(1200);
    expect(ndcQuestions).toHaveLength(300);

    // Mayur attempts 100 NDC questions with 85 correct, 15 incorrect
    const mayurAttempt = await QuizService.createAttempt('mayur', {
      stage: 'ccee',
      subject: 'ndc',
      topics: [],
      difficulty: 'mixed',
      questionCount: 100,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    mayurAttempt.timeSpentSeconds = 1800;
    mayurAttempt.items.forEach((item, idx) => {
      item.selectedOptionId =
        idx < 85
          ? item.originalQuestion.correct_option_id
          : item.originalQuestion.options.find((o) => o.id !== item.originalQuestion.correct_option_id)!.id;
    });
    await questionRepository.saveAttempt('mayur', mayurAttempt);
    await QuizService.submitAttempt('mayur', mayurAttempt.id);

    const mayurStats = await AnalyticsService.getAnalytics('mayur', { stage: 'ccee' });
    const sakshiStats = await AnalyticsService.getAnalytics('sakshi', { stage: 'ccee' });

    expect(mayurStats.distinctAttemptedQuestions).toBe(100);
    expect(mayurStats.overallAccuracyPct).toBe(85);
    expect(mayurStats.totalStudyTimeSeconds).toBe(1800);
    expect(mayurStats.subjectBreakdown['ndc'].attemptedQuestions).toBe(100);
    expect(mayurStats.subjectBreakdown['ndc'].accuracyPct).toBe(85);

    // Sakshi MUST remain completely clean
    expect(sakshiStats.distinctAttemptedQuestions).toBe(0);
    expect(sakshiStats.totalAnsweredEvents).toBe(0);
    expect(sakshiStats.overallAccuracyPct).toBe(0);
    expect(sakshiStats.totalStudyTimeSeconds).toBe(0);
    expect(sakshiStats.totalAttempts).toBe(0);
    expect(sakshiStats.bookmarkedCount).toBe(0);

    // Sakshi attempts 10 NDC questions with 4 correct (40%) without affecting Mayur
    const sakshiAttempt = await QuizService.createAttempt('sakshi', {
      stage: 'ccee',
      subject: 'ndc',
      topics: [],
      difficulty: 'mixed',
      questionCount: 10,
      selection: 'all',
      mode: 'exam',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    sakshiAttempt.timeSpentSeconds = 300;
    sakshiAttempt.items.forEach((item, idx) => {
      item.selectedOptionId =
        idx < 4
          ? item.originalQuestion.correct_option_id
          : item.originalQuestion.options.find((o) => o.id !== item.originalQuestion.correct_option_id)!.id;
    });
    await questionRepository.saveAttempt('sakshi', sakshiAttempt);
    await QuizService.submitAttempt('sakshi', sakshiAttempt.id);

    const mayurAfter = await AnalyticsService.getAnalytics('mayur', { stage: 'ccee' });
    const sakshiAfter = await AnalyticsService.getAnalytics('sakshi', { stage: 'ccee' });
    expect(mayurAfter.distinctAttemptedQuestions).toBe(100);
    expect(mayurAfter.overallAccuracyPct).toBe(85);
    expect(sakshiAfter.distinctAttemptedQuestions).toBe(10);
    expect(sakshiAfter.overallAccuracyPct).toBe(40);
    expect(sakshiAfter.totalStudyTimeSeconds).toBe(300);

    // Revision queue isolation
    const mayurIncorrect = await questionRepository.getQuestions({
      profileId: 'mayur',
      stage: 'ccee',
      subject: 'ndc',
      selection: 'incorrect',
    });
    const sakshiIncorrect = await questionRepository.getQuestions({
      profileId: 'sakshi',
      stage: 'ccee',
      subject: 'ndc',
      selection: 'incorrect',
    });
    expect(mayurIncorrect).toHaveLength(15);
    expect(sakshiIncorrect).toHaveLength(6);
  });

  it('isolates bookmarks on the same question independently and preserves the other on removal', async () => {
    const sampleQ = (await questionRepository.getAllQuestions()).find((q) => q.subject === 'pki')!;
    const qId = sampleQ.question_id;

    await questionRepository.saveBookmark('mayur', {
      profileId: 'mayur',
      questionId: qId,
      bookmarkedAt: new Date().toISOString(),
      notes: 'Mayur personal note',
    });
    await questionRepository.saveBookmark('sakshi', {
      profileId: 'sakshi',
      questionId: qId,
      bookmarkedAt: new Date().toISOString(),
      notes: 'Sakshi personal note',
    });

    expect(await questionRepository.isBookmarked('mayur', qId)).toBe(true);
    expect(await questionRepository.isBookmarked('sakshi', qId)).toBe(true);
    expect((await questionRepository.getBookmarks('mayur'))[0].notes).toBe('Mayur personal note');
    expect((await questionRepository.getBookmarks('sakshi'))[0].notes).toBe('Sakshi personal note');

    // Removing Sakshi's bookmark leaves Mayur's bookmark and note untouched
    const sakshiNow = await questionRepository.toggleBookmark('sakshi', qId);
    expect(sakshiNow).toBe(false);
    expect(await questionRepository.isBookmarked('sakshi', qId)).toBe(false);
    expect(await questionRepository.isBookmarked('mayur', qId)).toBe(true);
    expect((await questionRepository.getBookmarks('mayur'))[0].notes).toBe('Mayur personal note');
  });

  it('enforces strict attempt ownership on reads, writes, deletes, and retries', async () => {
    const mayurQuiz = await QuizService.createAttempt('mayur', {
      stage: 'ccee',
      subject: 'cyber-forensics',
      topics: [],
      difficulty: 'mixed',
      questionCount: 3,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    mayurQuiz.items[0].selectedOptionId = mayurQuiz.items[0].originalQuestion.options.find(
      (o) => o.id !== mayurQuiz.items[0].originalQuestion.correct_option_id
    )!.id;
    await questionRepository.saveAttempt('mayur', mayurQuiz);

    // Sakshi cannot see, access, modify, delete, or retry Mayur's attempt
    expect(await questionRepository.getAttemptAccess('mayur', mayurQuiz.id)).toBe('owned');
    expect(await questionRepository.getAttemptAccess('sakshi', mayurQuiz.id)).toBe('forbidden');
    expect(await questionRepository.getAttemptById('sakshi', mayurQuiz.id)).toBeUndefined();
    expect((await questionRepository.getAllAttempts('sakshi')).length).toBe(0);
    await expect(questionRepository.saveAttempt('sakshi', mayurQuiz)).rejects.toThrow(/mismatch/i);
    await expect(questionRepository.deleteAttempt('sakshi', mayurQuiz.id)).rejects.toThrow(/another profile/i);
    await expect(QuizService.submitAttempt('sakshi', mayurQuiz.id)).rejects.toThrow(/not found/i);
    await expect(QuizService.createRetryIncorrectAttempt('sakshi', mayurQuiz)).rejects.toThrow(
      /different candidate profile/i
    );
  });

  it('isolates preferences and migrates legacy preferences exclusively to Mayur', () => {
    localStorage.setItem(
      'nexus_user_preferences',
      JSON.stringify({
        userName: 'Legacy Mayur',
        theme: 'light',
        practicePassingThreshold: 80,
        defaultTimerMinutes: 60,
        sidebarCollapsed: true,
        keyboardShortcutsEnabled: true,
        soundEnabled: true,
      })
    );

    const mayurPrefs = questionRepository.getPreferences('mayur');
    const sakshiPrefs = questionRepository.getPreferences('sakshi');

    expect(mayurPrefs.userName).toBe('Legacy Mayur');
    expect(mayurPrefs.theme).toBe('light');
    expect(mayurPrefs.practicePassingThreshold).toBe(80);
    expect(mayurPrefs.soundEnabled).toBe(true);

    // Sakshi NEVER inherits Mayur's legacy preferences (and defaults to silent)
    expect(sakshiPrefs.userName).toBe('Sakshi');
    expect(sakshiPrefs.theme).toBe('dark');
    expect(sakshiPrefs.practicePassingThreshold).toBe(70);
    expect(sakshiPrefs.soundEnabled).toBe(false);
  });

  it('resets one profile without affecting the other or shared banks', async () => {
    const mayurAttempt = await QuizService.createAttempt('mayur', {
      stage: 'ccee',
      subject: 'security-concepts',
      topics: [],
      difficulty: 'mixed',
      questionCount: 4,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    const sakshiAttempt = await QuizService.createAttempt('sakshi', {
      stage: 'ccee',
      subject: 'compliance-audit',
      topics: [],
      difficulty: 'mixed',
      questionCount: 4,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    await questionRepository.toggleBookmark('mayur', mayurAttempt.items[0].questionId);
    await questionRepository.toggleBookmark('sakshi', sakshiAttempt.items[0].questionId);
    questionRepository.savePreferences('mayur', { practicePassingThreshold: 85 });
    questionRepository.savePreferences('sakshi', { practicePassingThreshold: 60 });

    const countBeforeReset = (await questionRepository.getAllQuestions()).length;
    await questionRepository.resetProfileProgress('sakshi');

    // Sakshi cleared
    expect(await questionRepository.getAllAttempts('sakshi')).toHaveLength(0);
    expect(await questionRepository.getBookmarks('sakshi')).toHaveLength(0);
    expect(questionRepository.getPreferences('sakshi').practicePassingThreshold).toBe(70);

    // Mayur and shared bank intact
    expect(await questionRepository.getAllAttempts('mayur')).toHaveLength(1);
    expect(await questionRepository.getBookmarks('mayur')).toHaveLength(1);
    expect(questionRepository.getPreferences('mayur').practicePassingThreshold).toBe(85);
    expect((await questionRepository.getAllQuestions()).length).toBe(countBeforeReset);
    expect(countBeforeReset).toBe(8982 + 446);
  });

  it('exports/imports validated profile backups without passwords and rejects cross-profile restore', async () => {
    const attempt = await QuizService.createAttempt('mayur', {
      stage: 'ccee',
      subject: 'pki',
      topics: [],
      difficulty: 'mixed',
      questionCount: 2,
      selection: 'all',
      mode: 'practice',
      randomizeQuestions: false,
      randomizeOptions: false,
    });
    await questionRepository.toggleBookmark('mayur', attempt.items[0].questionId);
    questionRepository.savePreferences('mayur', { dailyQuestionTarget: 50, dailyMinutesTarget: 90 });

    const backup = await questionRepository.exportProfileBackup('mayur');
    const serialized = JSON.stringify(backup);

    expect(ProfileBackupSchema.safeParse(backup).success).toBe(true);
    expect(backup.profileId).toBe('mayur');
    expect(serialized).not.toContain('0708@mayur');
    expect(serialized).not.toContain('0708@sakshi');
    expect(serialized.toLowerCase()).not.toContain('"password"');

    // Reject importing Mayur's backup into Sakshi's profile
    await expect(questionRepository.importProfileBackup('sakshi', backup)).rejects.toThrow(
      /backup profile mismatch|cross-profile restore is blocked/i
    );

    // Reset Mayur and restore backup cleanly
    await questionRepository.resetProfileProgress('mayur');
    expect(await questionRepository.getAllAttempts('mayur')).toHaveLength(0);

    const res = await questionRepository.importProfileBackup('mayur', backup);
    expect(res.attemptsImported).toBe(1);
    expect(res.bookmarksImported).toBe(1);
    expect(await questionRepository.getAllAttempts('mayur')).toHaveLength(1);
    expect(await questionRepository.getBookmarks('mayur')).toHaveLength(1);
    expect(questionRepository.getPreferences('mayur').dailyQuestionTarget).toBe(50);
  });

  it('maintains separate in-memory instances consistently', async () => {
    const repo = new IndexedDBRepository();
    await repo.init();
    const q = (await repo.getAllQuestions())[0];
    await repo.toggleBookmark('mayur', q.question_id);
    expect(await repo.isBookmarked('mayur', q.question_id)).toBe(true);
    expect(await repo.isBookmarked('sakshi', q.question_id)).toBe(false);
  });
});
