import React, { useRef, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation, Link } from 'react-router-dom';
import {
  GraduationCap,
  ShieldCheck,
  Play,
  Network,
  Code2,
  Monitor,
  Cloud,
  Sparkles,
  ShieldAlert,
  ClipboardCheck,
  Search,
  Key,
  AlertCircle,
  Info,
  Lock,
  History,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useApp } from '@/context/AppContext';
import { QuizService } from '@/services/quiz/quiz.service';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import {
  CCEE_EXAM_BLUEPRINTS,
  CCEE_SUBJECT_MOCK_BLUEPRINTS,
  CMCE_EXAM_BLUEPRINTS,
  ExamPaperBlueprint,
  getExamBlueprintForModuleSlug,
} from '@/data/exam-patterns';
import { getSubjectConfig, matchesSubjectFilter } from '@/data/subject-registry';
import { AttemptRecord, ExamStage, MockSetId, Question } from '@/types';
import { formatShortDate } from '@/utils/dates';

const BLUEPRINT_ICON: Record<string, React.FC<{ className?: string }>> = {
  itiss05: ShieldAlert,
  itiss06: ShieldCheck,
  itiss07: Key,
  'ccee-full-technical': GraduationCap,
  'ccee-subject-ndc': ShieldAlert,
  'ccee-subject-compliance-audit': ClipboardCheck,
  'ccee-subject-cyber-forensics': Search,
  'ccee-subject-pki': Key,
  'cmce-standard': Sparkles,
  fcn: Network,
  pc: Code2,
  cosa: Monitor,
  iimd: Cloud,
};

export const MockExamPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { stage: routeStage, moduleSlug } = useParams<{ stage?: string; moduleSlug?: string }>();
  const { profileId, profileMeta, isCmceLoaded, loadCmceBanks } = useApp();

  const initialStage: ExamStage =
    routeStage === 'cmce' || location.pathname.startsWith('/cmce') ? 'cmce' : 'ccee';

  const [activeStage, setActiveStage] = useState<ExamStage>(initialStage);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const requested = new URLSearchParams(location.search).get('paper');
    if (initialStage === 'ccee' && requested && ['itiss05','itiss06','itiss07'].includes(requested)) return requested;
    const matched = getExamBlueprintForModuleSlug(initialStage, moduleSlug);
    if (matched) return matched.id;
    return initialStage === 'ccee' ? 'itiss05' : 'cmce-standard';
  });
  const [randomizeOptions, setRandomizeOptions] = useState(false);
  const [customMinutes, setCustomMinutes] = useState<number | ''>('');
  const launchLock = useRef(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [reservedSetA, setReservedSetA] = useState<Question[]>([]);
  const [reservedSetB, setReservedSetB] = useState<Question[]>([]);
  const [mockHistory, setMockHistory] = useState<AttemptRecord[]>([]);

  useEffect(() => {
    setActiveStage(initialStage);
    const matched = getExamBlueprintForModuleSlug(initialStage, moduleSlug);
    const requested = new URLSearchParams(location.search).get('paper');
    setSelectedId(initialStage === 'ccee' && requested && ['itiss05','itiss06','itiss07'].includes(requested) ? requested : matched?.id || (initialStage === 'ccee' ? 'itiss05' : 'cmce-standard'));
  }, [initialStage, moduleSlug, location.search]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      questionRepository.getAllQuestions(),
      questionRepository.getReservedMockQuestions('set-a'),
      questionRepository.getReservedMockQuestions('set-b'),
      questionRepository.getAllAttempts(profileId),
    ])
      .then(([qs, setA, setB, attempts]) => {
        if (!mounted) return;
        setAllQuestions(qs);
        setReservedSetA(setA);
        setReservedSetB(setB);
        setMockHistory(attempts.filter((a) => a.mode === 'exam' && a.isCompleted).slice(0, 6));
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, [profileId, isCmceLoaded]);

  const stageBlueprints: ExamPaperBlueprint[] = useMemo(() => {
    if (activeStage === 'ccee') {
      return [...CCEE_EXAM_BLUEPRINTS, ...CCEE_SUBJECT_MOCK_BLUEPRINTS];
    }
    return CMCE_EXAM_BLUEPRINTS;
  }, [activeStage]);

  const selectedBlueprint = useMemo(
    () => stageBlueprints.find((bp) => bp.id === selectedId) || stageBlueprints[0],
    [stageBlueprints, selectedId]
  );

  const getAllocationAvailability = (bp: ExamPaperBlueprint, pool: Question[] = allQuestions) =>
    bp.allocations.map((alloc) => {
      const available = pool.filter((q) => matchesSubjectFilter(q.subject, alloc.subject)).length;
      return { ...alloc, available, sufficient: available >= alloc.count };
    });

  const selectedAvailability = selectedBlueprint ? getAllocationAvailability(selectedBlueprint) : [];
  const canLaunchSelected =
    allQuestions.length > 0 && selectedAvailability.every((a) => a.sufficient);

  const effectiveMinutes =
    typeof customMinutes === 'number' && customMinutes >= 5
      ? Math.min(240, customMinutes)
      : selectedBlueprint?.timeLimitMinutes ?? 45;

  const startMockExam = async () => {
    if (!selectedBlueprint || launchLock.current) return;
    launchLock.current = true;
    setLaunchError(null);
    setIsLaunching(true);
    try {
      const blueprintToRun: ExamPaperBlueprint = {
        ...selectedBlueprint,
        timeLimitMinutes: effectiveMinutes,
      };
      const attempt = await QuizService.createBlueprintAttempt(profileId, blueprintToRun, {
        randomizeOptions,
      });
      navigate(`/quiz/${attempt.id}`);
    } catch (e: unknown) {
      setLaunchError(e instanceof Error ? e.message : 'Failed to initialize mock exam');
      setIsLaunching(false);
    } finally { launchLock.current = false; }
  };

  const startReservedMock = async (mockSetId: MockSetId, bp: ExamPaperBlueprint) => {
    if (launchLock.current) return;
    launchLock.current = true;
    setLaunchError(null);
    setIsLaunching(true);
    try {
      const attempt = await QuizService.createReservedMockAttempt(profileId, bp, mockSetId, {
        randomizeOptions,
      });
      navigate(`/quiz/${attempt.id}`);
    } catch (e: unknown) {
      setLaunchError(e instanceof Error ? e.message : 'Failed to launch reserved mock exam');
      setIsLaunching(false);
    } finally { launchLock.current = false; }
  };

  const renderBlueprintCard = (bp: ExamPaperBlueprint) => {
    const Icon = BLUEPRINT_ICON[bp.id] || GraduationCap;
    const isSelected = selectedBlueprint?.id === bp.id;
    const availability = getAllocationAvailability(bp);
    const hasShortfall = allQuestions.length > 0 && availability.some((a) => !a.sufficient);

    return (
      <button
        key={bp.id}
        type="button"
        onClick={() => {
          setSelectedId(bp.id);
          setCustomMinutes('');
          setLaunchError(null);
        }}
        className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between ${
          isSelected
            ? 'bg-nexus-accent/15 border-nexus-accent shadow-xs'
            : 'bg-nexus-surface border-nexus-border hover:bg-nexus-elevated'
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <Badge variant={bp.badgeVariant} size="sm">{bp.code}</Badge>
            <Icon className="w-4 h-4 text-nexus-accent shrink-0" />
          </div>
          <h3 className="text-sm font-bold text-nexus-text">{bp.title}</h3>
          <p className="text-[11px] text-nexus-text-secondary mt-1 leading-relaxed">{bp.description}</p>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {availability.map((alloc) => (
              <span
                key={alloc.subject}
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  allQuestions.length > 0 && !alloc.sufficient
                    ? 'border-nexus-error/40 bg-nexus-error/10 text-nexus-error'
                    : 'border-nexus-border bg-nexus-elevated text-nexus-text-secondary'
                }`}
              >
                {getSubjectConfig(alloc.subject)?.shortTitle || alloc.subject}: {alloc.count}
                {allQuestions.length > 0 ? ` (${alloc.available} avail)` : ''}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-nexus-border/60 flex items-center justify-between text-[11px] font-mono text-nexus-text-muted">
          <span>{bp.totalQuestions} MCQs · {bp.timeLimitMinutes}m default</span>
          {hasShortfall && <span className="text-nexus-error font-semibold">Pool short</span>}
        </div>
      </button>
    );
  };

  const renderReservedSetCard = (setId: MockSetId, label: string, questions: Question[]) => {
    const exposed = (profileMeta.exposedMockSets || []).includes(setId);
    const ready = questions.length >= 120;

    return (
      <Card key={setId} padding="md" className="space-y-3 border-t-2 border-t-nexus-accent">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-nexus-text">{label}</h3>
              <Badge variant={ready ? 'success' : 'outline'} size="sm">
                {ready ? 'Ready (120 Qs)' : `${questions.length} / 120 populated`}
              </Badge>
              {exposed && <Badge variant="warning" size="sm">Exposed</Badge>}
            </div>
            <p className="text-[11px] text-nexus-text-secondary mt-1">
              ITISS05 (30 NDC + 10 CA) · ITISS06 (40 SC) · ITISS07 (20 CF + 20 PKI). Excluded from practice, search, and Topic Explorer.
            </p>
          </div>
          <Lock className="w-4 h-4 text-nexus-accent shrink-0 mt-0.5" />
        </div>

        {ready ? (
          <div className="flex flex-wrap gap-2">
            {CCEE_EXAM_BLUEPRINTS.map((bp) => (
              <Button
                key={bp.id}
                size="sm"
                variant={bp.isFullTechnicalMock ? 'primary' : 'outline'}
                disabled={isLaunching}
                onClick={() => void startReservedMock(setId, bp)}
              >
                {bp.code} ({bp.totalQuestions})
              </Button>
            ))}
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-nexus-elevated/40 border border-dashed border-nexus-border text-[11px] text-nexus-text-muted">
            Holdout schema and strict IndexedDB store isolation are active, but no verified unseen questions have been loaded for {label}.
            Place validated JSON files into the reserved bank store without copying practice questions.
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Mock examinations</h1>
          <p className="workspace-description">
            Timed simulations with strict subject allocations, locked pause, deadline persistence, and honest scoring.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full bg-nexus-surface border border-nexus-border self-start sm:self-auto">
          {(['ccee', 'cmce'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setActiveStage(st);
                setSelectedId(st === 'ccee' ? 'itiss05' : 'cmce-standard');
                setLaunchError(null);
                if (st === 'cmce' && !isCmceLoaded) {
                  void loadCmceBanks();
                }
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                activeStage === st
                  ? 'bg-nexus-accent text-white dark:text-[#101316]'
                  : 'text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              {st.toUpperCase()} Papers
            </button>
          ))}
        </div>
      </div>

      {/* Reserved Unseen Mock Sets (CCEE) */}
      {activeStage === 'ccee' && (
        <section className="space-y-3" aria-labelledby="reserved-mock-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="reserved-mock-heading" className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
              Reserved Unseen Mock Question Sets (Holdout Isolation)
            </h2>
            <span className="text-[11px] text-nexus-text-muted">Static-site note: server delivery is needed for hard holdout secrecy</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderReservedSetCard('set-a', 'Mock Set A (Reserved 120)', reservedSetA)}
            {renderReservedSetCard('set-b', 'Mock Set B (Reserved 120)', reservedSetB)}
          </div>
        </section>
      )}

      {/* Selected Paper Summary */}
      <Card variant="elevated" padding="lg" className="border-t-2 border-t-amber-400">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-500 flex-shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-nexus-text">{selectedBlueprint?.title}</h2>
              <Badge variant="outline" size="sm">Configurable Practice Simulation</Badge>
            </div>
            <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
              {selectedBlueprint?.poolDisclaimer} Timer durations, target threshold, and marking settings are configurable platform defaults — not claimed as official C-DAC rules.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">DURATION</span>
                <span className="text-nexus-text font-bold">{effectiveMinutes} Min</span>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">QUESTIONS</span>
                <span className="text-nexus-text font-bold">{selectedBlueprint?.totalQuestions ?? 40} MCQs</span>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">PAUSE</span>
                <span className="text-nexus-warning font-bold">Locked</span>
              </div>
              <div className="p-2.5 rounded-lg bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">FEEDBACK</span>
                <span className="text-nexus-text font-bold">After Submit</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {activeStage === 'ccee' ? (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                Practice-Bank Paper Simulations (ITISS05, ITISS06, ITISS07 & Full 120)
              </label>
              <span className="text-[11px] text-nexus-text-muted">Aptitude excluded</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CCEE_EXAM_BLUEPRINTS.map(renderBlueprintCard)}
            </div>
          </div>
          <div className="space-y-3">
            <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block">
              Focused Subject Timed Mocks (Not Full Paper Simulations)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CCEE_SUBJECT_MOCK_BLUEPRINTS.map(renderBlueprintCard)}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block">
            CMCE Examination Presets
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CMCE_EXAM_BLUEPRINTS.map(renderBlueprintCard)}
          </div>
        </div>
      )}

      {/* Options */}
      <Card padding="md" className="bg-nexus-elevated/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={randomizeOptions}
              onChange={(e) => setRandomizeOptions(e.target.checked)}
              className="rounded text-nexus-accent focus:ring-nexus-accent"
            />
            <span>Shuffle answer options (original option IDs & keys preserved)</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-nexus-text-secondary">
            <span>Custom timer (min):</span>
            <input
              type="number"
              min={5}
              max={240}
              placeholder={String(selectedBlueprint?.timeLimitMinutes ?? 45)}
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value ? Number(e.target.value) : '')}
              className="w-20 px-2 py-1 rounded-lg bg-nexus-surface border border-nexus-border text-xs font-mono text-nexus-text"
            />
          </label>
        </div>
        <div className="flex items-start gap-2 text-[11px] text-nexus-text-muted pt-2 border-t border-nexus-border/60">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-nexus-accent" />
          <span>Answers and explanations stay hidden until submission. Timer persists across refresh and auto-submits once at 00:00.</span>
        </div>
      </Card>

      {launchError && (
        <div role="alert" className="p-3 rounded-xl border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{launchError}</span>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          variant="primary"
          size="lg"
          isLoading={isLaunching}
          disabled={!canLaunchSelected}
          icon={<Play className="w-4 h-4 fill-current" />}
          onClick={() => void startMockExam()}
        >
          Begin {selectedBlueprint?.code} Mock ({selectedBlueprint?.totalQuestions} MCQs · {effectiveMinutes}m)
        </Button>
      </div>

      {/* Recent Mock History */}
      {mockHistory.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-nexus-accent" />
              Recent Mock History
            </h3>
            <Link to="/ccee/readiness" className="text-xs text-nexus-accent hover:underline">
              View Exam Readiness →
            </Link>
          </div>
          <div className="divide-y divide-nexus-border/40">
            {mockHistory.map((att) => (
              <Link
                key={att.id}
                to={`/results/${att.id}`}
                className="py-2.5 flex items-center justify-between gap-3 text-xs hover:text-nexus-accent transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-nexus-text truncate flex items-center gap-2">
                    <span>{att.title}</span>
                    {att.isReservedMock && (
                      <Badge variant="cyan" size="sm">
                        {att.isFirstExposureMock ? 'First Exposure' : 'Repeat'}
                      </Badge>
                    )}
                  </div>
                  <span className="text-[11px] text-nexus-text-muted">
                    {formatShortDate(att.submittedAt || att.startedAt)} · {att.totalQuestions} Qs
                    {att.submittedVia === 'timeout' ? ' · Auto-submitted' : ''}
                  </span>
                </div>
                {att.score && (
                  <Badge variant={att.score.accuracyPct >= 70 ? 'success' : 'warning'} size="sm" className="font-mono">
                    {att.score.accuracyPct}%
                  </Badge>
                )}
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
