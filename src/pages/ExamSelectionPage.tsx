import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  AlertCircle,
  BookOpen,
  Layers,
  GraduationCap,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useExamStage } from '@/context/ExamStageContext';
import { useApp } from '@/context/AppContext';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { QuizService } from '@/services/quiz/quiz.service';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  getSubjectConfig,
  getSubjectShortTitle,
} from '@/data/subject-registry';
import { AttemptRecord, ExamStage, PracticeModeId, StudyPlanTask, Subject } from '@/types';
import { formatStudyTime } from '@/utils/format';
import { formatFullDate, getDaysUntil, getTodayKey } from '@/utils/dates';
import { DEFAULT_STUDY_PLAN_CONFIG, generateWeeklySchedule, SubjectPlanInput } from '@/services/learning/planner.engine';

interface PriorityAction {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  badge: string;
  variant: 'primary' | 'warning' | 'error' | 'cyan';
  onAction: () => void;
}

export const ExamSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { setStage } = useExamStage();
  const {
    profileId,
    profile,
    preferences,
    updatePreferences,
    profileMeta,
    isInitialized,
    isCmceLoaded,
    isLoadingCmce,
    loadCmceBanks,
  } = useApp();

  const preferredTrack: ExamStage = preferences.preferredTrack || 'ccee';
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);
  const [todayTasks, setTodayTasks] = useState<StudyPlanTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const launchLock = useRef(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const currentProfileId = profileId;
    setIsLoading(true);
    setLoadError(false);
    setAnalytics(null);
    setTodayTasks([]);
    Promise.all([
      questionRepository.getAllAttempts(currentProfileId),
      AnalyticsService.getAnalytics(currentProfileId, { stage: preferredTrack }),
      questionRepository.getStudyPlanTasks(currentProfileId),
    ])
      .then(async ([rows, stats, tasks]) => {
        if (!active) return;
        setAttempts(rows);
        setAnalytics(stats);
        const todayKey = getTodayKey();
        const existingToday = tasks.filter((t) => t.date === todayKey);
        if (existingToday.length > 0) {
          setTodayTasks(existingToday);
        } else {
          // Auto-preview a real-data daily plan without fabricating progress
          const subjIds = preferredTrack === 'ccee' ? CCEE_SUBJECT_IDS : CMCE_PRIMARY_SUBJECT_IDS;
          const weightBySubj: Record<string, number> = {
            'security-concepts': 40,
            ndc: 30,
            pki: 20,
            'cyber-forensics': 20,
            'compliance-audit': 10,
          };
          const planInputs: SubjectPlanInput[] = subjIds.map((id) => {
            const st = stats.subjectBreakdown[id];
            return {
              subject: id,
              totalQuestions: st?.totalQuestions ?? 0,
              unseenQuestions: st?.remainingQuestions ?? 0,
              dueRevisions: st?.dueRevisionCount ?? 0,
              incorrectQuestions: st?.weakTopicNames?.length ?? 0,
              masteryPct: st?.evidenceMastery?.scorePct ?? null,
              weight: weightBySubj[id] || 20,
            };
          });
          const generated = generateWeeklySchedule({
            profileId: currentProfileId,
            config: {
              ...DEFAULT_STUDY_PLAN_CONFIG,
              ...(preferences.studyPlanConfig || {}),
              examDate: preferences.examDate,
              weekdayStudyMinutes: preferences.weekdayStudyMinutes ?? 120,
              weekendStudyMinutes: preferences.weekendStudyMinutes ?? 240,
              preferredDailyQuestionTarget: preferences.dailyQuestionTarget ?? 30,
            },
            subjects: planInputs,
            existingTasks: [],
            recordedAvgSecondsPerQuestion: stats.averageResponseTimeSeconds || 60,
            startDateKey: todayKey,
            days: 1,
          });
          setTodayTasks(generated);
        }
      })
      .catch((error) => {
        console.error(error);
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId, preferredTrack, isInitialized, isCmceLoaded, preferences.examDate, preferences.dailyQuestionTarget, preferences.weekdayStudyMinutes, preferences.weekendStudyMinutes, preferences.studyPlanConfig, refreshKey]);

  const unfinished = attempts.find((row) => !row.isCompleted);
  const unfinishedExam = attempts.find((row) => !row.isCompleted && row.mode === 'exam');
  const unfinishedPractice = attempts.find((row) => !row.isCompleted && row.mode === 'practice');
  const daysLeft = getDaysUntil(preferences.examDate);

  const launchAdaptive = async (subject: Subject | 'all' = 'all', practiceModeId: PracticeModeId = 'adaptive', count = 20, topics: string[] = []) => {
    if (launchLock.current) return;
    launchLock.current = true;
    setLaunchError(null);
    setIsLaunching(true);
    try {
      const attempt = await QuizService.createAttempt(profileId, {
        stage: preferredTrack,
        subject,
        topics,
        difficulty: 'mixed',
        questionCount: count,
        selection: practiceModeId === 'unseen' ? 'unseen' : practiceModeId === 'mistake_marathon' ? 'incorrect' : practiceModeId === 'due_revision' ? 'due_revision' : 'all',
        practiceModeId,
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: preferences.defaultShuffleOptions ?? false,
      });
      setStage(preferredTrack);
      navigate(`/quiz/${attempt.id}`);
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      launchLock.current = false;
      setIsLaunching(false);
    }
  };

  // Real data-driven priority actions (zero fabricated recommendations!)
  const priorityActions = useMemo<PriorityAction[]>(() => {
    if (!analytics) return [];
    const actions: PriorityAction[] = [];

    if (analytics.overdueRevisionCount > 0) {
      actions.push({
        id: 'overdue-srs',
        title: `Clear ${analytics.overdueRevisionCount} overdue revision(s)`,
        subtitle: 'Scheduled spaced-repetition items waiting past their due date.',
        cta: 'Start Revision',
        badge: 'Overdue',
        variant: 'error',
        onAction: () => navigate('/revision'),
      });
    } else if (analytics.dueRevisionCount > 0) {
      actions.push({
        id: 'due-srs',
        title: `Review ${analytics.dueRevisionCount} item(s) due today`,
        subtitle: 'Short retention check keeps mastered concepts durable.',
        cta: 'Review Now',
        badge: 'Due Today',
        variant: 'warning',
        onAction: () => void launchAdaptive('all', 'due_revision', Math.min(20, analytics.dueRevisionCount)),
      });
    }

    if (analytics.weakTopics.length > 0) {
      const topWeak = analytics.weakTopics[0];
      actions.push({
        id: 'weak-topic',
        title: `Revise ${topWeak.topic}`,
        subtitle: `${getSubjectShortTitle(topWeak.subject)} · ${topWeak.accuracyPct}% accuracy across ${topWeak.attempted} attempts.`,
        cta: 'Drill Topic',
        badge: 'Weak Topic',
        variant: 'warning',
        onAction: () => void launchAdaptive(topWeak.subject, 'weakness_killer', 15, [topWeak.topic]),
      });
    }

    if (analytics.uniqueIncorrectLatest > 0) {
      actions.push({
        id: 'mistakes',
        title: `Review ${analytics.uniqueIncorrectLatest} unresolved mistake(s)`,
        subtitle: 'Revisit explanations and classify root causes in Error Notebook.',
        cta: 'Open Notebook',
        badge: 'Mistakes',
        variant: 'error',
        onAction: () => navigate('/error-notebook'),
      });
    }

    const activeSubjectIds = preferredTrack === 'ccee' ? CCEE_SUBJECT_IDS : CMCE_PRIMARY_SUBJECT_IDS;
    const leastCovered = activeSubjectIds
      .map((id) => analytics.subjectBreakdown[id])
      .filter((s) => s && s.remainingQuestions > 0)
      .sort((a, b) => a.coveragePct - b.coveragePct)[0];

    if (leastCovered) {
      actions.push({
        id: 'unseen-subject',
        title: `Complete ${Math.min(20, leastCovered.remainingQuestions)} unseen ${getSubjectShortTitle(leastCovered.subject)} questions`,
        subtitle: `${leastCovered.remainingQuestions} remaining · ${leastCovered.coveragePct}% bank coverage so far.`,
        cta: 'Start Unseen',
        badge: 'New Coverage',
        variant: 'cyan',
        onAction: () => void launchAdaptive(leastCovered.subject, 'unseen', Math.min(20, leastCovered.remainingQuestions)),
      });
    }

    if (preferredTrack === 'ccee' && analytics.mockAttempts.length === 0) {
      actions.push({
        id: 'first-mock',
        title: 'Attempt your first timed ITISS05 mock',
        subtitle: '30 NDC + 10 Compliance Audit MCQs to establish your pacing baseline.',
        cta: 'Open Mocks',
        badge: 'Baseline Mock',
        variant: 'primary',
        onAction: () => {
          setStage('ccee');
          navigate('/ccee/exam');
        },
      });
    }

    return actions.slice(0, 4);
  }, [analytics, preferredTrack]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const dailyTarget = preferences.dailyQuestionTarget ?? 30;
  const todayAnswered = analytics?.todayAnsweredCount ?? 0;
  const dailyPct = Math.min(100, Math.round((todayAnswered / Math.max(1, dailyTarget)) * 100));
  const trackSubjects = preferredTrack === 'ccee' ? CCEE_SUBJECT_IDS : CMCE_PRIMARY_SUBJECT_IDS;

  return (
    <div className="space-y-5 animate-fadeIn pb-12">
      {/* A. Compact Personalized Header */}
      <section className="nexus-welcome border border-nexus-border p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-base font-bold shrink-0 ${profile.avatarBgClass}`}
              aria-hidden="true"
            >
              {profile.avatarInitials}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-nexus-text-muted">
                <span>{formatFullDate(getTodayKey())}</span>
                {daysLeft !== null && daysLeft >= 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-nexus-accent/10 text-nexus-accent border border-nexus-accent/25 font-semibold">
                    <CalendarDays className="w-3 h-3" />
                    {daysLeft === 0 ? 'Exam Day' : `${daysLeft}d to ${preferredTrack.toUpperCase()}`}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-nexus-text">
                {greeting}, <span className={profile.textAccentClass}>{profile.displayName}</span>
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-nexus-text-secondary">
                <span>
                  Today: <strong className="font-mono text-nexus-text">{isLoading ? "…" : `${todayAnswered}/${dailyTarget}`}</strong> questions
                </span>
                <span>·</span>
                <span>
                  Mastery:{' '}
                  <strong className="text-nexus-text">
                    {analytics?.evidenceMastery.scorePct !== null && analytics?.evidenceMastery.scorePct !== undefined
                      ? `${analytics.evidenceMastery.label} (${analytics.evidenceMastery.scorePct}%)`
                      : 'Not assessed'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Track Switcher */}
            <div className="inline-flex p-1 rounded-full bg-nexus-bg-secondary border border-nexus-border" role="group" aria-label="Preferred preparation track">
              {(['ccee', 'cmce'] as const).map((tr) => (
                <button
                  key={tr}
                  type="button"
                  aria-pressed={preferredTrack === tr}
                  disabled={isLaunching}
                  onClick={() => {
                    updatePreferences({ preferredTrack: tr });
                    setStage(tr);
                    if (tr === 'cmce' && !isCmceLoaded) {
                      void loadCmceBanks();
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    preferredTrack === tr
                      ? 'bg-nexus-accent text-white dark:text-[#101316]'
                      : 'text-nexus-text-secondary hover:text-nexus-text'
                  }`}
                >
                  {tr.toUpperCase()}
                </button>
              ))}
            </div>

            {unfinished ? (
              <Button
                size="md"
                variant="primary"
                icon={<Play className="w-4 h-4 fill-current" />}
                onClick={() => navigate(`/quiz/${unfinished.id}`)}
              >
                {unfinished.mode === 'exam' ? 'Resume Exam' : 'Continue Studying'}
              </Button>
            ) : (
              <Button
                size="md"
                variant="primary"
                isLoading={isLaunching || isLoading || isLoadingCmce}
                disabled={isLoading || isLaunching || loadError || (preferredTrack === 'cmce' && !isCmceLoaded)}
                icon={<Sparkles className="w-4 h-4" />}
                onClick={() => void launchAdaptive('all', 'adaptive', 20)}
              >
                {isLoading || isLoadingCmce ? 'Loading questions…' : 'Start 20-question practice'}
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="nexus-learning-path" aria-label="Choose what to study">
        {[
          { to: `/${preferredTrack}/topics`, icon: BookOpen, title: 'Learn a topic', description: 'Browse the syllabus and pick a concept.' },
          { to: `/${preferredTrack}/practice`, icon: Target, title: 'Practice MCQs', description: 'Choose a subject and answer with feedback.' },
          { to: '/revision', icon: RotateCcw, title: 'Review mistakes', description: 'Revisit incorrect answers and due reviews.' },
        ].map(({ to, icon: Icon, title, description }) => (
          <Link key={to} to={to} className="nexus-path-option">
            <span className="nexus-path-icon"><Icon size={22} aria-hidden="true" /></span>
            <span className="min-w-0"><strong>{title}</strong><small>{description}</small></span>
            <ArrowRight size={17} className="shrink-0 text-nexus-accent" aria-hidden="true" />
          </Link>
        ))}
      </section>

      {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-nexus-error/40 bg-nexus-error/10">
        <p className="text-sm text-nexus-error">Study statistics could not be loaded. Your progress has not been changed.</p>
        <Button variant="outline" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>Retry</Button>
      </div>}

      {launchError && (
        <div role="alert" className="p-3 rounded-xl border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{launchError}</span>
        </div>
      )}

      {/* B. Compact Quick Statistics */}
      <section aria-label="Study statistics" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 nexus-stat-grid">
        <Card padding="sm" className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-nexus-text-muted">
            <span>Questions tried</span>
            <Target className="w-3.5 h-3.5 text-nexus-accent" />
          </div>
          <div className="text-lg font-bold font-mono text-nexus-text">
            {analytics ? analytics.distinctAttemptedQuestions.toLocaleString() : '—'}
          </div>
          <div className="text-[10px] text-nexus-text-muted font-mono">
            {analytics ? `${analytics.remainingQuestions.toLocaleString()} left` : ''}
          </div>
        </Card>

        <Card padding="sm" className="space-y-1">
          <div className="text-[11px] text-nexus-text-muted">First-try accuracy</div>
          <div className="text-lg font-bold font-mono text-nexus-accent">
            {analytics && analytics.totalAnsweredEvents > 0 ? `${analytics.firstAttemptAccuracyPct}%` : '—'}
          </div>
          <div className="text-[10px] text-nexus-text-muted">
            {analytics && analytics.totalAnsweredEvents > 0 ? `Overall: ${analytics.overallAccuracyPct}%` : 'Not assessed'}
          </div>
        </Card>

        <Card padding="sm" className="space-y-1">
          <div className="text-[11px] text-nexus-text-muted">Correct / incorrect</div>
          <div className="text-lg font-bold font-mono">
            <span className="text-nexus-success">{analytics?.totalCorrectEvents ?? 0}</span>
            <span className="text-nexus-text-muted mx-1">/</span>
            <span className="text-nexus-error">{analytics?.totalIncorrectEvents ?? 0}</span>
          </div>
          <div className="text-[10px] text-nexus-text-muted font-mono">
            {analytics?.dueRevisionCount ?? 0} due SRS
          </div>
        </Card>

        <Card padding="sm" className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-nexus-text-muted">
            <span>Study Time</span>
            <Clock3 className="w-3.5 h-3.5 text-nexus-accent" />
          </div>
          <div className="text-lg font-bold font-mono text-nexus-text">
            {formatStudyTime(analytics?.totalStudyTimeSeconds ?? 0)}
          </div>
          <div className="text-[10px] text-nexus-text-muted">
            Today: {formatStudyTime(analytics?.todayStudyTimeSeconds ?? 0)}
          </div>
        </Card>

        <Card padding="sm" className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-nexus-text-muted">
            <span>Streak</span>
            <Flame className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-lg font-bold font-mono text-nexus-text">
            {analytics?.studyStreakDays ?? 0}d
          </div>
          <div className="text-[10px] text-nexus-text-muted font-mono">
            Best: {analytics?.longestStreakDays ?? 0}d
          </div>
        </Card>

        <Card padding="sm" className="space-y-1">
          <div className="text-[11px] text-nexus-text-muted">Daily Target</div>
          <div className="text-lg font-bold font-mono text-nexus-text">{dailyPct}%</div>
          <div className="h-1.5 w-full rounded-full bg-nexus-bg-secondary overflow-hidden">
            <div className="h-full bg-nexus-accent transition-all" style={{ width: `${dailyPct}%` }} />
          </div>
        </Card>
      </section>

      {/* F. Subject Overview (compact, visible without heavy scrolling!) */}
      <section aria-labelledby="subjects-overview-heading" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 id="subjects-overview-heading" className="text-sm font-bold text-nexus-text uppercase tracking-wider">
            Choose a {preferredTrack.toUpperCase()} subject
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <Link to={`/${preferredTrack}/exam`} onClick={() => setStage(preferredTrack)} className="text-nexus-text-secondary hover:text-nexus-accent">
              Mock Papers
            </Link>
            {preferredTrack === 'ccee' && (
              <Link to="/ccee/readiness" className="text-nexus-accent font-medium hover:underline">
                Exam Readiness →
              </Link>
            )}
          </div>
        </div>

        {preferredTrack === 'cmce' && !isCmceLoaded && (
          <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-nexus-accent">
            <div className="text-xs text-nexus-text-secondary">
              <strong className="text-nexus-text block">CMCE question bank is loaded on demand (~48 MB, 7,782 MCQs)</strong>
              Click below to download and cache CMCE locally. Your CCEE bank stays fast and ready immediately.
            </div>
            <Button
              size="sm"
              variant="primary"
              isLoading={isLoadingCmce}
              onClick={() => void loadCmceBanks()}
            >
              {isLoadingCmce ? 'Loading CMCE…' : 'Load CMCE Bank (7,782 Qs)'}
            </Button>
          </Card>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 ${preferredTrack === 'ccee' ? 'xl:grid-cols-3' : 'xl:grid-cols-4'} gap-3`}>
          {trackSubjects.map((subId) => {
            const cfg = getSubjectConfig(subId);
            const st = analytics?.subjectBreakdown[subId];
            const totalQ = st?.totalQuestions ?? 0;
            const attempted = st?.attemptedQuestions ?? 0;
            const remaining = st?.remainingQuestions ?? totalQ;
            const cov = st?.coveragePct ?? 0;
            const mastery = st?.evidenceMastery;
            const weakCount = st?.weakTopicNames?.length ?? 0;
            const dueCount = st?.dueRevisionCount ?? 0;

            return (
              <Card
                key={subId}
                padding="sm"
                className={`flex flex-col justify-between gap-3 border-t-2 ${cfg?.borderTopClass || 'border-t-nexus-accent'}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-bold text-nexus-text">{cfg?.shortTitle || subId}</span>
                    {cfg?.paperCode && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-nexus-elevated border border-nexus-border text-nexus-text-muted">
                        {cfg.paperCode}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-nexus-text-secondary font-mono">
                      <span>{isLoading ? 'Loading…' : `${attempted}/${totalQ}`}</span>
                      <span>{isLoading ? '—' : `${cov}%`}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-nexus-bg-secondary overflow-hidden">
                      <div
                        className={`h-full bg-nexus-accent transition-all ${isLoading ? 'w-1/3 animate-pulse opacity-60' : ''}`}
                        style={isLoading ? undefined : { width: `${cov}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-nexus-text-muted">
                      {isLoading ? 'Syncing bank…' : st && st.totalAnswerEvents > 0 ? `${st.accuracyPct}% acc` : 'Not assessed'}
                    </span>
                    <Badge variant={mastery?.badgeVariant || 'default'} size="sm">
                      {isLoading ? 'Loading' : mastery?.label || 'Not assessed'}
                    </Badge>
                  </div>

                  <div className="text-[10px] text-nexus-text-muted flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>{isLoading ? 'Preparing questions…' : `${remaining} left`}</span>
                    {!isLoading && weakCount > 0 && <span className="text-nexus-warning">{weakCount} weak</span>}
                    {!isLoading && dueCount > 0 && <span className="text-nexus-accent">{dueCount} due</span>}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                   className="w-full justify-center !py-2"
                   disabled={isLoading || isLaunching || totalQ === 0}
                   onClick={() => void launchAdaptive(subId, 'adaptive', Math.min(20, Math.max(1, remaining || totalQ)))}
                 >
                   Practice <ArrowRight className="w-3 h-3" />
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      {/* C + D + E Split Grid: Today's Study Plan | Priority Actions & Continue Learning */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* C. Today's Study Plan */}
        <Card padding="md" className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-nexus-text flex items-center gap-2">
                <Calendar className="w-4 h-4 text-nexus-accent" />
                Today&apos;s Study Plan
              </h2>
              <p className="text-[11px] text-nexus-text-muted">
                Generated from your real coverage, mistakes, and due revisions
              </p>
            </div>
            <Link to="/planner" className="text-xs font-semibold text-nexus-accent hover:underline">
              Full Planner →
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-2 py-2">
              <div className="h-12 rounded-xl bg-nexus-elevated animate-pulse" />
              <div className="h-12 rounded-xl bg-nexus-elevated animate-pulse" />
            </div>
          ) : todayTasks.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-nexus-border rounded-xl text-xs text-nexus-text-muted">
              No scheduled sessions for today. Configure your hours in the Study Planner or launch an adaptive practice session.
            </div>
          ) : (
            <div className="divide-y divide-nexus-border/40">
              {todayTasks.slice(0, 5).map((task) => (
                <div key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-2.5">
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        task.status === 'completed' ? 'text-nexus-success' : 'text-nexus-text-muted/50'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${task.status === 'completed' ? 'line-through text-nexus-text-muted' : 'text-nexus-text'}`}>
                        {task.title}
                      </div>
                      <div className="text-[11px] text-nexus-text-muted font-mono">
                        {task.questionCount} Qs · ~{task.estimatedMinutes} min
                      </div>
                    </div>
                  </div>
                  {task.status !== 'completed' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isLaunching || isLoading}
                      onClick={() => {
                        if (task.kind === 'mock_exam') {
                          setStage(preferredTrack);
                          navigate(`/${preferredTrack}/exam`);
                        } else if (task.kind === 'revision') {
                          void launchAdaptive(task.subject || 'all', 'due_revision', task.questionCount);
                        } else if (task.kind === 'mistakes') {
                          void launchAdaptive(task.subject || 'all', 'mistake_marathon', task.questionCount);
                        } else if (task.kind === 'weak_topic') {
                          void launchAdaptive(task.subject || 'all', 'weakness_killer', task.questionCount);
                        } else {
                          void launchAdaptive(task.subject || 'all', 'unseen', task.questionCount);
                        }
                      }}
                    >
                      Start
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* E. Priority Actions + D. Continue Learning */}
        <div className="lg:col-span-5 space-y-4">
          <Card padding="md" className="space-y-3">
            <h2 className="text-sm font-bold text-nexus-text">Priority Actions</h2>
            {priorityActions.length === 0 ? (
              <p className="text-xs text-nexus-text-muted">Start a practice session to generate tailored next actions.</p>
            ) : (
              <div className="space-y-2">
                {priorityActions.map((act) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl bg-nexus-elevated/50 border border-nexus-border flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={act.variant} size="sm">{act.badge}</Badge>
                        <span className="text-xs font-semibold text-nexus-text truncate">{act.title}</span>
                      </div>
                      <p className="text-[11px] text-nexus-text-muted mt-0.5 line-clamp-1">{act.subtitle}</p>
                    </div>
                    <Button size="sm" variant="ghost" className="shrink-0" disabled={isLaunching || isLoading} onClick={act.onAction}>
                      {act.cta}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="md" className="space-y-2.5">
            <h2 className="text-sm font-bold text-nexus-text">Continue Learning</h2>
            <div className="space-y-2 text-xs">
              {unfinishedPractice && (
                <Link
                  to={`/quiz/${unfinishedPractice.id}`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-nexus-elevated/50 border border-nexus-border hover:border-nexus-accent/40 transition-colors"
                >
                  <span className="truncate font-medium text-nexus-text">Practice: {unfinishedPractice.title}</span>
                  <Badge variant="cyan" size="sm">Resume</Badge>
                </Link>
              )}
              {unfinishedExam && (
                <Link
                  to={`/quiz/${unfinishedExam.id}`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-nexus-elevated/50 border border-nexus-border hover:border-nexus-accent/40 transition-colors"
                >
                  <span className="truncate font-medium text-nexus-text">Exam: {unfinishedExam.title}</span>
                  <Badge variant="warning" size="sm">Resume</Badge>
                </Link>
              )}
              {profileMeta.lastVisitedTopic && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-nexus-bg-secondary border border-nexus-border/60">
                  <span className="truncate text-nexus-text-secondary">
                    Last topic: <strong className="text-nexus-text">{profileMeta.lastVisitedTopic}</strong>
                  </span>
                  <Link to={`/${preferredTrack}/topics`} className="text-nexus-accent hover:underline shrink-0">
                    Explore
                  </Link>
                </div>
              )}
              {!unfinishedPractice && !unfinishedExam && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link to={`/${preferredTrack}/practice`} className="flex items-center gap-1.5 p-2 rounded-lg bg-nexus-elevated/40 border border-nexus-border hover:border-nexus-accent/40 text-nexus-text-secondary hover:text-nexus-text">
                    <BookOpen className="w-3.5 h-3.5 text-nexus-accent" /> Custom Practice
                  </Link>
                  <Link to="/revision" className="flex items-center gap-1.5 p-2 rounded-lg bg-nexus-elevated/40 border border-nexus-border hover:border-nexus-accent/40 text-nexus-text-secondary hover:text-nexus-text">
                    <RotateCcw className="w-3.5 h-3.5 text-nexus-accent" /> Revision Center
                  </Link>
                  <Link to={`/${preferredTrack}/exam`} className="flex items-center gap-1.5 p-2 rounded-lg bg-nexus-elevated/40 border border-nexus-border hover:border-nexus-accent/40 text-nexus-text-secondary hover:text-nexus-text">
                    <GraduationCap className="w-3.5 h-3.5 text-nexus-accent" /> Mock Papers
                  </Link>
                  <Link to="/notes" className="flex items-center gap-1.5 p-2 rounded-lg bg-nexus-elevated/40 border border-nexus-border hover:border-nexus-accent/40 text-nexus-text-secondary hover:text-nexus-text">
                    <Layers className="w-3.5 h-3.5 text-nexus-accent" /> Notes Library
                  </Link>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
