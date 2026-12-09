import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  CheckCircle2,
  Lock,
  ChevronRight,
  Sparkles,
  BarChart3,
  GraduationCap,
  RotateCcw,
  Play,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import {
  ExamStage,
  EXAM_STAGES,
  getModulesByStage,
  ModuleDefinition,
  isModuleAvailable,
} from '@/data/module-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { Question } from '@/types';

export const ExamDashboardPage: React.FC = () => {
  const { stage } = useParams<{ stage: string }>();
  const navigate = useNavigate();
  const { setStage } = useExamStage();

  const [questionCounts, setQuestionCounts] = useState<Record<string, number>>({});
  const [totalStageQuestions, setTotalStageQuestions] = useState<number>(0);
  const [isLoadingCounts, setIsLoadingCounts] = useState<boolean>(true);

  const isValidStage = stage === 'cmce' || stage === 'ccee';
  const currentStage = isValidStage ? (stage as ExamStage) : null;

  useEffect(() => {
    if (!stage || (stage !== 'cmce' && stage !== 'ccee')) {
      navigate('/', { replace: true });
      return;
    }
    setStage(stage as ExamStage);
  }, [stage, navigate, setStage]);

  useEffect(() => {
    if (!isValidStage || !currentStage) return;

    let isMounted = true;

    const loadQuestionCounts = async () => {
      try {
        setIsLoadingCounts(true);
        const stageModules = getModulesByStage(currentStage);
        const availableModules = stageModules.filter(
          (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
        );

        if (availableModules.length === 0) {
          if (isMounted) setIsLoadingCounts(false);
          return;
        }

        const allQuestions: Question[] = await questionRepository.getAllQuestions();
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

        setQuestionCounts(counts);
        setTotalStageQuestions(total || (currentStage === 'cmce' ? 7782 : 0));
      } catch (err) {
        console.error('Failed to load question counts:', err);
      } finally {
        if (isMounted) {
          setIsLoadingCounts(false);
        }
      }
    };

    loadQuestionCounts();

    return () => {
      isMounted = false;
    };
  }, [isValidStage, currentStage]);

  if (!isValidStage || !currentStage) {
    return null;
  }

  const stageDef = EXAM_STAGES[currentStage];
  const modules: ModuleDefinition[] = getModulesByStage(currentStage);
  const availableModules = modules.filter(
    (m) => m.contentStatus === 'available' || isModuleAvailable(m.id)
  );
  const hasAvailableModules = availableModules.length > 0;

  return (
    <div className="w-full max-w-6xl mx-auto py-8 sm:py-12 px-4 sm:px-6 lg:px-8 space-y-12 animate-fadeIn select-none">
      {/* Navigation & Header */}
      <section className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-nexus-text-muted hover:text-nexus-text transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Platform Overview</span>
        </Link>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-nexus-text-secondary text-xs font-mono tracking-wider uppercase shadow-subtle">
            <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />
            <span>{currentStage.toUpperCase()} Track • CDAC PGCP-ITISS</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-nexus-text tracking-tight">
            {stageDef.name} Preparation
          </h1>
          <p className="text-lg sm:text-xl font-medium text-nexus-text-secondary">
            {stageDef.fullName}
          </p>
        </div>

        <p className="text-sm sm:text-base text-nexus-text-muted max-w-3xl leading-relaxed">
          {stageDef.description}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs font-mono">
          <span className="px-3 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-nexus-text-secondary">
            {stageDef.moduleCount} Modules
          </span>
          <span className="px-3 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-nexus-text-secondary">
            {stageDef.timing}
          </span>
          {hasAvailableModules && (
            <span className="px-3 py-1 rounded-full bg-nexus-accent/15 border border-nexus-accent/25 text-nexus-accent font-semibold">
              {availableModules.length} Modules Available
            </span>
          )}
          {totalStageQuestions > 0 && (
            <span className="px-3 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-nexus-text-secondary">
              {totalStageQuestions.toLocaleString()} Total Questions
            </span>
          )}
        </div>
      </section>

      {/* Modules Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
            Curriculum Modules
          </h2>
          <span className="text-xs text-nexus-text-muted font-mono">Select a module workspace</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {modules.map((mod, idx) => {
            const isAvailable = mod.contentStatus === 'available';
            const count = questionCounts[mod.id] ?? 0;

            return (
              <div
                key={mod.id}
                onClick={() => {
                  if (isAvailable) {
                    navigate(`/${stage}/${mod.slug}`);
                  }
                }}
                className={`group rounded-3xl bg-nexus-surface border p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 glass-sheen ${
                  isAvailable
                    ? 'border-nexus-border hover:border-nexus-border-strong hover:bg-nexus-elevated cursor-pointer shadow-card hover:shadow-elevated hover:-translate-y-0.5'
                    : 'border-nexus-border/50 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-nexus-text-muted font-bold">
                      MODULE 0{idx + 1}
                    </span>
                    {isAvailable ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-accent/15 border border-nexus-accent/25 text-nexus-accent text-xs font-mono font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-elevated text-nexus-text-muted border border-nexus-border text-xs font-mono">
                        <Lock className="w-3.5 h-3.5" /> Coming Soon
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-nexus-text tracking-tight group-hover:text-nexus-accent transition-colors">
                      {mod.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-nexus-text-secondary mt-2 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 text-xs font-mono text-nexus-text-secondary">
                    <span className="px-2.5 py-1 rounded-lg bg-nexus-elevated border border-nexus-border/50">
                      {mod.durationHours} Hours
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-nexus-elevated border border-nexus-border/50">
                      {mod.topicCount} Topics
                    </span>
                    {isAvailable && (
                      <span className="px-2.5 py-1 rounded-lg bg-nexus-elevated border border-nexus-border/50 text-nexus-text">
                        {isLoadingCounts ? '...' : `${count.toLocaleString()} Questions`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-nexus-border flex items-center justify-between">
                  <span className="text-xs font-mono text-nexus-text-muted">
                    {isAvailable ? 'Comprehensive materials included' : 'Scheduled for later phase'}
                  </span>
                  {isAvailable ? (
                    <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-nexus-accent hover:bg-nexus-accent-hover text-white dark:text-[#101316] text-xs font-bold tracking-wide transition-all shadow-md group-hover:translate-x-0.5 active:scale-[0.98]">
                      Open Workspace
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span className="text-xs font-mono text-nexus-text-muted italic flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage-Level Rapid Tools */}
      {hasAvailableModules && (
        <section className="space-y-4 pt-4 border-t border-nexus-border">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
              Stage Practice Tools
            </h2>
            <span className="text-xs text-nexus-text-muted font-mono">Comprehensive stage prep</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div
              onClick={() => navigate(`/${stage}/practice`)}
              className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-6 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-nexus-accent">CROSS-MODULE</span>
                <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
              </div>
              <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
                Practice All {currentStage.toUpperCase()} Questions
              </h4>
              <p className="text-xs text-nexus-text-secondary leading-relaxed">
                Generate customized practice sets across all 4 foundational modules.
              </p>
            </div>

            <div
              onClick={() => navigate(`/${stage}/exam`)}
              className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-6 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-nexus-accent">EXAM SIMULATION</span>
                <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
              </div>
              <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
                Full Stage Mock Exam
              </h4>
              <p className="text-xs text-nexus-text-secondary leading-relaxed">
                Timed CDAC assessment covering all subjects with comprehensive scoring.
              </p>
            </div>

            <div
              onClick={() => navigate(`/${stage}/review`)}
              className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-6 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-nexus-accent">REVISION</span>
                <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
              </div>
              <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
                Review Mistakes
              </h4>
              <p className="text-xs text-nexus-text-secondary leading-relaxed">
                Target questions answered incorrectly in previous practice attempts.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Academic Footer */}
      <footer className="pt-8 border-t border-nexus-border text-center">
        <p className="text-xs text-nexus-text-muted font-mono">
          PGCP-ITISS • Centre for Development of Advanced Computing (C-DAC)
        </p>
      </footer>
    </div>
  );
};
