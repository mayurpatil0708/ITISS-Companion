import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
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
import { ExamStage, Question } from '@/types';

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
  const { profileId } = useApp();

  const initialStage: ExamStage =
    routeStage === 'ccee' ||
    location.pathname.startsWith('/ccee') ||
    ['ndc', 'ca', 'sc', 'cf', 'pki'].includes(moduleSlug || '')
      ? 'ccee'
      : 'cmce';

  const [activeStage, setActiveStage] = useState<ExamStage>(initialStage);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const matched = getExamBlueprintForModuleSlug(initialStage, moduleSlug);
    if (matched) return matched.id;
    return initialStage === 'ccee' ? 'itiss05' : 'cmce-standard';
  });
  const [randomizeOptions, setRandomizeOptions] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);

  useEffect(() => {
    setActiveStage(initialStage);
    const matched = getExamBlueprintForModuleSlug(initialStage, moduleSlug);
    setSelectedId(matched?.id || (initialStage === 'ccee' ? 'itiss05' : 'cmce-standard'));
  }, [initialStage, moduleSlug]);

  useEffect(() => {
    let mounted = true;
    questionRepository
      .getAllQuestions()
      .then((qs) => {
        if (mounted) setAllQuestions(qs);
      })
      .catch(console.error);
    return () => {
      mounted = false;
    };
  }, []);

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

  // Check real pool availability per allocation so shortfalls are visible upfront
  const getAllocationAvailability = (bp: ExamPaperBlueprint) => {
    return bp.allocations.map((alloc) => {
      const available = allQuestions.filter((q) => matchesSubjectFilter(q.subject, alloc.subject)).length;
      return {
        ...alloc,
        available,
        sufficient: available >= alloc.count,
      };
    });
  };

  const selectedAvailability = selectedBlueprint ? getAllocationAvailability(selectedBlueprint) : [];
  const canLaunchSelected =
    allQuestions.length > 0 && selectedAvailability.every((a) => a.sufficient);

  const startMockExam = async () => {
    if (!selectedBlueprint) return;
    setLaunchError(null);
    setIsLaunching(true);
    try {
      const attempt = await QuizService.createBlueprintAttempt(profileId, selectedBlueprint, {
        randomizeOptions,
      });
      navigate(`/quiz/${attempt.id}`);
    } catch (e: unknown) {
      console.error(e);
      setLaunchError(e instanceof Error ? e.message : 'Failed to initialize mock exam');
      setIsLaunching(false);
    }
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
          setLaunchError(null);
        }}
        className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between ${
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
          <span>{bp.totalQuestions} MCQs • {bp.timeLimitMinutes} Mins</span>
          {hasShortfall && <span className="text-nexus-error font-semibold">Pool short</span>}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-12">
      {/* Header & Stage Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Mock exam</h1>
          <p className="workspace-description">
            Choose an examination paper pattern and complete a timed assessment with strict subject allocations.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full bg-nexus-surface border border-nexus-border">
          {(['ccee', 'cmce'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setActiveStage(st);
                setSelectedId(st === 'ccee' ? 'itiss05' : 'cmce-standard');
                setLaunchError(null);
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

      {/* Exam Standards Card */}
      <Card variant="elevated" padding="lg" className="border-t-2 border-t-amber-400">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-lg bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 flex-shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-nexus-text">
                {activeStage === 'ccee'
                  ? 'PGCP-ITISS August 2026 CCEE Technical Pattern'
                  : 'CMCE Practice Examination Pattern'}
              </h2>
              <Badge variant="outline" size="sm">Generated Practice Mock</Badge>
            </div>
            <p className="text-xs text-nexus-text-secondary mt-1 leading-relaxed">
              {selectedBlueprint?.poolDisclaimer ||
                'Generated practice mocks sample without duplicates from the local question bank. They are not unique, unseen official examination papers.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs font-mono">
              <div className="p-2.5 rounded bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">TIME ALLOTTED</span>
                <span className="text-nexus-text font-bold">{selectedBlueprint?.timeLimitMinutes ?? 45} Minutes</span>
              </div>
              <div className="p-2.5 rounded bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">TOTAL QUESTIONS</span>
                <span className="text-nexus-text font-bold">{selectedBlueprint?.totalQuestions ?? 40} MCQs</span>
              </div>
              <div className="p-2.5 rounded bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">PASS BENCHMARK</span>
                <span className="text-nexus-cyan font-bold">70% Target</span>
              </div>
              <div className="p-2.5 rounded bg-nexus-surface border border-nexus-border">
                <span className="text-nexus-text-muted block text-[10px]">NEGATIVE MARKING</span>
                <span className="text-nexus-text font-bold">None</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {activeStage === 'ccee' ? (
        <>
          {/* CCEE Official Technical Paper Patterns */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                Technical Papers (ITISS05, ITISS06, ITISS07 & Complete 120-Q)
              </label>
              <span className="text-[11px] text-nexus-text-muted">Aptitude excluded</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CCEE_EXAM_BLUEPRINTS.map(renderBlueprintCard)}
            </div>
          </div>

          {/* Individual Subject Practice Mocks */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block">
              Individual CCEE Subject Mocks
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CCEE_SUBJECT_MOCK_BLUEPRINTS.map(renderBlueprintCard)}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block">
            Choose CMCE Examination Preset
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CMCE_EXAM_BLUEPRINTS.map(renderBlueprintCard)}
          </div>
        </div>
      )}

      {/* Distinction Notice & Options */}
      <Card padding="md" className="bg-nexus-elevated/40 space-y-3">
        <div className="flex items-start gap-2.5 text-xs text-nexus-text-secondary">
          <Info className="w-4 h-4 text-nexus-accent shrink-0 mt-0.5" />
          <p>
            <strong className="text-nexus-text">About Practice Mocks vs Official Papers:</strong> These mock exams dynamically draw non-duplicate questions from the stored{' '}
            {activeStage === 'ccee' ? 'original syllabus-based CCEE practice banks' : 'CMCE question banks'} strictly respecting each paper&apos;s subject allocation. They are generated practice mocks, not separately curated unseen official papers.
          </p>
        </div>
        <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={randomizeOptions}
              onChange={(e) => setRandomizeOptions(e.target.checked)}
              className="rounded text-nexus-accent focus:ring-nexus-accent"
            />
            <span>Shuffle answer options (original option IDs & answer keys remain preserved)</span>
          </label>
        </div>
      </Card>

      {/* Instructions & Guidelines */}
      <Card padding="md" className="bg-nexus-elevated/30">
        <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-2 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-nexus-cyan" />
          Candidate Guidelines
        </h3>
        <ul className="space-y-1.5 text-xs text-nexus-text-secondary list-disc pl-4">
          <li>Correct answers and explanations remain strictly hidden until you submit the examination.</li>
          <li>Combined mocks never silently substitute questions from another subject if a pool is insufficient.</li>
          <li>No duplicate question appears within the same generated mock paper.</li>
          <li>Progress and elapsed time save automatically across page refreshes.</li>
        </ul>
      </Card>

      {launchError && (
        <div role="alert" className="p-3 rounded-lg border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{launchError}</span>
        </div>
      )}

      {/* Action CTA */}
      <div className="flex justify-end pt-2">
        <Button
          variant="primary"
          size="lg"
          isLoading={isLaunching}
          disabled={!canLaunchSelected}
          icon={<Play className="w-4 h-4 fill-current" />}
          onClick={startMockExam}
        >
          Begin {selectedBlueprint?.code} Mock ({selectedBlueprint?.totalQuestions} MCQs)
        </Button>
      </div>
    </div>
  );
};
