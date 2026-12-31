import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Flame, ShieldCheck, Clock, Award, CheckCircle2, Calendar } from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { getSubjectConfig, getSubjectShortTitle, getSubjectStage } from '@/data/subject-registry';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';
import { ExamStage } from '@/types';
import { formatStudyTime } from '@/utils/format';
import { addDaysToDateKey, formatShortDate, getTodayKey } from '@/utils/dates';

type DatePreset = 'today' | '7d' | '14d' | '30d' | 'all' | 'custom';

export const AnalyticsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { stage: routeStage } = useParams<{ stage?: string }>();
  const { profileId, profile, preferences } = useApp();
  const { theme } = useTheme();

  const initialStage: ExamStage | 'all' =
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all';

  const [stageTab, setStageTab] = useState<ExamStage | 'all'>(initialStage);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customFrom, setCustomFrom] = useState<string>(addDaysToDateKey(getTodayKey(), -30));
  const [customTo, setCustomTo] = useState<string>(getTodayKey());
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const isCalendarFocus = location.pathname.endsWith('/calendar');
  const isMockFocus = location.pathname.endsWith('/mock-history');

  useEffect(() => {
    setStageTab(initialStage);
  }, [initialStage]);

  const dateBounds = useMemo(() => {
    const today = getTodayKey();
    if (datePreset === 'today') return { dateFrom: today, dateTo: today };
    if (datePreset === '7d') return { dateFrom: addDaysToDateKey(today, -6), dateTo: today };
    if (datePreset === '14d') return { dateFrom: addDaysToDateKey(today, -13), dateTo: today };
    if (datePreset === '30d') return { dateFrom: addDaysToDateKey(today, -29), dateTo: today };
    if (datePreset === 'custom') return { dateFrom: customFrom || undefined, dateTo: customTo || undefined };
    return {};
  }, [datePreset, customFrom, customTo]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true); setLoadError(false);
    AnalyticsService.getAnalytics(profileId, { stage: stageTab, ...dateBounds })
      .then((stats) => {
        if (isMounted) setAnalytics(stats);
      })
      .catch(() => { if (isMounted) setLoadError(true); })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [profileId, stageTab, dateBounds, reloadKey]);

  // Theme-aware chart styling
  const gridStroke = theme === 'dark' ? '#2B3640' : '#D9DCD7';
  const tickColor = theme === 'dark' ? '#A1ADB4' : '#58665E';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1B2228' : '#FCFBF8',
    borderColor: theme === 'dark' ? 'rgba(218,232,238,0.18)' : 'rgba(32,39,35,0.15)',
    borderRadius: '10px',
    fontSize: '12px',
    color: theme === 'dark' ? '#F1F5F7' : '#202723',
  };

  if (loadError) return <StudyLoadError retry={() => setReloadKey(k => k + 1)} />;
  if (isLoading || !analytics) return <StudyLoading label="Computing analytics…" />;

  const hasAttempts = analytics.totalAnsweredEvents > 0;
  const subjectRows = Object.values(analytics.subjectBreakdown).filter((s) => s.totalQuestions > 0);
  const subjectChartData = subjectRows.map((s) => ({
    name: getSubjectShortTitle(s.subject),
    accuracy: s.totalAnswerEvents > 0 ? s.accuracyPct : 0,
    assessed: s.totalAnswerEvents > 0,
    fill: getSubjectConfig(s.subject)?.chartColor || '#6366f1',
  }));

  const difficultyChartData = [
    { difficulty: 'Foundational', accuracy: analytics.difficultyBreakdown.foundational.accuracyPct, attempted: analytics.difficultyBreakdown.foundational.attempted },
    { difficulty: 'Intermediate', accuracy: analytics.difficultyBreakdown.intermediate.accuracyPct, attempted: analytics.difficultyBreakdown.intermediate.attempted },
    { difficulty: 'Advanced', accuracy: analytics.difficultyBreakdown.advanced.accuracyPct, attempted: analytics.difficultyBreakdown.advanced.attempted },
  ];

  const donutData = [
    { name: 'Correct (Latest)', value: analytics.uniqueCorrectLatest, color: '#10b981' },
    { name: 'Incorrect / Review', value: analytics.uniqueIncorrectLatest, color: '#ef4444' },
    { name: 'Unattempted', value: analytics.remainingQuestions, color: theme === 'dark' ? '#475569' : '#cbd5e1' },
  ];

  const cm = analytics.confidenceMatrix;
  const hasConfidence =
    cm.confidentCorrect + cm.confidentIncorrect + cm.unsureCorrect + cm.unsureIncorrect + cm.guessedCorrect + cm.guessedIncorrect > 0;

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">
            {isCalendarFocus ? 'Study calendar' : isMockFocus ? 'Mock history' : `${profile.displayName}'s analytics`}
          </h1>
          <p className="workspace-description">
            Evidence-based accuracy, mastery, confidence calibration, retention, and study consistency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-full bg-nexus-surface border border-nexus-border">
            {([
              { id: 'all', label: 'Combined' },
              { id: 'ccee', label: 'CCEE' },
              { id: 'cmce', label: 'CMCE' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStageTab(tab.id)}
                className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  stageTab === tab.id ? 'bg-nexus-accent text-white dark:text-[#101316]' : 'text-nexus-text-secondary hover:text-nexus-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1"><h2 className="text-base font-semibold text-nexus-text">What to study next</h2><p className="text-sm text-nexus-text-secondary">{!hasAttempts ? 'Start a practice session to establish your baseline.' : analytics.uniqueIncorrectLatest > 0 ? `Review ${analytics.uniqueIncorrectLatest} latest missed questions before adding more new material.` : analytics.remainingQuestions > 0 ? `Explore ${analytics.remainingQuestions} remaining unattempted questions.` : 'Maintain your knowledge with delayed revision and a mock exam.'}</p></div>
        <Button variant="outline" onClick={() => navigate(hasAttempts && analytics.uniqueIncorrectLatest > 0 ? (stageTab === 'all' ? '/review' : '/' + stageTab + '/review') : stageTab === 'all' ? '/practice' : '/' + stageTab + '/practice')}>{hasAttempts && analytics.uniqueIncorrectLatest > 0 ? 'Review mistakes' : 'Practice'}</Button>
      </Card>
      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {([
          { id: 'today', label: 'Today' },
          { id: '7d', label: 'Last 7d' },
          { id: '14d', label: 'Last 14d' },
          { id: '30d', label: 'Last 30d' },
          { id: 'all', label: 'All Time' },
          { id: 'custom', label: 'Custom' },
        ] as const).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setDatePreset(p.id)}
            className={`px-3 py-1 rounded-full border font-medium transition-colors ${
              datePreset === p.id
                ? 'border-nexus-accent bg-nexus-accent/15 text-nexus-accent'
                : 'border-nexus-border bg-nexus-surface text-nexus-text-secondary hover:text-nexus-text'
            }`}
          >
            {p.label}
          </button>
        ))}
        {datePreset === 'custom' && (
          <div className="flex items-center gap-1.5 ml-1">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-lg bg-nexus-surface border border-nexus-border px-2 py-1 text-xs text-nexus-text" />
            <span className="text-nexus-text-muted">to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-lg bg-nexus-surface border border-nexus-border px-2 py-1 text-xs text-nexus-text" />
          </div>
        )}
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted block">Overall / 1st-Attempt</span>
          <div className="text-xl font-bold font-mono text-nexus-accent mt-1">
            {hasAttempts ? `${analytics.overallAccuracyPct}%` : 'Not assessed'}
          </div>
          <div className="text-[10px] text-nexus-text-muted mt-0.5">
            {hasAttempts ? `1st: ${analytics.firstAttemptAccuracyPct}% · Repeat: ${analytics.repeatAccuracyPct}%` : 'Attempt questions to compute'}
          </div>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted block">Unique Coverage</span>
          <div className="text-xl font-bold font-mono text-nexus-text mt-1">
            {analytics.distinctAttemptedQuestions} / {analytics.totalQuestions.toLocaleString()}
          </div>
          <div className="text-[10px] text-nexus-text-muted mt-0.5">
            {analytics.totalQuestions > 0 ? Math.round((analytics.distinctAttemptedQuestions / analytics.totalQuestions) * 100) : 0}% · {analytics.remainingQuestions.toLocaleString()} left
          </div>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted block">Study Streak</span>
          <div className="text-xl font-bold font-mono text-amber-500 mt-1 flex items-center gap-1.5">
            <Flame className="w-4 h-4" />
            <span>{analytics.studyStreakDays}d</span>
          </div>
          <div className="text-[10px] text-nexus-text-muted mt-0.5">
            Best: {analytics.longestStreakDays}d · {hasAttempts ? `Recent: ${analytics.recentAccuracyPct}%` : 'No recent data'}
          </div>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted block">Time & Pacing</span>
          <div className="text-xl font-bold font-mono text-nexus-text mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-nexus-accent" />
            <span>{formatStudyTime(analytics.totalStudyTimeSeconds)}</span>
          </div>
          <div className="text-[10px] text-nexus-text-muted mt-0.5">
            {hasAttempts ? `Avg ${analytics.averageResponseTimeSeconds}s/Q` : 'No timing data'} · {analytics.totalAttempts} sessions
          </div>
        </Card>
      </div>

      {/* Calendar Heatmap (84 days) */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-nexus-text flex items-center gap-2">
            <Calendar className="w-4 h-4 text-nexus-accent" />
            12-Week Study Activity Heatmap
          </h2>
          <span className="text-[10px] font-mono text-nexus-text-muted">Local calendar dates</span>
        </div>
        <div className="grid grid-cols-12 sm:grid-cols-[repeat(21,minmax(0,1fr))] lg:grid-cols-[repeat(28,minmax(0,1fr))] gap-1">
          {analytics.calendarHeatmap.map((day) => {
            const level =
              day.answeredCount === 0
                ? 'bg-nexus-bg-secondary'
                : day.answeredCount < 10
                ? 'bg-nexus-accent/25'
                : day.answeredCount < 25
                ? 'bg-nexus-accent/55'
                : 'bg-nexus-accent';
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.answeredCount} answered, ${formatStudyTime(day.studyTimeSeconds)}`}
                className={`h-3.5 rounded-sm ${level} border border-nexus-border/30`}
              />
            );
          })}
        </div>
      </Card>

      {/* Confidence & Retention Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Confidence Calibration Matrix</h3>
          {hasConfidence ? (
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-nexus-success/10 border border-nexus-success/30">
                <div className="text-[10px] text-nexus-text-muted">Confident ✓</div>
                <div className="text-base font-bold text-nexus-success">{cm.confidentCorrect}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-error/10 border border-nexus-error/30">
                <div className="text-[10px] text-nexus-text-muted">Confident ✗</div>
                <div className="text-base font-bold text-nexus-error">{cm.confidentIncorrect}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-warning/10 border border-nexus-warning/30">
                <div className="text-[10px] text-nexus-text-muted">Unsure ✓/✗</div>
                <div className="text-base font-bold text-nexus-warning">{cm.unsureCorrect}/{cm.unsureIncorrect}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-elevated border border-nexus-border col-span-3 flex items-center justify-around">
                <span>Guessed ✓: <strong className="text-nexus-warning">{cm.guessedCorrect}</strong></span>
                <span>Guessed ✗: <strong className="text-nexus-error">{cm.guessedIncorrect}</strong></span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-nexus-text-muted py-6 text-center">
              Insufficient data — select Confident / Unsure / Guessed while practicing to detect overconfidence and lucky guesses.
            </p>
          )}
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Retention & Delayed Revision</h3>
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-nexus-elevated/50 border border-nexus-border">
              <div className="text-[10px] text-nexus-text-muted">Delayed Checks</div>
              <div className="text-base font-bold text-nexus-text">
                {analytics.retentionStats.delayedSuccessPct !== null ? `${analytics.retentionStats.delayedSuccessPct}%` : '—'}
              </div>
              <div className="text-[10px] text-nexus-text-muted">{analytics.retentionStats.delayedTotal} checks</div>
            </div>
            <div className="p-2.5 rounded-lg bg-nexus-success/10 border border-nexus-success/30">
              <div className="text-[10px] text-nexus-text-muted">Recovered</div>
              <div className="text-base font-bold text-nexus-success">{analytics.retentionStats.recoveredFromMistake}</div>
              <div className="text-[10px] text-nexus-text-muted">Wrong → Right</div>
            </div>
            <div className="p-2.5 rounded-lg bg-nexus-error/10 border border-nexus-error/30">
              <div className="text-[10px] text-nexus-text-muted">Regressed</div>
              <div className="text-base font-bold text-nexus-error">{analytics.retentionStats.regressedFromCorrect}</div>
              <div className="text-[10px] text-nexus-text-muted">Right → Wrong</div>
            </div>
          </div>
          <p className="text-[11px] text-nexus-text-muted">
            Due SRS reviews: <strong className="text-nexus-text">{analytics.dueRevisionCount}</strong> ({analytics.overdueRevisionCount} overdue).
          </p>
        </Card>
      </div>

      {/* Achievements */}
      <Card padding="md" className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text flex items-center gap-2">
          <Award className="w-4 h-4 text-nexus-accent" />
          Learning Milestones
        </h3>
        <div className="flex flex-wrap gap-2">
          {analytics.studyMilestones.map((m) => (
            <div
              key={m.id}
              title={m.detail}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                m.achieved ? 'border-nexus-success/40 bg-nexus-success/10 text-nexus-text font-medium' : 'border-nexus-border bg-nexus-elevated/40 text-nexus-text-muted'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${m.achieved ? 'text-nexus-success' : 'opacity-40'}`} />
              <span>{m.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Mock Exam History Table */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Mock Examination History</h3>
          <Button size="sm" variant="ghost" onClick={() => navigate('/ccee/exam')}>Launch Mock</Button>
        </div>
        {analytics.mockAttempts.length === 0 ? (
          <p className="text-xs text-nexus-text-muted py-6 text-center">No completed mock examinations recorded in this window yet.</p>
        ) : (
          <div className="overflow-x-auto border border-nexus-border rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-nexus-elevated/70 font-mono text-[10px] uppercase text-nexus-text-muted border-b border-nexus-border">
                <tr>
                  <th className="py-2 px-3">Mock</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Score</th>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nexus-border/40">
                {analytics.mockAttempts.map((att) => (
                  <tr key={att.id} onClick={() => navigate(`/results/${att.id}`)} className="hover:bg-nexus-elevated/40 cursor-pointer">
                    <td className="py-2 px-3 font-medium text-nexus-text">{att.title}</td>
                    <td className="py-2 px-3 font-mono text-nexus-text-muted">{formatShortDate(att.submittedAt || att.startedAt)}</td>
                    <td className="py-2 px-3 font-mono font-bold text-nexus-accent">{att.score ? `${att.score.accuracyPct}%` : '—'}</td>
                    <td className="py-2 px-3 font-mono text-nexus-text-secondary">{formatStudyTime(att.timeSpentSeconds)}</td>
                    <td className="py-2 px-3">
                      <Badge variant={att.isReservedMock ? 'cyan' : 'outline'} size="sm">
                        {att.isReservedMock ? (att.isFirstExposureMock ? 'First Exposure' : 'Repeat Mock') : 'Practice Bank'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Subject Mastery Table */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-nexus-accent" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Subject Mastery Breakdown</h3>
          </div>
          <Badge variant={analytics.evidenceMastery.badgeVariant} size="sm">{analytics.evidenceMastery.label}</Badge>
        </div>
        <div className="overflow-x-auto border border-nexus-border rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-nexus-elevated/70 font-mono text-[10px] uppercase text-nexus-text-muted border-b border-nexus-border">
              <tr>
                <th className="py-2 px-3">Subject</th>
                <th className="py-2 px-3">Coverage</th>
                <th className="py-2 px-3">1st Attempt</th>
                <th className="py-2 px-3">Recent</th>
                <th className="py-2 px-3">Due SRS</th>
                <th className="py-2 px-3">Mastery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nexus-border/40">
              {subjectRows.map((s) => (
                <tr key={s.subject}>
                  <td className="py-2 px-3 font-medium text-nexus-text">{getSubjectShortTitle(s.subject)}</td>
                  <td className="py-2 px-3 font-mono text-nexus-text-secondary">{s.attemptedQuestions}/{s.totalQuestions} ({s.coveragePct}%)</td>
                  <td className="py-2 px-3 font-mono">{s.firstAttemptSampleSize > 0 ? `${s.firstAttemptAccuracyPct}%` : '—'}</td>
                  <td className="py-2 px-3 font-mono">{s.totalAnswerEvents > 0 ? `${s.recentAccuracyPct}%` : '—'}</td>
                  <td className="py-2 px-3 font-mono">{s.dueRevisionCount ?? 0}</td>
                  <td className="py-2 px-3">
                    <Badge variant={s.evidenceMastery?.badgeVariant || 'default'} size="sm">
                      {s.evidenceMastery?.label || 'Not assessed'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Theme-Aware Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Accuracy by Subject (%)</h3>
          <div className="h-64 w-full">
            {hasAttempts ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" stroke={tickColor} fontSize={10} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke={tickColor} fontSize={11} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: number, _name: string, props: any) => [props?.payload?.assessed ? `${val}%` : 'Not assessed', 'Accuracy']} />
                  <Bar dataKey="accuracy" radius={[4, 4, 0, 0]}>
                    {subjectChartData.map((entry, idx) => <Cell key={idx} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-nexus-text-muted">Not assessed — complete practice to plot subject accuracy.</div>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Difficulty Performance (%)</h3>
          <div className="h-64 w-full">
            {hasAttempts ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={difficultyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="difficulty" stroke={tickColor} fontSize={11} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke={tickColor} fontSize={11} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: number, _n: string, props: any) => [props?.payload?.attempted > 0 ? `${val}%` : 'Not assessed', 'Accuracy']} />
                  <Bar dataKey="accuracy" fill={theme === 'dark' ? '#75D6C2' : '#236B5B'} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-nexus-text-muted">Insufficient data — attempt questions across difficulty levels.</div>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Score Timeline</h3>
          <div className="h-64 w-full">
            {analytics.timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="date" stroke={tickColor} fontSize={10} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke={tickColor} fontSize={11} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => [`${val}%`, 'Average Score']} />
                  <Line type="monotone" dataKey="scoreAvg" stroke="#10B981" strokeWidth={2} dot={{ r: 4, fill: '#10B981' }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-nexus-text-muted">Complete at least one session to view score timeline.</div>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Unique Question Status</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} cx="50%" cy="50%" innerRadius={58} outerRadius={82} paddingAngle={3} dataKey="value">
                  {donutData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend formatter={(value) => <span className="text-xs text-nexus-text-secondary">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Weak Topics */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">High-Priority Weak Topics</h3>
            <p className="text-[11px] text-nexus-text-muted">Topics with at least 3 attempts and accuracy below 65%.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate(stageTab === 'all' ? '/ccee/practice' : `/${stageTab}/practice`)}>
            Practice Weak Topics
          </Button>
        </div>
        {analytics.weakTopics.length > 0 ? (
          <div className="space-y-2">
            {analytics.weakTopics.map((wt) => {
              const targetStage = getSubjectStage(wt.subject);
              return (
                <div key={`${wt.subject}-${wt.topic}`} className="p-3 rounded-xl bg-nexus-elevated/40 border border-nexus-border flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-nexus-text truncate">{wt.topic}</span>
                      <Badge variant="warning" size="sm">{getSubjectShortTitle(wt.subject)}</Badge>
                    </div>
                    <div className="text-[11px] text-nexus-text-muted">{wt.attempted} attempts · {wt.uniqueAttempted}/{wt.totalQuestions} unique</div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-mono font-bold text-nexus-warning">{wt.accuracyPct}%</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        navigate(targetStage ? `/${targetStage}/practice` : '/practice', {
                          state: { stage: targetStage || undefined, subject: wt.subject, topics: [wt.topic] },
                        })
                      }
                    >
                      Drill
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-nexus-text-muted py-6 text-center">
            {hasAttempts ? 'No statistically significant weak areas flagged yet.' : 'Insufficient data — practice more topics to surface weak areas.'}
          </p>
        )}
      </Card>
      <p className="text-[11px] text-nexus-text-muted">Pass target benchmark: {preferences.practicePassingThreshold}% (configurable in Settings).</p>
    </div>
  );
};
