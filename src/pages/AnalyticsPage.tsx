import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { Flame, ShieldCheck, Clock, Award, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { MASTERY_BENCHMARKS } from '@/data/exam-patterns';
import { getSubjectConfig, getSubjectShortTitle, getSubjectStage } from '@/data/subject-registry';
import { useApp } from '@/context/AppContext';
import { ExamStage } from '@/types';
import { formatStudyTime } from '@/utils/format';

export const AnalyticsPage: React.FC = () => {
  const navigate = useNavigate();
  const { stage: routeStage } = useParams<{ stage?: string }>();
  const { profileId, profile, preferences } = useApp();

  const initialStage: ExamStage | 'all' =
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all';

  const [stageTab, setStageTab] = useState<ExamStage | 'all'>(initialStage);
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setStageTab(initialStage);
  }, [initialStage]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        setIsLoading(true);
        const stats = await AnalyticsService.getAnalytics(profileId, { stage: stageTab });
        if (isMounted) setAnalytics(stats);
      } catch (err) {
        console.error('Failed to calculate analytics', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [profileId, stageTab]);

  if (isLoading || !analytics) {
    return (
      <div className="py-20 text-center animate-pulse">
        <div className="w-10 h-10 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-mono text-nexus-text-secondary">Computing statistical performance models...</p>
      </div>
    );
  }

  const subjectRows = Object.values(analytics.subjectBreakdown).filter((s) => s.totalQuestions > 0);
  const subjectChartData = subjectRows.map((s) => ({
    name: getSubjectShortTitle(s.subject),
    accuracy: s.accuracyPct,
    attempted: s.attemptedQuestions,
    total: s.totalQuestions,
    fill: getSubjectConfig(s.subject)?.chartColor || '#6366f1',
  }));

  const difficultyChartData = [
    {
      difficulty: 'Foundational',
      accuracy: analytics.difficultyBreakdown.foundational.accuracyPct,
      attempted: analytics.difficultyBreakdown.foundational.uniqueAttempted,
      total: analytics.difficultyBreakdown.foundational.total,
    },
    {
      difficulty: 'Intermediate',
      accuracy: analytics.difficultyBreakdown.intermediate.accuracyPct,
      attempted: analytics.difficultyBreakdown.intermediate.uniqueAttempted,
      total: analytics.difficultyBreakdown.intermediate.total,
    },
    {
      difficulty: 'Advanced',
      accuracy: analytics.difficultyBreakdown.advanced.accuracyPct,
      attempted: analytics.difficultyBreakdown.advanced.uniqueAttempted,
      total: analytics.difficultyBreakdown.advanced.total,
    },
  ];

  // Honest unique-question donut distribution (never mixes event counts with unique counts)
  const donutData = [
    { name: 'Correct (Latest)', value: analytics.uniqueCorrectLatest, color: '#10b981' },
    { name: 'Incorrect / Review', value: analytics.uniqueIncorrectLatest, color: '#ef4444' },
    { name: 'Unattempted', value: analytics.remainingQuestions, color: '#64748b' },
  ];

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-16">
      {/* Header & Stage Isolation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">{profile.displayName}&apos;s study progress</h1>
          <p className="workspace-description">
            Switch between CMCE and CCEE to inspect isolated accuracy, mastery readiness, study time, and weak areas.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full bg-nexus-surface border border-nexus-border self-start sm:self-auto">
          {([
            { id: 'all', label: 'Combined' },
            { id: 'ccee', label: 'CCEE Only' },
            { id: 'cmce', label: 'CMCE Only' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStageTab(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                stageTab === tab.id
                  ? 'bg-nexus-accent text-white dark:text-[#101316]'
                  : 'text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Overall Accuracy</span>
          <div className="text-2xl font-bold font-mono text-nexus-accent mt-1">
            {analytics.totalAnsweredEvents > 0 ? `${analytics.overallAccuracyPct}%` : 'No attempts'}
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {analytics.totalAnsweredEvents > 0
              ? `1st attempt: ${analytics.firstAttemptAccuracyPct}% • Repeat: ${analytics.repeatAccuracyPct}%`
              : 'Attempt questions to compute accuracy'}
          </div>
        </Card>

        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Unique Coverage</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-1">
            {analytics.distinctAttemptedQuestions} / {analytics.totalQuestions.toLocaleString()}
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {Math.round((analytics.distinctAttemptedQuestions / (analytics.totalQuestions || 1)) * 100)}% explored • {analytics.remainingQuestions.toLocaleString()} left
          </div>
        </Card>

        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Study Streak</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 flex items-center gap-1.5">
            <Flame className="w-5 h-5" />
            <span>{analytics.studyStreakDays} Days</span>
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            Recent accuracy: {analytics.recentAccuracyPct}% • Improved: {analytics.improvedFromIncorrectCount}
          </div>
        </Card>

        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Sessions & Study Time</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-nexus-accent" />
            <span>{formatStudyTime(analytics.totalStudyTimeSeconds)}</span>
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {analytics.totalAttempts} sessions ({analytics.completedAttempts} done) • {analytics.bookmarkedCount} bookmarked
          </div>
        </Card>
      </div>

      {/* Real-Data Study Targets & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Today&apos;s Activity vs Targets
            </h3>
            <span className="text-[11px] font-mono text-nexus-text-muted">Recorded today</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border space-y-1.5">
              <div className="flex justify-between text-nexus-text-secondary">
                <span>Questions</span>
                <span className="font-mono text-nexus-text font-semibold">
                  {analytics.todayAnsweredCount} / {preferences.dailyQuestionTarget ?? 30}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-nexus-surface overflow-hidden">
                <div
                  className="h-full bg-nexus-accent transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((analytics.todayAnsweredCount / Math.max(1, preferences.dailyQuestionTarget ?? 30)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
            <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border space-y-1.5">
              <div className="flex justify-between text-nexus-text-secondary">
                <span>Study Time</span>
                <span className="font-mono text-nexus-text font-semibold">
                  {formatStudyTime(analytics.todayStudyTimeSeconds)} / {preferences.dailyMinutesTarget ?? 45}m
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-nexus-surface overflow-hidden">
                <div
                  className="h-full bg-nexus-cyan transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((analytics.todayStudyTimeSeconds / 60 / Math.max(1, preferences.dailyMinutesTarget ?? 45)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-nexus-accent" />
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Study Milestones
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {analytics.studyMilestones.map((m) => (
              <div
                key={m.id}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                  m.achieved
                    ? 'border-nexus-success/40 bg-nexus-success/10 text-nexus-text font-medium'
                    : 'border-nexus-border bg-nexus-elevated/40 text-nexus-text-muted'
                }`}
                title={m.detail}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${m.achieved ? 'text-nexus-success' : 'text-nexus-text-muted/50'}`} />
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Mastery Assessment Banner (separate from pass/fail threshold) */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-nexus-accent" />
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Preparation Mastery Readiness (Separate from {preferences.practicePassingThreshold}% Pass Benchmark)
            </h3>
          </div>
          <Badge variant={analytics.mastery.accuracyBand?.badgeVariant || 'default'} size="sm">
            {analytics.mastery.displayLabel}
          </Badge>
        </div>
        <p className="text-xs text-nexus-text-secondary">{analytics.mastery.reason}</p>

        {/* Subject-level Mastery Breakdown Table */}
        {subjectRows.length > 0 && (
          <div className="overflow-x-auto border border-nexus-border rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-nexus-elevated/70 font-mono text-[10px] uppercase text-nexus-text-muted border-b border-nexus-border">
                <tr>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Coverage</th>
                  <th className="py-2 px-3">Topics</th>
                  <th className="py-2 px-3">1st Attempt</th>
                  <th className="py-2 px-3">Repeat</th>
                  <th className="py-2 px-3">Recent</th>
                  <th className="py-2 px-3">Improved</th>
                  <th className="py-2 px-3">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nexus-border/40">
                {subjectRows.map((s) => (
                  <tr key={s.subject} className="hover:bg-nexus-elevated/30">
                    <td className="py-2 px-3 font-medium text-nexus-text whitespace-nowrap">
                      {getSubjectShortTitle(s.subject)}
                    </td>
                    <td className="py-2 px-3 font-mono text-nexus-text-secondary whitespace-nowrap">
                      {s.attemptedQuestions}/{s.totalQuestions} ({s.coveragePct}%)
                    </td>
                    <td className="py-2 px-3 font-mono text-nexus-text-secondary whitespace-nowrap">
                      {s.coveredTopics}/{s.totalTopics}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {s.firstAttemptSampleSize > 0 ? `${s.firstAttemptAccuracyPct}%` : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {s.repeatSampleSize > 0 ? `${s.repeatAccuracyPct}%` : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono">
                      {s.totalAnswerEvents > 0 ? `${s.recentAccuracyPct}%` : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono text-nexus-success">
                      {s.improvedFromIncorrectCount}
                    </td>
                    <td className="py-2 px-3">
                      <Badge variant={s.mastery.accuracyBand?.badgeVariant || 'default'} size="sm">
                        {s.mastery.displayLabel}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {MASTERY_BENCHMARKS.map((band) => (
            <span
              key={band.id}
              className="text-[10px] font-mono px-2 py-0.5 rounded bg-nexus-elevated border border-nexus-border text-nexus-text-secondary"
              title={band.description}
            >
              {band.minPct}–{band.maxPct}% {band.label}
            </span>
          ))}
        </div>
      </Card>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md" className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Accuracy by Subject (%)
            </h3>
            <p className="text-[11px] text-nexus-text-muted">
              Benchmarked against {preferences.practicePassingThreshold}% pass target
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222A38" vertical={false} />
                <XAxis dataKey="name" stroke="#64748B" fontSize={10} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151A24',
                    borderColor: '#232B3C',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F3F5FA',
                  }}
                  formatter={(val: any) => [`${val}%`, 'Accuracy']}
                />
                <Bar dataKey="accuracy" radius={[4, 4, 0, 0]}>
                  {subjectChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card padding="md" className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Difficulty Level Performance (%)
            </h3>
            <p className="text-[11px] text-nexus-text-muted">Foundational, Intermediate, and Advanced tiers</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={difficultyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222A38" vertical={false} />
                <XAxis dataKey="difficulty" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151A24',
                    borderColor: '#232B3C',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F3F5FA',
                  }}
                  formatter={(val: any) => [`${val}%`, 'Accuracy']}
                />
                <Bar dataKey="accuracy" fill="#14b8a6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card padding="md" className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Score Timeline Over Recent Sessions
            </h3>
            <p className="text-[11px] text-nexus-text-muted">Chronological accuracy trend</p>
          </div>
          <div className="h-64 w-full">
            {analytics.timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222A38" vertical={false} />
                  <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#151A24',
                      borderColor: '#232B3C',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#F3F5FA',
                    }}
                    formatter={(val: any) => [`${val}%`, 'Average Score']}
                  />
                  <Line type="monotone" dataKey="scoreAvg" stroke="#10B981" strokeWidth={2} dot={{ r: 4, fill: '#10B981' }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-nexus-text-muted">
                Complete at least one {stageTab === 'all' ? '' : stageTab.toUpperCase() + ' '}attempt to see your timeline.
              </div>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Unique Question Status Ratio
            </h3>
            <p className="text-[11px] text-nexus-text-muted">Latest outcome per unique question</p>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {donutData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151A24',
                    borderColor: '#232B3C',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F3F5FA',
                  }}
                />
                <Legend formatter={(value) => <span className="text-xs text-nexus-text-secondary">{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Weak Topics Ranking Section */}
      <Card padding="md">
        <div className="flex items-center justify-between mb-4 gap-3">
          <div>
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              High-Priority Review Topics (Weak Areas)
            </h3>
            <p className="text-xs text-nexus-text-secondary">
              Topics with at least 3 attempts and below 65% accuracy.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(stageTab === 'all' ? '/practice' : `/${stageTab}/practice`)}
          >
            Start Practice
          </Button>
        </div>

        {analytics.weakTopics.length > 0 ? (
          <div className="space-y-2.5">
            {analytics.weakTopics.map((wt) => {
              const targetStage = getSubjectStage(wt.subject);
              return (
                <div
                  key={`${wt.subject}-${wt.topic}`}
                  className="p-3 rounded bg-nexus-elevated/40 border border-nexus-border flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-nexus-text truncate">{wt.topic}</span>
                      <Badge variant="warning">{getSubjectShortTitle(wt.subject)}</Badge>
                    </div>
                    <div className="text-[11px] text-nexus-text-muted mt-0.5">
                      {wt.attempted} attempts recorded • {wt.correct} correct • {wt.uniqueAttempted}/{wt.totalQuestions} unique covered
                    </div>
                  </div>
                  <div className="flex items-center gap-4 flex-shrink-0">
                    <div className="text-right">
                      <span className="text-xs font-mono font-bold text-nexus-warning block">
                        {wt.accuracyPct}% accuracy
                      </span>
                      <span className="text-[10px] text-nexus-text-muted">Needs Drill</span>
                    </div>
                    <Button
                      variant="cyan"
                      size="sm"
                      onClick={() =>
                        navigate(targetStage ? `/${targetStage}/practice` : '/practice', {
                          state: { stage: targetStage || undefined, subject: wt.subject, topics: [wt.topic] },
                        })
                      }
                    >
                      Drill Topic
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-nexus-text-muted bg-nexus-elevated/20 rounded border border-dashed border-nexus-border">
            No statistically significant weak areas identified yet for {stageTab === 'all' ? 'combined tracks' : stageTab.toUpperCase()}.
          </div>
        )}
      </Card>
    </div>
  );
};
