import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  SkipForward,
  Play,
  Sliders,
  Plus,
  Trash2,
} from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { QuizService } from '@/services/quiz/quiz.service';
import {
  DEFAULT_STUDY_PLAN_CONFIG,
  evaluatePlanFeasibility,
  generateWeeklySchedule,
  redistributeIncompleteTasks,
  SubjectPlanInput,
} from '@/services/learning/planner.engine';
import { CCEE_SUBJECT_IDS, getSubjectShortTitle } from '@/data/subject-registry';
import { StudyPlanConfig, StudyPlanTask, Subject } from '@/types';
import { addDaysToDateKey, formatShortDate, getTodayKey } from '@/utils/dates';

type PlannerView = 'today' | 'week' | 'month' | 'exams' | 'subjects';
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const StudyPlannerPage: React.FC = () => {
  const navigate = useNavigate();
  const { profileId, preferences, updatePreferences, addNotification } = useApp();

  const [view, setView] = useState<PlannerView>('today');
  const [config, setConfig] = useState<StudyPlanConfig>(() => ({
    ...DEFAULT_STUDY_PLAN_CONFIG,
    ...(preferences.studyPlanConfig || {}),
    examDate: preferences.studyPlanConfig?.examDate ?? preferences.examDate,
    weekdayStudyMinutes: preferences.studyPlanConfig?.weekdayStudyMinutes ?? preferences.weekdayStudyMinutes ?? 120,
    weekendStudyMinutes: preferences.studyPlanConfig?.weekendStudyMinutes ?? preferences.weekendStudyMinutes ?? 240,
    preferredDailyQuestionTarget:
      preferences.studyPlanConfig?.preferredDailyQuestionTarget ?? preferences.dailyQuestionTarget ?? 30,
  }));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const launchLock = useRef(false);
  const [launching, setLaunching] = useState(false);
  const [tasks, setTasks] = useState<StudyPlanTask[]>([]);
  const [analytics, setAnalytics] = useState<OverallAnalytics | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualMinutes, setManualMinutes] = useState(30);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);

  const todayKey = getTodayKey();

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadError(false);
    Promise.all([
      questionRepository.getStudyPlanTasks(profileId),
      AnalyticsService.getAnalytics(profileId, { stage: 'ccee' }),
    ])
      .then(([savedTasks, stats]) => {
        if (!active) return;
        setTasks(savedTasks);
        setAnalytics(stats);
      })
      .catch(() => { if(active) setLoadError(true); }).finally(() => { if(active) setLoading(false); });
    return () => {
      active = false;
    };
  }, [profileId, reload]);

  const subjectInputs = useMemo<SubjectPlanInput[]>(() => {
    const weights: Record<string, number> = {
      'security-concepts': 40,
      ndc: 30,
      pki: 20,
      'cyber-forensics': 20,
      'compliance-audit': 10,
    };
    return CCEE_SUBJECT_IDS.map((id) => {
      const st = analytics?.subjectBreakdown[id];
      return {
        subject: id,
        totalQuestions: st?.totalQuestions ?? 0,
        unseenQuestions: st?.remainingQuestions ?? 0,
        dueRevisions: st?.dueRevisionCount ?? 0,
        incorrectQuestions: st?.weakTopicNames?.length ?? 0,
        masteryPct: st?.evidenceMastery?.scorePct ?? null,
        weight: weights[id] || 20,
      };
    });
  }, [analytics]);

  const feasibility = useMemo(
    () =>
      evaluatePlanFeasibility({
        config,
        subjects: subjectInputs,
        recordedAvgSecondsPerQuestion: analytics?.averageResponseTimeSeconds || 60,
        todayKey,
      }),
    [config, subjectInputs, analytics, todayKey]
  );

  const saveConfigAndGenerate = async () => {
    updatePreferences({
      examDate: config.examDate,
      weekdayStudyMinutes: config.weekdayStudyMinutes,
      weekendStudyMinutes: config.weekendStudyMinutes,
      dailyQuestionTarget: config.preferredDailyQuestionTarget,
      restDays: config.restDays,
      revisionBufferDays: config.revisionBufferDays,
      preferredSessionMinutes: config.preferredSessionMinutes,
      masteryTargetPct: config.masteryTargetPct,
      studyPlanConfig: config,
    });

    const nextTasks = generateWeeklySchedule({
      profileId,
      config,
      subjects: subjectInputs,
      existingTasks: tasks,
      recordedAvgSecondsPerQuestion: analytics?.averageResponseTimeSeconds || 60,
      startDateKey: todayKey,
      days: 14,
    });
    await questionRepository.saveStudyPlanTasks(profileId, nextTasks);
    setTasks(nextTasks);
    setShowConfig(false);
    addNotification({
      type: 'success',
      title: 'Study Plan Updated',
      message: `Generated rolling 14-day schedule (${nextTasks.filter((t) => t.status === 'pending').length} pending tasks). Completed tasks were protected.`,
    });
  };

  const handleAutoDistribute = async () => {
    const redistributed = redistributeIncompleteTasks(tasks, config, todayKey);
    await questionRepository.saveStudyPlanTasks(profileId, redistributed);
    setTasks(redistributed);
    addNotification({ type: 'info', title: 'Overdue Tasks Redistributed', message: 'Pending past-due tasks shifted forward within available daily hours.' });
  };

  const updateTask = async (task: StudyPlanTask, patch: Partial<StudyPlanTask>) => {
    const updated: StudyPlanTask = { ...task, ...patch, updatedAt: new Date().toISOString() };
    await questionRepository.saveStudyPlanTask(profileId, updated);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const moveTask = async (taskId: string, delta: number) => {
    const dayTasks = tasks.filter((t) => t.date === todayKey).sort((a, b) => a.order - b.order);
    const idx = dayTasks.findIndex((t) => t.id === taskId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= dayTasks.length) return;
    const swapped = [...dayTasks];
    [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
    const normalized = swapped.map((t, i) => ({ ...t, order: i, updatedAt: new Date().toISOString() }));
    await questionRepository.saveStudyPlanTasks(profileId, normalized);
    setTasks((prev) => {
      const map = new Map(normalized.map((t) => [t.id, t]));
      return prev.map((t) => map.get(t.id) || t);
    });
  };

  const handleDropOnDate = async (targetDate: string) => {
    if (!dragTaskId) return;
    const target = tasks.find((t) => t.id === dragTaskId);
    setDragTaskId(null);
    if (!target || target.status === 'completed') return;
    await updateTask(target, { date: targetDate, status: 'rescheduled' });
  };

  const addManualTask = async () => {
    if (!manualTitle.trim()) return;
    const task: StudyPlanTask = {
      id: `manual_${profileId}_${Date.now()}`,
      profileId,
      date: todayKey,
      title: manualTitle.trim(),
      kind: 'syllabus',
      questionCount: 0,
      estimatedMinutes: Math.max(5, Math.min(240, manualMinutes)),
      status: 'pending',
      order: tasks.filter((t) => t.date === todayKey).length,
      isManual: true,
      updatedAt: new Date().toISOString(),
    };
    await questionRepository.saveStudyPlanTask(profileId, task);
    setTasks((prev) => [...prev, task]);
    setManualTitle('');
  };

  const launchTaskSession = async (task: StudyPlanTask) => {
    if (task.kind === 'mock_exam') {
      navigate('/ccee/exam');
      return;
    }
    if (launchLock.current) return;
    launchLock.current = true; setLaunching(true);
    const modeMap = {
      new: 'unseen',
      weak_topic: 'weakness_killer',
      revision: 'due_revision',
      mistakes: 'mistake_marathon',
      syllabus: 'adaptive',
    } as const;
    try {
      const att = await QuizService.createAttempt(profileId, {
        stage: 'ccee',
        subject: task.subject || 'all',
        topics: task.topic ? [task.topic] : [],
        difficulty: 'mixed',
        questionCount: Math.max(5, task.questionCount || 15),
        selection: task.kind === 'new' ? 'unseen' : task.kind === 'mistakes' ? 'incorrect' : task.kind === 'revision' ? 'due_revision' : 'all',
        practiceModeId: modeMap[task.kind] || 'adaptive',
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: false,
      });
      navigate(`/quiz/${att.id}`);
    } catch (err) {
      addNotification({ type: 'warning', title: 'Cannot launch task', message: err instanceof Error ? err.message : 'No matching questions.' });
    } finally { launchLock.current = false; setLaunching(false); }
  };

  const todayList = tasks.filter((t) => t.date === todayKey).sort((a, b) => a.order - b.order);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysToDateKey(todayKey, i));
  const monthDays = Array.from({ length: 28 }, (_, i) => addDaysToDateKey(todayKey, i));
  const overdueCount = tasks.filter((t) => t.status === 'pending' && t.date < todayKey).length;

  if (loadError) return <StudyLoadError retry={() => setReload(k => k + 1)} />;
  if (loading) return <StudyLoading label="Loading study plan…" />;
  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Study planner</h1>
          <p className="workspace-description">
            Adaptive daily schedule balanced across unseen questions, weak topics, revisions, mistakes, and mock exams.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {overdueCount > 0 && (
            <Button variant="outline" size="sm" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={() => void handleAutoDistribute()}>
              Redistribute {overdueCount} Overdue
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={<Sliders className="w-3.5 h-3.5" />} onClick={() => setShowConfig((p) => !p)}>
            {showConfig ? 'Hide Config' : 'Configure Plan'}
          </Button>
          <Button variant="primary" size="sm" icon={<Calendar className="w-3.5 h-3.5" />} onClick={() => void saveConfigAndGenerate()}>
            Generate 14-Day Plan
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[{name:'Today', count:todayList.filter(t=>t.status==='pending').length, action:()=>setView('today')}, {name:'Upcoming',count:tasks.filter(t=>t.date>todayKey && t.status==='pending').length,action:()=>setView('week')}, {name:'Completed',count:tasks.filter(t=>t.status==='completed').length,action:()=>setView('month')}].map(item=><button key={item.name} onClick={item.action} className="rounded-xl border border-nexus-border bg-nexus-surface p-3 text-left hover:border-nexus-accent"><span className="text-sm text-nexus-text-secondary">{item.name}</span><strong className="block text-xl text-nexus-text">{item.count}</strong></button>)}
      </div>
      {/* Feasibility Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Days Remaining</span>
          <div className="text-xl font-bold font-mono text-nexus-text mt-0.5">
            {feasibility.hasExamDate && feasibility.daysUntilExam !== null ? `${Math.max(0, feasibility.daysUntilExam)}d` : 'Unset'}
          </div>
          <span className="text-[10px] text-nexus-text-muted">{feasibility.availableStudyDays} study days</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Daily Unique Target</span>
          <div className="text-xl font-bold font-mono text-nexus-accent mt-0.5">{feasibility.dailyUniqueTarget} Qs</div>
          <span className="text-[10px] text-nexus-text-muted">{feasibility.totalRemainingUnseen} unseen total</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Estimated Workload</span>
          <div className="text-xl font-bold font-mono text-nexus-text mt-0.5">
            {Math.round(feasibility.estimatedTotalMinutesNeeded / 60)}h
          </div>
          <span className="text-[10px] text-nexus-text-muted">Incl. review, mocks & breaks</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Status</span>
          <div className={`text-sm font-bold mt-1 ${feasibility.isRealistic ? 'text-nexus-success' : 'text-nexus-warning'}`}>
            {feasibility.hasExamDate ? (feasibility.isRealistic ? 'Feasible' : 'Over capacity') : 'Flexible pace'}
          </div>
          <span className="text-[10px] text-nexus-text-muted">
            {feasibility.hasExamDate ? `${feasibility.utilizationPct}% capacity` : 'Set exam date for countdown'}
          </span>
        </Card>
      </div>

      {feasibility.warningMessage && (
        <div role="alert" className="p-3.5 rounded-xl border border-nexus-warning/40 bg-nexus-warning/10 flex items-start gap-2.5 text-xs text-nexus-warning">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feasibility.warningMessage}</span>
        </div>
      )}

      {/* Configuration Drawer */}
      {showConfig && (
        <Card padding="md" className="space-y-4 border-t-2 border-t-nexus-accent">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">Planner Preferences</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Examination Date</span>
              <input
                type="date"
                value={config.examDate || ''}
                onChange={(e) => setConfig((c) => ({ ...c, examDate: e.target.value || undefined }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Weekday Hours (min/day)</span>
              <input
                type="number"
                min={15}
                max={720}
                value={config.weekdayStudyMinutes}
                onChange={(e) => setConfig((c) => ({ ...c, weekdayStudyMinutes: Number(e.target.value) || 60 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Weekend Hours (min/day)</span>
              <input
                type="number"
                min={15}
                max={720}
                value={config.weekendStudyMinutes}
                onChange={(e) => setConfig((c) => ({ ...c, weekendStudyMinutes: Number(e.target.value) || 120 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Revision Buffer Days</span>
              <input
                type="number"
                min={0}
                max={60}
                value={config.revisionBufferDays}
                onChange={(e) => setConfig((c) => ({ ...c, revisionBufferDays: Number(e.target.value) || 0 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Daily Question Target</span>
              <input
                type="number"
                min={5}
                max={200}
                value={config.preferredDailyQuestionTarget}
                onChange={(e) => setConfig((c) => ({ ...c, preferredDailyQuestionTarget: Number(e.target.value) || 20 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Session Duration (min)</span>
              <input
                type="number"
                min={10}
                max={180}
                value={config.preferredSessionMinutes}
                onChange={(e) => setConfig((c) => ({ ...c, preferredSessionMinutes: Number(e.target.value) || 30 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-nexus-text-secondary">Mastery Target (%)</span>
              <input
                type="number"
                min={50}
                max={100}
                value={config.masteryTargetPct}
                onChange={(e) => setConfig((c) => ({ ...c, masteryTargetPct: Number(e.target.value) || 85 }))}
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-nexus-text font-mono"
              />
            </label>
            <div className="space-y-1">
              <span className="text-nexus-text-secondary block">Rest Days</span>
              <div className="flex flex-wrap gap-1">
                {WEEKDAY_NAMES.map((name, idx) => {
                  const active = config.restDays.includes(idx);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({
                          ...c,
                          restDays: active ? c.restDays.filter((d) => d !== idx) : [...c.restDays, idx],
                        }))
                      }
                      className={`px-2 py-1 rounded text-[10px] font-mono border ${
                        active ? 'bg-nexus-accent text-white dark:text-[#101316] border-nexus-accent' : 'bg-nexus-elevated border-nexus-border text-nexus-text-muted'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-nexus-border/60 text-xs">
            {CCEE_SUBJECT_IDS.map((id) => (
              <label key={id} className="space-y-1">
                <span className="text-[11px] text-nexus-text-muted block">{getSubjectShortTitle(id)} priority</span>
                <select
                  value={config.subjectPriorities[id] || 'medium'}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      subjectPriorities: { ...c.subjectPriorities, [id]: e.target.value as 'high' | 'medium' | 'low' },
                    }))
                  }
                  className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-2 py-1 text-xs text-nexus-text"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={() => void saveConfigAndGenerate()}>
              Save & Regenerate Schedule
            </Button>
          </div>
        </Card>
      )}

      {/* View Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-nexus-surface border border-nexus-border w-fit">
        {([
          { id: 'today', label: 'Today' },
          { id: 'week', label: 'Weekly' },
          { id: 'month', label: 'Monthly' },
          { id: 'exams', label: 'Upcoming Exams' },
          { id: 'subjects', label: 'By Subject' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setView(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              view === t.id ? 'bg-nexus-accent text-white dark:text-[#101316]' : 'text-nexus-text-secondary hover:text-nexus-text'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Views */}
      {view === 'today' && (
        <div className="space-y-4">
          <Card padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-nexus-text">Today — {formatShortDate(todayKey)}</h2>
              <span className="text-xs font-mono text-nexus-text-muted">
                {todayList.filter((t) => t.status === 'completed').length} / {todayList.length} done
              </span>
            </div>

            {todayList.length === 0 ? (
              <p className="text-xs text-nexus-text-muted py-6 text-center">
                No tasks scheduled today. Click &ldquo;Generate 14-Day Plan&rdquo; or add a task below.
              </p>
            ) : (
              <div className="space-y-2">
                {todayList.map((task, idx) => (
                  <div
                    key={task.id}
                    draggable={task.status !== 'completed'}
                    onDragStart={() => setDragTaskId(task.id)}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      task.status === 'completed'
                        ? 'bg-nexus-success/5 border-nexus-success/30'
                        : 'bg-nexus-elevated/40 border-nexus-border'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          void updateTask(task, {
                            status: task.status === 'completed' ? 'pending' : 'completed',
                            completedAt: task.status === 'completed' ? undefined : new Date().toISOString(),
                            actualMinutes: task.actualMinutes ?? task.estimatedMinutes,
                          })
                        }
                        aria-label={task.status === 'completed' ? 'Mark pending' : 'Mark complete'}
                        className="mt-0.5 shrink-0"
                      >
                        <CheckCircle2 className={`w-4 h-4 ${task.status === 'completed' ? 'text-nexus-success' : 'text-nexus-text-muted hover:text-nexus-accent'}`} />
                      </button>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold ${task.status === 'completed' ? 'line-through text-nexus-text-muted' : 'text-nexus-text'}`}>
                          {task.title}
                        </div>
                        <div className="text-[11px] font-mono text-nexus-text-muted flex flex-wrap gap-2 mt-0.5">
                          <span>{task.kind.replace('_', ' ')}</span>
                          {task.questionCount > 0 && <span>· {task.questionCount} Qs</span>}
                          <span>· Est {task.estimatedMinutes}m</span>
                          {task.actualMinutes !== undefined && <span>· Actual {task.actualMinutes}m</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {task.status !== 'completed' && (
                        <>
                          <Button size="sm" variant="primary" icon={<Play className="w-3 h-3" />} isLoading={launching} onClick={() => void launchTaskSession(task)}>
                            Start
                          </Button>
                          <button type="button" onClick={() => void moveTask(task.id, -1)} disabled={idx === 0} className="p-1.5 rounded border border-nexus-border text-nexus-text-muted hover:text-nexus-text disabled:opacity-30" aria-label="Move up">
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => void moveTask(task.id, 1)} disabled={idx === todayList.length - 1} className="p-1.5 rounded border border-nexus-border text-nexus-text-muted hover:text-nexus-text disabled:opacity-30" aria-label="Move down">
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button type="button" onClick={() => void updateTask(task, { status: 'skipped' })} className="p-1.5 rounded border border-nexus-border text-nexus-text-muted hover:text-nexus-warning" title="Skip" aria-label="Skip task">
                            <SkipForward className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await questionRepository.deleteStudyPlanTask(profileId, task.id);
                              setTasks((prev) => prev.filter((t) => t.id !== task.id));
                            }}
                            className="p-1.5 rounded border border-nexus-border text-nexus-text-muted hover:text-nexus-error"
                            title="Delete task"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Add Manual Task */}
            <div className="pt-3 border-t border-nexus-border flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Add custom study task (e.g., Review OpenSSL x509 commands)..."
                className="flex-1 rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-xs text-nexus-text"
              />
              <input
                type="number"
                min={5}
                max={240}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(Number(e.target.value) || 30)}
                className="w-20 rounded-lg bg-nexus-elevated border border-nexus-border px-2 py-1.5 text-xs font-mono text-nexus-text"
                aria-label="Estimated minutes"
              />
              <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => void addManualTask()}>
                Add
              </Button>
            </div>
          </Card>
        </div>
      )}

      {view === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((dk) => {
            const list = tasks.filter((t) => t.date === dk).sort((a, b) => a.order - b.order);
            return (
              <Card
                key={dk}
                padding="sm"
                className="space-y-2 min-h-[180px]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropOnDate(dk)}
              >
                <div className="flex items-center justify-between border-b border-nexus-border pb-1.5">
                  <span className={`text-xs font-bold ${dk === todayKey ? 'text-nexus-accent' : 'text-nexus-text'}`}>
                    {formatShortDate(dk)}
                  </span>
                  <span className="text-[10px] font-mono text-nexus-text-muted">{list.length}</span>
                </div>
                {list.length === 0 ? (
                  <p className="text-[10px] text-nexus-text-muted italic">Drop or rest</p>
                ) : (
                  <div className="space-y-1.5">
                    {list.map((t) => (
                      <div
                        key={t.id}
                        draggable={t.status !== 'completed'}
                        onDragStart={() => setDragTaskId(t.id)}
                        className={`p-2 rounded-lg border text-[11px] cursor-grab ${
                          t.status === 'completed'
                            ? 'bg-nexus-success/10 border-nexus-success/30 line-through text-nexus-text-muted'
                            : 'bg-nexus-elevated/60 border-nexus-border text-nexus-text'
                        }`}
                      >
                        <div className="font-medium line-clamp-2">{t.title}</div>
                        <div className="text-[10px] font-mono text-nexus-text-muted mt-0.5">{t.estimatedMinutes}m</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {view === 'month' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {monthDays.map((dk) => {
            const list = tasks.filter((t) => t.date === dk);
            const done = list.filter((t) => t.status === 'completed').length;
            return (
              <Card
                key={dk}
                padding="sm"
                className={`space-y-1 ${dk === todayKey ? 'border-nexus-accent' : ''}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropOnDate(dk)}
              >
                <div className="text-[11px] font-mono font-semibold text-nexus-text">{formatShortDate(dk)}</div>
                <div className="text-[10px] text-nexus-text-muted">
                  {list.length > 0 ? `${done}/${list.length} tasks` : 'Open'}
                </div>
                {list.length > 0 && (
                  <div className="h-1 rounded-full bg-nexus-bg-secondary overflow-hidden">
                    <div className="h-full bg-nexus-accent" style={{ width: `${Math.round((done / list.length) * 100)}%` }} />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {view === 'exams' && (
        <Card padding="md" className="space-y-3">
          <h2 className="text-sm font-bold text-nexus-text flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-nexus-accent" />
            Upcoming Examination Milestones
          </h2>
          {config.examDate ? (
            <div className="p-3 rounded-xl bg-nexus-accent/10 border border-nexus-accent/30 text-xs flex items-center justify-between">
              <span>Configured Target Exam Date: <strong>{config.examDate}</strong></span>
              <Badge variant="primary">{feasibility.daysUntilExam} day(s) remaining</Badge>
            </div>
          ) : (
            <p className="text-xs text-nexus-text-muted">Set your target exam date under Configure Plan to see countdown milestones.</p>
          )}
          <div className="divide-y divide-nexus-border/40 text-xs">
            {tasks.filter((t) => t.kind === 'mock_exam').map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between">
                <span>{m.title}</span>
                <span className="font-mono text-nexus-text-muted">{formatShortDate(m.date)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {view === 'subjects' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CCEE_SUBJECT_IDS.map((subId: Subject) => {
            const list = tasks.filter((t) => t.subject === subId);
            const totalMins = list.reduce((s, t) => s + t.estimatedMinutes, 0);
            return (
              <Card key={subId} padding="md" className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-nexus-text">{getSubjectShortTitle(subId)}</h3>
                  <Badge variant="outline" size="sm">{config.subjectPriorities[subId] || 'medium'}</Badge>
                </div>
                <p className="text-[11px] font-mono text-nexus-text-muted">
                  {list.length} scheduled task(s) · ~{totalMins} min planned
                </p>
                <div className="divide-y divide-nexus-border/40 text-xs">
                  {list.slice(0, 4).map((t) => (
                    <div key={t.id} className="py-1.5 flex justify-between gap-2">
                      <span className="truncate">{t.title}</span>
                      <span className="font-mono text-nexus-text-muted shrink-0">{formatShortDate(t.date)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
