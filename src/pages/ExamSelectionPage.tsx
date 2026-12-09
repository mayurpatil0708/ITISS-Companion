import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Play,
  RotateCcw,
  Sparkles,
  ChevronRight,
  BookOpen,
  Layers,
  GraduationCap,
  Database,
  Compass,
  FileCheck2,
  Clock,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { EXAM_STAGES, getModulesByStage, ExamStage } from '@/data/module-registry';
import { useExamStage } from '@/context/ExamStageContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { AttemptRecord } from '@/types';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';

export const ExamSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { setStage } = useExamStage();

  const cmceModules = getModulesByStage('cmce');
  const cceeModules = getModulesByStage('ccee');

  const [recentAttempt, setRecentAttempt] = useState<AttemptRecord | null>(null);
  const [totalQuestions, setTotalQuestions] = useState<number>(7782);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const [attempts, questions] = await Promise.all([
          questionRepository.getAllAttempts(),
          questionRepository.getAllQuestions(),
        ]);
        if (isMounted) {
          if (attempts && attempts.length > 0) {
            setRecentAttempt(attempts[0]);
          }
          if (questions && questions.length > 0) {
            setTotalQuestions(questions.length);
          }
        }
      } catch (err) {
        console.warn('Could not load user activity data', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelectStage = (stage: ExamStage) => {
    setStage(stage);
    navigate(`/${stage}`);
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-8 sm:py-12 px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14 animate-fadeIn select-none">
      {/* Editorial Brand Hero */}
      <section className="space-y-4 pt-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-nexus-elevated/80 border border-nexus-border text-nexus-text-secondary text-xs font-mono tracking-wider uppercase shadow-subtle">
          <span className="w-1.5 h-1.5 rounded-full bg-nexus-accent" />
          <span>PGCP-ITISS Certification Platform</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-nexus-text tracking-tight leading-tight">
            ITISS Companion
          </h1>
          <p className="text-xl sm:text-2xl font-medium text-nexus-text-secondary">
            Your PGCP-ITISS journey, organized.
          </p>
        </div>

        <p className="text-sm sm:text-base text-nexus-text-muted max-w-2xl leading-relaxed">
          Study smarter for CMCE and CCEE with structured learning resources, practical guides, MCQs, mock examinations, and focused revision.
        </p>
      </section>

      {/* Two Prominent Entry Points (CMCE & CCEE) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
            Examination Stages
          </h2>
          <span className="text-xs text-nexus-text-muted font-mono hidden sm:inline">Select your current milestone</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {/* CMCE Preparation Card */}
          <div
            onClick={() => handleSelectStage('cmce')}
            className="group relative rounded-3xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 cursor-pointer shadow-card hover:shadow-elevated hover:-translate-y-0.5 glass-sheen"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-nexus-accent/15 text-nexus-accent border border-nexus-accent/25 text-xs font-mono font-semibold tracking-wide">
                  STAGE 01 • ACTIVE
                </span>
                <span className="text-xs text-nexus-text-muted font-mono">
                  ~3 Months into course
                </span>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-nexus-text tracking-tight group-hover:text-nexus-accent transition-colors">
                  CMCE Preparation
                </h3>
                <p className="text-sm font-medium text-nexus-text-secondary mt-1">
                  Common Module Comprehensive Examination
                </p>
              </div>

              <p className="text-xs sm:text-sm text-nexus-text-secondary leading-relaxed">
                {EXAM_STAGES.cmce.description}
              </p>

              {/* Module List Preview */}
              <div className="pt-2 space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-nexus-text-muted">
                  Included Modules (4 Ready)
                </div>
                <div className="space-y-1.5">
                  {cmceModules.map((mod, idx) => (
                    <div
                      key={mod.id}
                      className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-nexus-elevated/70 text-xs text-nexus-text-secondary group-hover:text-nexus-text transition-colors border border-nexus-border/40"
                    >
                      <span className="font-mono text-nexus-text-muted text-[11px] mr-2">0{idx + 1}</span>
                      <span className="font-medium truncate flex-1">{mod.name}</span>
                      <span className="font-mono text-[11px] text-nexus-text-muted shrink-0 ml-3">{mod.durationHours}h</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Direct CTA */}
            <div className="pt-6 mt-6 border-t border-nexus-border flex items-center justify-between">
              <span className="text-xs font-mono text-nexus-text-muted">
                {totalQuestions.toLocaleString()} Practice Questions
              </span>
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-nexus-accent hover:bg-nexus-accent-hover text-white dark:text-[#101316] text-xs font-bold tracking-wide transition-all shadow-md group-hover:translate-x-0.5 active:scale-[0.98]">
                CMCE Workspace
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {/* CCEE Preparation Card */}
          <div
            onClick={() => handleSelectStage('ccee')}
            className="group relative rounded-3xl bg-nexus-surface/60 border border-nexus-border/60 hover:border-nexus-border-strong p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 cursor-pointer shadow-card hover:shadow-elevated hover:-translate-y-0.5 glass-sheen"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-nexus-elevated text-nexus-text-secondary border border-nexus-border text-xs font-mono font-semibold tracking-wide">
                  STAGE 02 • SPECIALIZATION
                </span>
                <span className="text-xs text-nexus-text-muted font-mono flex items-center gap-1">
                  <Lock className="w-3 h-3" /> End-Term Examination
                </span>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-nexus-text tracking-tight group-hover:text-nexus-text-secondary transition-colors">
                  CCEE Preparation
                </h3>
                <p className="text-sm font-medium text-nexus-text-secondary mt-1">
                  Course Comprehensive End Examination
                </p>
              </div>

              <p className="text-xs sm:text-sm text-nexus-text-secondary leading-relaxed">
                {EXAM_STAGES.ccee.description}
              </p>

              {/* Module List Preview */}
              <div className="pt-2 space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-nexus-text-muted">
                  Advanced Specialization Modules (5 Tracks)
                </div>
                <div className="space-y-1.5">
                  {cceeModules.map((mod, idx) => (
                    <div
                      key={mod.id}
                      className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-nexus-elevated/40 text-xs text-nexus-text-muted group-hover:text-nexus-text-secondary transition-colors border border-nexus-border/30"
                    >
                      <span className="font-mono text-nexus-text-muted text-[11px] mr-2">0{idx + 1}</span>
                      <span className="font-medium truncate flex-1">{mod.name}</span>
                      <span className="font-mono text-[11px] text-nexus-text-muted shrink-0 ml-3">{mod.durationHours}h</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Direct CTA */}
            <div className="pt-6 mt-6 border-t border-nexus-border/60 flex items-center justify-between">
              <span className="text-xs font-mono text-nexus-text-muted">
                {EXAM_STAGES.ccee.timing}
              </span>
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-nexus-elevated hover:bg-nexus-surface text-nexus-text text-xs font-bold tracking-wide transition-all border border-nexus-border group-hover:translate-x-0.5 active:scale-[0.98]">
                CCEE Overview
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Continue Learning OR Curated Starting Recommendation */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
            {recentAttempt ? 'Continue Learning' : 'Curated Curriculum Starting Point'}
          </h2>
          <span className="text-xs text-nexus-text-muted font-mono">
            {recentAttempt ? 'Active session on this device' : 'Recommended baseline'}
          </span>
        </div>

        {recentAttempt ? (
          <div className="rounded-2xl bg-nexus-surface border border-nexus-border p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-card glass-sheen">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-nexus-accent/15 text-nexus-accent border border-nexus-accent/25 uppercase">
                  Session In Progress
                </span>
                <span className="text-xs text-nexus-text-muted font-mono">Mode: {recentAttempt.mode}</span>
              </div>
              <h4 className="text-lg font-bold text-nexus-text tracking-tight">
                {recentAttempt.title}
              </h4>
              <p className="text-xs text-nexus-text-secondary">
                {recentAttempt.items.length} questions •{' '}
                {recentAttempt.items.filter((i) => i.selectedOptionId).length} completed
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() =>
                  navigate(
                    recentAttempt.isCompleted
                      ? `/results/${recentAttempt.id}`
                      : `/quiz/${recentAttempt.id}`
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-nexus-accent hover:bg-nexus-accent-hover text-white dark:text-[#101316] text-xs font-bold transition-all shadow-md active:scale-[0.98]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {recentAttempt.isCompleted ? 'Review Results' : 'Resume Session'}
              </button>
              <button
                onClick={() => handleSelectStage('cmce')}
                className="px-4 py-2.5 rounded-full bg-nexus-elevated hover:bg-nexus-surface text-nexus-text text-xs font-medium border border-nexus-border transition-colors active:scale-[0.98]"
              >
                Switch Module
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-nexus-surface border border-nexus-border p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-card glass-sheen">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-nexus-accent/15 text-nexus-accent border border-nexus-accent/25 uppercase">
                  CMCE Module 01 Recommended
                </span>
                <span className="text-xs text-nexus-text-muted font-mono">2,123 Questions</span>
              </div>
              <h4 className="text-lg font-bold text-nexus-text tracking-tight">
                Fundamental of Computer Networks (FCN)
              </h4>
              <p className="text-xs text-nexus-text-secondary leading-relaxed">
                Start with the foundational core: OSI 7-layer architecture, IPv4/IPv6 CIDR subnetting, Ethernet switching, and dynamic routing protocols.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => navigate('/cmce/fcn/practice')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-nexus-accent hover:bg-nexus-accent-hover text-white dark:text-[#101316] text-xs font-bold transition-all shadow-md active:scale-[0.98]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Start Practice
              </button>
              <button
                onClick={() => navigate('/cmce/fcn')}
                className="px-4 py-2.5 rounded-full bg-nexus-elevated hover:bg-nexus-surface text-nexus-text text-xs font-medium border border-nexus-border transition-colors active:scale-[0.98]"
              >
                Explore Curriculum
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section: Your Modules */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
              Your Modules
            </h2>
            <p className="text-xs text-nexus-text-secondary mt-0.5">
              Current CMCE active curriculum modules ready for study
            </p>
          </div>
          <button
            onClick={() => handleSelectStage('cmce')}
            className="text-xs font-medium text-nexus-accent hover:underline transition-colors"
          >
            View all 4 modules →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cmceModules.map((mod, idx) => (
            <div
              key={mod.id}
              onClick={() => navigate(`/cmce/${mod.slug}`)}
              className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-5 flex flex-col justify-between cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-nexus-text-muted font-bold">
                    0{idx + 1}
                  </span>
                  <span className="text-[10px] font-mono text-nexus-accent bg-nexus-accent/10 border border-nexus-accent/20 px-2 py-0.5 rounded-full font-medium">
                    Available
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
                    {mod.name}
                  </h4>
                  <p className="text-xs text-nexus-text-secondary mt-1 line-clamp-2 leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-nexus-border/60 flex items-center justify-between text-xs text-nexus-text-secondary">
                <span className="font-mono text-[11px]">{mod.durationHours}h • {mod.topicCount} topics</span>
                <ChevronRight className="w-4 h-4 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section: Study Resources */}
      <section className="space-y-4 pt-4 border-t border-nexus-border">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-nexus-text-muted">
            Study Resources
          </h2>
          <span className="text-xs text-nexus-text-muted font-mono">Curriculum tools & revision</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            onClick={() => navigate('/cmce/practice')}
            className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-nexus-accent">PRACTICE</span>
              <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
            </div>
            <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
              MCQ Practice Engine
            </h4>
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Filter and test across technical subjects with sequential A–D choices and full explanations.
            </p>
          </div>

          <div
            onClick={() => navigate('/cmce/exam')}
            className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-nexus-accent">EXAMINATION</span>
              <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
            </div>
            <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
              Full Mock Exam
            </h4>
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Simulate timed CDAC exam conditions with 50 randomized questions and diagnostic review.
            </p>
          </div>

          <div
            onClick={() => navigate('/cmce/review')}
            className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-nexus-accent">REVISION</span>
              <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
            </div>
            <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
              Review Mistakes
            </h4>
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Focus on previous errors, bookmarks, and questions requiring deeper conceptual study.
            </p>
          </div>

          <div
            onClick={() => navigate('/cmce/topics')}
            className="group rounded-2xl bg-nexus-surface border border-nexus-border hover:border-nexus-border-strong p-5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-elevated glass-sheen space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold text-nexus-accent">EXPLORER</span>
              <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted group-hover:text-nexus-accent group-hover:translate-x-0.5 transition-all" />
            </div>
            <h4 className="text-sm font-bold text-nexus-text group-hover:text-nexus-accent transition-colors">
              Curriculum Topics
            </h4>
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Browse detailed syllabus breakdown, curriculum objectives, and reference materials.
            </p>
          </div>
        </div>
      </section>

      {/* Minimal Subtle Academic Footer */}
      <footer className="pt-8 border-t border-nexus-border text-center">
        <p className="text-xs text-nexus-text-muted font-mono">
          PGCP-ITISS • Centre for Development of Advanced Computing (C-DAC)
        </p>
      </footer>
    </div>
  );
};
