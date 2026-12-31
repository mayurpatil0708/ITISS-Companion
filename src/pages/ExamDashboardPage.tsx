import React, { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  RotateCcw,
  Play,
  ShieldCheck,
  ShieldAlert,
  ClipboardCheck,
  Search,
  Key,
  Bookmark,
  BarChart3,
  GraduationCap,
  AlertCircle,
  CheckCircle2,
  FolderTree,
} from 'lucide-react';
import {
  ExamStage,
  EXAM_STAGES,
  getModulesByStage,
  ModuleDefinition,
  isModuleAvailable,
} from '@/data/module-registry';
import { CCEE_EXAM_BLUEPRINTS, ExamPaperBlueprint } from '@/data/exam-patterns';
import { getSubjectConfig } from '@/data/subject-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { useApp } from '@/context/AppContext';
import { AnalyticsService, OverallAnalytics } from '@/services/analytics/analytics.service';
import { QuizService } from '@/services/quiz/quiz.service';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AttemptRecord, Difficulty } from '@/types';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { formatStudyTime } from '@/utils/format';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  ShieldAlert,
  ClipboardCheck,
  ShieldCheck,
  Search,
  Key,
  BookOpen,
};

export const ExamDashboardPage: React.FC = () => {
  const { stage } = useParams<{ stage: string }>();
  const navigate = useNavigate();
  const { setStage } = useExamStage();
  const { profileId, updateProfileMeta, isCmceLoaded, loadCmceBanks } = useApp();

  const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({});
  const [totalStageQuestions, setTotalStageQuestions] = useState<number>(0);
  const [stageAnalytics, setStageAnalytics] = useState<OverallAnalytics | null>(null);
  const [recentAttempts, setRecentAttempts] = useState<AttemptRecord[]>([]);
  const [isLoadingCounts, setIsLoadingCounts] = useState<boolean>(true);
  const launchLock = useRef(false);
  const [launchingPaperId, setLaunchingPaperId] = useState<string | null>(null);
  const [paperError, setPaperError] = useState<string | null>(null);

  const isValidStage = stage === 'cmce' || stage === 'ccee';
  const currentStage = isValidStage ? (stage as ExamStage) : null;

  useEffect(() => {
    if (!stage || (stage !== 'cmce' && stage !== 'ccee')) {
      navigate('/', { replace: true });
      return;
    }
    setStage(stage as ExamStage);
    void updateProfileMeta({ lastVisitedStage: stage as ExamStage });
  }, [stage, navigate, setStage, updateProfileMeta]);

  useEffect(() => {
    if (!isValidStage || !currentStage) return;

    let isMounted = true;

    const loadDashboardData = async () => {
      try {
        setIsLoadingCounts(true);
        const stageModules = getModulesByStage(currentStage);
        const availableModules = stageModules.filter(
          (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
        );

        if (availableModules.length === 0) {
          if (isMounted) {
            setTotalStageQuestions(0);
            setQuestionCounts({});
            setStageAnalytics(null);
            setRecentAttempts([]);
          }
          return;
        }

        const currentProfileId = profileId;
        if (currentStage === 'cmce' && !questionRepository.isStageLoaded('cmce')) {
          await loadCmceBanks();
        }
        const [allQuestions, analytics, attempts] = await Promise.all([
          questionRepository.getAllQuestions(),
          AnalyticsService.getAnalytics(currentProfileId, { stage: currentStage }),
          questionRepository.getAllAttempts(currentProfileId),
        ]);
        if (!isMounted) return;

        const counts: Record<string, number> = {};
        let total = 0;
        for (const mod of availableModules) {
          if (mod.subjectMapping && mod.subjectMapping.length > 0) {
            const count = allQuestions.filter((q) =>
              mod.subjectMapping.includes(q.subject)
            ).length;
            counts[mod.id] = count;
            total += count;
          } else {
            counts[mod.id] = 0;
          }
        }

        const stageSubjects = new Set(availableModules.flatMap((m) => m.subjectMapping));
        const stageAttempts = attempts.filter(
          (att) =>
            att.examStage === currentStage ||
            att.items.some((item) => stageSubjects.has(item.originalQuestion.subject))
        );

        setQuestionCounts(counts);
        setTotalStageQuestions(total);
        setStageAnalytics(analytics);
        setRecentAttempts(stageAttempts.slice(0, 6));
      } catch (err) {
        console.error('Failed to load stage dashboard data:', err);
      } finally {
        if (isMounted) {
          setIsLoadingCounts(false);
        }
      }
    };

    loadDashboardData();

    return () => {
      isMounted = false;
    };
  }, [isValidStage, currentStage, profileId, isCmceLoaded, loadCmceBanks]);

  const handleLaunchBlueprint = async (bp: ExamPaperBlueprint) => {
    if (launchLock.current) return;
    launchLock.current = true;
    setPaperError(null);
    setLaunchingPaperId(bp.id);
    try {
      const attempt = await QuizService.createBlueprintAttempt(profileId, bp, {
        randomizeOptions: false,
      });
      navigate(`/quiz/${attempt.id}`);
    } catch (err) {
      setPaperError(err instanceof Error ? err.message : 'Unable to start mock paper.');
    } finally {
      launchLock.current = false;
      setLaunchingPaperId(null);
    }
  };

  if (!isValidStage || !currentStage) {
    return null;
  }

  const stageDef = EXAM_STAGES[currentStage];
  const modules: ModuleDefinition[] = getModulesByStage(currentStage);
  const availableModules = modules.filter(
    (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
  );
  const hasAvailableModules = availableModules.length > 0;
  const unfinished = recentAttempts.find(attempt => !attempt.isCompleted);
  const resumeSession = unfinished ? (
    <Link to={`/quiz/${unfinished.id}`} className="nexus-path-option">
      <span className="nexus-path-icon"><Play size={20} /></span>
      <span className="min-w-0 flex-1">
        <strong>Continue {unfinished.mode === 'exam' ? 'exam' : 'practice'}</strong>
        <small>{unfinished.title} · {unfinished.items.filter(item => item.selectedOptionId).length}/{unfinished.totalQuestions} answered</small>
      </span>
      <ArrowRight size={18} />
    </Link>
  ) : null;

  if (currentStage === 'cmce') {
    return (
      <div className="study-home">
        <section className="track-intro">
          <Link to="/" className="inline-flex items-center gap-2 text-sm"><ArrowLeft size={16}/> Examination stages</Link>
          <h1>{stageDef.name} Preparation</h1><p>{stageDef.fullName}</p>
          <div className="track-facts"><span>{modules.length} modules</span>
            <span>{hasAvailableModules ? (isLoadingCounts ? 'Loading question bank…' : totalStageQuestions.toLocaleString() + ' questions') : 'Curriculum preview'}</span>
          </div>
          {hasAvailableModules && <Link className="cover-action" to={`/${stage}/practice`}><Play size={16}/> Start practice</Link>}
        </section>
        {resumeSession}
        <section><h2 className="study-heading">Curriculum modules</h2>
          <div className="stage-pair">{modules.map(mod => {
            const ready = availableModules.includes(mod);
            const detail = <><span className="stage-icon"><BookOpen /></span><div><h3>{mod.name}</h3>
              <p>{mod.durationHours} hours · {mod.topicCount} syllabus topics</p><small>{ready ? (isLoadingCounts ? 'Loading questions…' : (questionCounts[mod.id] ?? 0).toLocaleString() + ' questions') : 'Coming soon'}</small></div></>;
            return ready ? <Link key={mod.id} className="stage-entry" to={`/${stage}/${mod.slug}`}>{detail}<ArrowRight size={18}/></Link>
              : <div key={mod.id} className="stage-entry">{detail}</div>;
          })}</div>
        </section>
        {hasAvailableModules && <nav className="study-tools" aria-label="More ways to study">
          <Link to={`/${stage}/exam`}><Clock/>Mock exam</Link><Link to={`/${stage}/review`}><RotateCcw/>Review mistakes</Link>
          <Link to={`/${stage}/topics`}><BookOpen/>Explore topics</Link>
          <Link to={`/${stage}/analytics`}><BarChart3/>Analytics</Link>
        </nav>}
      </div>
    );
  }

  // Enhanced CCEE Dashboard (PGCP-ITISS August 2026 technical structure)
  const revisionCount =
    (stageAnalytics?.uniqueIncorrectLatest ?? 0) + (stageAnalytics?.remainingQuestions ?? 0);
  const topTopics = (stageAnalytics?.topicBreakdown || [])
    .slice()
    .sort((a, b) => b.attempted - a.attempted || a.topic.localeCompare(b.topic))
    .slice(0, 6);

  return (
    <div className="study-home">
      {/* Intro Hero */}
      <section className="track-intro">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/" className="inline-flex items-center gap-2 text-sm hover:text-nexus-accent transition-colors">
            <ArrowLeft size={16} /> Examination stages
          </Link>
          <Badge variant="cyan" size="sm">Original Syllabus-Based Practice Bank</Badge>
        </div>
        <h1>{stageDef.name} Preparation</h1>
        <p>
          {stageDef.fullName} — PGCP-ITISS August 2026 technical theory structure (ITISS05, ITISS06, ITISS07). Aptitude is excluded from this bank.
        </p>
        <div className="track-facts flex-wrap">
          <span>{modules.length} technical subjects</span>
          <span>3 technical exam papers</span>
          <span>
            {isLoadingCounts
              ? 'Loading question bank…'
              : `${totalStageQuestions.toLocaleString()} questions`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-5">
          <Link className="cover-action !mt-0" to="/ccee/practice">
            <Play size={16} /> Start CCEE practice
          </Link>
          <Link
            to="/ccee/exam"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold border border-nexus-border bg-nexus-elevated hover:border-nexus-accent transition-colors"
          >
            <GraduationCap size={16} className="text-nexus-accent" /> Mock papers
          </Link>
        </div>
      </section>

      {resumeSession}
      {/* Real-data KPI Metrics */}
      <section aria-labelledby="ccee-progress-heading">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 id="ccee-progress-heading" className="study-heading !mb-0">Preparation snapshot</h2>
          {stageAnalytics && (
            <Badge variant={stageAnalytics.mastery.accuracyBand?.badgeVariant || 'default'} size="sm">
              {stageAnalytics.mastery.displayLabel}
            </Badge>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <Card padding="md">
            <span className="text-xs text-nexus-text-secondary">Unique Attempted</span>
            <div className="text-2xl font-bold font-mono text-nexus-text mt-1">
              {stageAnalytics?.distinctAttemptedQuestions ?? 0}
              <span className="text-xs font-sans text-nexus-text-muted ml-1">
                / {totalStageQuestions.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-nexus-text-muted mt-1">
              {stageAnalytics?.totalAnsweredEvents ?? 0} total answers · {(stageAnalytics?.remainingQuestions ?? totalStageQuestions).toLocaleString()} remaining
            </p>
          </Card>

          <Card padding="md">
            <span className="text-xs text-nexus-text-secondary">Correct / Incorrect</span>
            <div className="text-2xl font-bold font-mono mt-1 flex items-center gap-1.5">
              <span className="text-nexus-success">{stageAnalytics?.totalCorrectEvents ?? 0}</span>
              <span className="text-nexus-text-muted text-base">/</span>
              <span className="text-nexus-error">{stageAnalytics?.totalIncorrectEvents ?? 0}</span>
            </div>
            <p className="text-[11px] text-nexus-text-muted mt-1">
              {stageAnalytics?.uniqueIncorrectLatest ?? 0} currently needing review
            </p>
          </Card>

          <Card padding="md">
            <span className="text-xs text-nexus-text-secondary">Accuracy</span>
            <div className="text-2xl font-bold font-mono text-nexus-accent mt-1">
              {stageAnalytics && stageAnalytics.totalAnsweredEvents > 0
                ? `${stageAnalytics.overallAccuracyPct}%`
                : 'No attempts'}
            </div>
            <p className="text-[11px] text-nexus-text-muted mt-1">
              {stageAnalytics && stageAnalytics.totalAnsweredEvents > 0
                ? `First: ${stageAnalytics.firstAttemptAccuracyPct}% · Repeat: ${stageAnalytics.repeatAccuracyPct}% · ${formatStudyTime(stageAnalytics.totalStudyTimeSeconds)}`
                : 'First-attempt accuracy appears after practice'}
            </p>
          </Card>

          <Card padding="md">
            <span className="text-xs text-nexus-text-secondary">Revision & Bookmarks</span>
            <div className="text-2xl font-bold font-mono text-nexus-text mt-1 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-nexus-accent" />
              <span>{stageAnalytics?.bookmarkedCount ?? 0}</span>
            </div>
            <p className="text-[11px] text-nexus-text-muted mt-1">
              {revisionCount.toLocaleString()} unattempted or missed
            </p>
          </Card>
        </div>
      </section>

      {/* Five Technical Subjects */}
      <section aria-labelledby="ccee-subjects-heading">
        <h2 id="ccee-subjects-heading" className="study-heading">Five technical subjects</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => {
            const subjId = mod.subjectMapping[0];
            const cfg = getSubjectConfig(subjId);
            const stats = stageAnalytics?.subjectBreakdown[subjId];
            const SubIcon = ICON_MAP[mod.icon] || BookOpen;
            const totalQ = stats?.totalQuestions ?? questionCounts[mod.id] ?? 0;
            const uniqueAtt = stats?.attemptedQuestions ?? 0;
            const remaining = stats?.remainingQuestions ?? totalQ;
            const coveragePct = stats?.coveragePct ?? 0;
            const accuracyPct = stats?.accuracyPct ?? 0;

            return (
              <Card
                key={mod.id}
                padding="md"
                className={`flex flex-col justify-between gap-4 border-t-2 ${cfg?.borderTopClass || 'border-t-nexus-accent'}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`p-2 rounded-lg border ${cfg?.badgeColor || 'border-nexus-border bg-nexus-elevated'}`}>
                      <SubIcon className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {cfg?.paperCode && <Badge variant="outline" size="sm">{cfg.paperCode}</Badge>}
                      <Badge variant="default" size="sm" className="font-mono">
                        {isLoadingCounts ? '…' : `${totalQ} Qs`}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-nexus-text leading-snug">{mod.name}</h3>
                    <p className="text-xs text-nexus-text-secondary mt-1 line-clamp-2">{mod.description}</p>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-nexus-text-secondary">
                      <span>Unique progress: {uniqueAtt} / {totalQ}</span>
                      <span className="font-mono text-nexus-text">{coveragePct}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-nexus-elevated overflow-hidden">
                      <div
                        className="h-full bg-nexus-accent transition-all duration-300"
                        style={{ width: `${coveragePct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-nexus-text-muted pt-0.5">
                      <span>
                        Accuracy:{' '}
                        <strong className="font-mono text-nexus-text">
                          {stats && stats.totalAnswerEvents > 0 ? `${accuracyPct}%` : 'Not assessed'}
                        </strong>
                      </span>
                      <span>{remaining} left</span>
                    </div>
                    <div className="text-[11px] text-nexus-text-muted">
                      {stats?.mastery.displayLabel || 'Not yet assessed'}
                      {stats && stats.totalTopics > 0 ? ` · ${stats.coveredTopics}/${stats.totalTopics} bank topics` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-nexus-border/60">
                  <Link
                    to={`/ccee/${mod.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-nexus-elevated border border-nexus-border hover:border-nexus-accent hover:text-nexus-accent transition-colors"
                  >
                    Workspace <ArrowRight size={13} />
                  </Link>
                  <Link
                    to={`/ccee/${mod.slug}/practice`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-nexus-accent text-white dark:text-[#101316] hover:opacity-90 transition-opacity"
                  >
                    <Play size={12} /> Practice
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Three Technical Papers + Complete 120-Q Technical Mock */}
      <section aria-labelledby="ccee-papers-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="ccee-papers-heading" className="study-heading !mb-0">Technical examination papers</h2>
            <p className="text-xs text-nexus-text-secondary mt-1">
              Generated practice mocks enforce exact PGCP-ITISS August 2026 subject allocations without cross-subject substitution. Not separate unseen official papers.
            </p>
          </div>
          <Link to="/ccee/exam" className="text-xs font-semibold text-nexus-accent hover:underline">
            All mock options →
          </Link>
        </div>

        {paperError && (
          <div role="alert" className="p-3 rounded-lg border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{paperError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CCEE_EXAM_BLUEPRINTS.map((bp) => (
            <Card key={bp.id} padding="md" className="flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={bp.badgeVariant} size="sm">{bp.code}</Badge>
                  <span className="text-[11px] font-mono text-nexus-text-muted">
                    {bp.totalQuestions} MCQs · {bp.timeLimitMinutes} min
                  </span>
                </div>
                <h3 className="text-sm font-bold text-nexus-text">{bp.title}</h3>
                <p className="text-xs text-nexus-text-secondary leading-relaxed">{bp.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {bp.allocations.map((alloc) => (
                    <span
                      key={alloc.subject}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-nexus-elevated border border-nexus-border text-nexus-text-secondary"
                    >
                      {getSubjectConfig(alloc.subject)?.shortTitle || alloc.subject}: {alloc.count}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-nexus-border/60 gap-2">
                <span className="text-[10px] text-nexus-text-muted">Practice mock from bank</span>
                <Button
                  size="sm"
                  variant={bp.isFullTechnicalMock ? 'primary' : 'secondary'}
                  isLoading={launchingPaperId === bp.id}
                  icon={<Play className="w-3 h-3 fill-current" />}
                  onClick={() => void handleLaunchBlueprint(bp)}
                >
                  Start {bp.code}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Difficulty & Topic Progress + Recent Attempts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Difficulty-wise performance */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-nexus-text">Difficulty-wise performance</h3>
            <Link to="/ccee/analytics" className="text-xs text-nexus-accent hover:underline">
              Full analytics →
            </Link>
          </div>
          <div className="space-y-3">
            {(['foundational', 'intermediate', 'advanced'] as Difficulty[]).map((d) => {
              const ds = stageAnalytics?.difficultyBreakdown[d];
              const total = ds?.total ?? 0;
              const uniqueAtt = ds?.uniqueAttempted ?? 0;
              const acc = ds?.accuracyPct ?? 0;
              return (
                <div key={d} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize font-medium text-nexus-text">{d}</span>
                    <span className="font-mono text-nexus-text-muted">
                      {uniqueAtt}/{total} explored · {ds && ds.attempted > 0 ? `${acc}% accuracy` : 'Not assessed'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-nexus-elevated overflow-hidden">
                    <div
                      className="h-full bg-nexus-accent transition-all duration-300"
                      style={{ width: `${total > 0 ? Math.round((uniqueAtt / total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Topic progress summary */}
          <div className="pt-3 border-t border-nexus-border/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                Topic progress ({stageAnalytics?.topicBreakdown.length ?? 0} bank topics)
              </span>
              <Link to="/ccee/topics" className="text-xs text-nexus-accent hover:underline">
                Explore all →
              </Link>
            </div>
            {topTopics.length === 0 ? (
              <p className="text-xs text-nexus-text-muted">Topics load automatically once question banks finish syncing.</p>
            ) : (
              <div className="space-y-1.5">
                {topTopics.map((tp) => (
                  <div key={tp.topic} className="flex items-center justify-between text-xs gap-2">
                    <span className="truncate text-nexus-text-secondary">{tp.topic}</span>
                    <span className="font-mono text-[11px] text-nexus-text-muted shrink-0">
                      {tp.uniqueAttempted}/{tp.totalQuestions}
                      {tp.attempted > 0 ? ` · ${tp.accuracyPct}%` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Recent CCEE Attempts */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-nexus-text">Recent CCEE attempts</h3>
            <Link to="/ccee/review" className="text-xs text-nexus-accent hover:underline">
              Review mistakes →
            </Link>
          </div>
          {recentAttempts.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-nexus-border rounded-lg text-xs text-nexus-text-muted">
              <CheckCircle2 className="w-7 h-7 mx-auto mb-2 text-nexus-text-muted/60" />
              <p className="font-medium text-nexus-text">No CCEE attempts recorded yet</p>
              <p className="mt-1">Launch any subject practice or technical mock paper to track real progress.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentAttempts.map((att) => (
                <Link
                  key={att.id}
                  to={att.isCompleted ? `/results/${att.id}` : `/quiz/${att.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-nexus-elevated/50 border border-nexus-border hover:border-nexus-accent/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-nexus-text truncate">{att.title}</div>
                    <div className="text-[11px] text-nexus-text-muted mt-0.5">
                      {new Date(att.startedAt).toLocaleDateString()} · {att.totalQuestions} Qs ·{' '}
                      {att.isCompleted ? 'Completed' : 'In progress'}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-xs">
                    {att.score ? (
                      <Badge variant={att.score.accuracyPct >= 70 ? 'success' : 'warning'} size="sm">
                        {att.score.accuracyPct}%
                      </Badge>
                    ) : (
                      <Badge variant="cyan" size="sm">Resume</Badge>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Quick Tools */}
      <nav className="study-tools" aria-label="More ways to study">
        <Link to="/ccee/exam"><Clock />Mock papers</Link>
        <Link to="/ccee/review"><RotateCcw />Review mistakes</Link>
        <Link to="/ccee/topics"><FolderTree />Explore topics</Link>
        <Link to="/ccee/analytics"><BarChart3 />CCEE analytics</Link>
        <Link to="/ccee/question-bank"><BookOpen />Question bank</Link>
      </nav>
    </div>
  );
};
