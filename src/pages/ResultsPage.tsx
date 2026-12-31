import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  RotateCcw,
  Sparkles,
  Bookmark,
  Share2,
  ArrowRight,
  BookOpen,
  Filter,
  FileText,
  AlertCircle,
  ShieldAlert,
  Award,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FormattedQuestionText } from '@/components/common/FormattedQuestionText';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService, QuizScoreBreakdown } from '@/services/quiz/quiz.service';
import { getOriginLabel, getQuestionOrigin, getSubjectShortTitle } from '@/data/subject-registry';
import { AttemptRecord, MistakeCategory, QuestionOption, Difficulty } from '@/types';
import { MISTAKE_CATEGORY_LABELS } from '@/services/learning/srs.engine';
import { makeCompositeKey } from '@/services/storage/indexeddb.repository';

export const ResultsPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { profileId, profile, preferences, toggleBookmark, isBookmarked } = useApp();

  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [comparablePrev, setComparablePrev] = useState<AttemptRecord | null>(null);
  const [breakdown, setBreakdown] = useState<QuizScoreBreakdown | null>(null);
  const [accessState, setAccessState] = useState<'loading' | 'ok' | 'forbidden' | 'not_found'>('loading');
  const retryLock = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState('');
  const [filter, setFilter] = useState<'all' | 'incorrect' | 'unanswered' | 'correct' | 'bookmarked'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [mistakeCategories, setMistakeCategories] = useState<Record<string, MistakeCategory>>({});

  useEffect(() => {
    let isMounted = true;
    const currentProfileId = profileId;
    (async () => {
      if (!attemptId) {
        if (isMounted) {
          setAccessState('not_found');
          setIsLoading(false);
        }
        return;
      }
      try {
        const access = await questionRepository.getAttemptAccess(currentProfileId, attemptId);
        if (!isMounted) return;
        if (access === 'forbidden') {
          setAccessState('forbidden');
          return;
        }
        if (access === 'not_found') {
          setAccessState('not_found');
          return;
        }

        const [att, allAttempts, existingMistakes] = await Promise.all([
          questionRepository.getAttemptById(currentProfileId, attemptId),
          questionRepository.getAllAttempts(currentProfileId),
          questionRepository.getMistakeNotes(currentProfileId),
        ]);
        if (!isMounted) return;
        if (!att) {
          setAccessState('not_found');
          return;
        }

        if (!att.isCompleted) {
          navigate(`/quiz/${att.id}`, { replace: true });
          return;
        }
        const prevComparable = allAttempts.find(
          (a) =>
            a.id !== att.id &&
            a.isCompleted &&
            a.mode === att.mode &&
            ((att.paperId && a.paperId === att.paperId) ||
              (!att.paperId && a.subjectFilter === att.subjectFilter))
        );
        const catMap: Record<string, MistakeCategory> = {};
        for (const m of existingMistakes) catMap[m.questionId] = m.category;

        const stats = QuizService.calculateScore(att);
        setAttempt(att);
        setComparablePrev(prevComparable || null);
        setMistakeCategories(catMap);
        setBreakdown(stats);
        setFilter(stats.incorrectCount > 0 ? "incorrect" : stats.unansweredCount > 0 ? "unanswered" : "all");
        setAccessState('ok');
      } catch (err) {
        console.error('Failed to load attempt results', err);
        if (isMounted) setAccessState('not_found');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [attemptId, profileId, navigate]);

  if (isLoading) {
    return (
      <div className="py-20 text-center animate-pulse">
        <div className="w-10 h-10 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-mono text-nexus-text-secondary">Evaluating scorecard and analysis...</p>
      </div>
    );
  }

  if (accessState === 'forbidden') {
    return (
      <div className="max-w-lg mx-auto py-16 animate-fadeIn">
        <Card padding="lg" className="text-center space-y-4 border-nexus-error/40">
          <div className="w-12 h-12 rounded-2xl bg-nexus-error/15 text-nexus-error flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-nexus-text">Result Access Restricted</h1>
          <p className="text-sm text-nexus-text-secondary leading-relaxed">
            This examination result belongs to another candidate profile and cannot be viewed under{' '}
            {profile.displayName}&apos;s workspace.
          </p>
          <Button onClick={() => navigate('/')}>Return to Dashboard</Button>
        </Card>
      </div>
    );
  }

  if (accessState === 'not_found' || !attempt || !breakdown) {
    return (
      <div className="max-w-lg mx-auto py-16 animate-fadeIn">
        <Card padding="lg" className="text-center space-y-4">
          <h1 className="text-xl font-bold text-nexus-text">Result Not Found</h1>
          <p className="text-sm text-nexus-text-secondary">
            We could not find this result in {profile.displayName}&apos;s history.
          </p>
          <Button onClick={() => navigate('/')}>Return to Dashboard</Button>
        </Card>
      </div>
    );
  }

  const formatDuration = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${secs}s`;
  };

  const answeredOnlyCount = breakdown.correctCount + breakdown.incorrectCount;
  const answeredAccuracyPct = answeredOnlyCount > 0 ? Math.round((breakdown.correctCount / answeredOnlyCount) * 100) : 0;
  const passedBenchmark = breakdown.accuracyPct >= preferences.practicePassingThreshold;

  // Retry incorrect questions scoped strictly to THIS attempt
  const handleRetryIncorrect = async () => {
    if (retryLock.current) return;
    retryLock.current = true; setRetrying(true); setRetryError('');
    try {
      const newAttempt = await QuizService.createRetryIncorrectAttempt(profileId, attempt, {
        randomizeQuestions: true,
        randomizeOptions: false,
      });
      navigate(`/quiz/${newAttempt.id}`);
    } catch (e) {
      console.error(e);
      setRetryError(e instanceof Error ? e.message : 'Failed to launch retry session');
    } finally { retryLock.current = false; setRetrying(false); }
  };

  // Filter questions list
  const filteredItems = attempt.items.filter((item) => {
    const q = item.originalQuestion;
    const isCorrect = item.selectedOptionId === q.correct_option_id;
    const isUnanswered = item.selectedOptionId === null;

    if (filter === 'incorrect') return item.selectedOptionId !== null && !isCorrect;
    if (filter === 'unanswered') return isUnanswered;
    if (filter === 'correct') return isCorrect;
    if (filter === 'bookmarked') return isBookmarked(q.question_id);
    return true;
  });

  const confidenceSummary = attempt.items.reduce(
    (acc, item) => {
      if (!item.selectedOptionId || !item.confidence) return acc;
      const ok = item.selectedOptionId === item.originalQuestion.correct_option_id;
      const key = `${item.confidence}_${ok ? 'ok' : 'err'}` as keyof typeof acc;
      acc[key]++;
      return acc;
    },
    { confident_ok: 0, confident_err: 0, unsure_ok: 0, unsure_err: 0, guessed_ok: 0, guessed_err: 0 }
  );
  const hasConfidenceData = Object.values(confidenceSummary).some((v) => v > 0);
  const scoreDelta =
    comparablePrev?.score !== undefined ? breakdown.accuracyPct - comparablePrev.score.accuracyPct : null;

  const handleClassifyMistake = async (questionId: string, selectedOptionId: string, category: MistakeCategory) => {
    const q = attempt.items.find((i) => i.questionId === questionId)?.originalQuestion;
    if (!q) return;
    setMistakeCategories((prev) => ({ ...prev, [questionId]: category }));
    const existing = (await questionRepository.getMistakeNotes(profileId)).find((m) => m.questionId === questionId);
    const now = new Date().toISOString();
    await questionRepository.saveMistakeNote(profileId, {
      compositeKey: makeCompositeKey(profileId, questionId),
      profileId,
      questionId,
      subject: q.subject,
      topic: q.topic,
      selectedOptionId,
      correctOptionId: q.correct_option_id,
      attemptDate: existing?.attemptDate || now,
      attemptNumber: existing?.attemptNumber || 1,
      category,
      personalNote: existing?.personalNote,
      repeatMistakeCount: existing?.repeatMistakeCount || 1,
      resolved: existing?.resolved ?? false,
      updatedAt: now,
    });
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto pb-16">
      {/* 1. Header & Summary Hero */}
      <div className="p-6 sm:p-8 rounded-3xl bg-nexus-surface border border-nexus-border flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-card glass-sheen">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={passedBenchmark ? 'success' : 'warning'}>
              {passedBenchmark ? 'Benchmark Achieved' : 'Review Required'}
            </Badge>
            {attempt.isReservedMock && (
              <Badge variant="cyan">
                {attempt.isFirstExposureMock ? 'First Exposure Mock' : 'Repeat Mock'}
              </Badge>
            )}
            {attempt.submittedVia === 'timeout' && (
              <Badge variant="outline">Auto-submitted on timeout</Badge>
            )}
            <span className="text-xs font-mono text-nexus-text-muted">
              {new Date(attempt.startedAt).toLocaleDateString()} • {attempt.mode.toUpperCase()}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-nexus-text tracking-tight">
            {attempt.title} Results
          </h1>
          <p className="text-xs sm:text-sm text-nexus-text-secondary leading-relaxed max-w-xl">
            Score · {breakdown.correctCount} of {breakdown.total} correct ({breakdown.accuracyPct}%).
            {scoreDelta !== null && (
              <span className={`ml-2 font-mono font-semibold ${scoreDelta >= 0 ? 'text-nexus-success' : 'text-nexus-error'}`}>
                {scoreDelta >= 0 ? `+${scoreDelta}%` : `${scoreDelta}%`} vs previous comparable attempt ({comparablePrev?.score?.accuracyPct}%)
              </span>
            )}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {breakdown.incorrectCount > 0 && <Button onClick={() => {
            setFilter('incorrect');
            document.getElementById('answer-review')?.focus();
          }}>Review mistakes</Button>}
          {breakdown.incorrectCount > 0 && (
            <Button
              variant="outline"
              size="md"
              icon={<RotateCcw className="w-4 h-4" />}
              isLoading={retrying}
              onClick={handleRetryIncorrect}
            >
              Retry Incorrect ({breakdown.incorrectCount})
            </Button>
          )}

          <Button
            variant="outline"
            size="md"
            icon={<Sparkles className="w-4 h-4" />}
            onClick={() => navigate('/practice')}
          >
            New Practice Session
          </Button>
        </div>
      </div>

      {/* 2. Key Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Raw Score */}
        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Score</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-1">
            {breakdown.correctCount} <span className="text-sm font-sans text-nexus-text-muted">/ {breakdown.total}</span>
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {breakdown.accuracyPct}% overall completion
          </div>
        </Card>

        {/* Accuracy among Answered */}
        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Answered Accuracy</span>
          <div className="text-2xl font-bold font-mono text-nexus-cyan mt-1">
            {answeredAccuracyPct}%
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {breakdown.correctCount} of {answeredOnlyCount} answered
          </div>
        </Card>

        {/* Correct vs Incorrect */}
        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Correct / Missed</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-1 flex items-center gap-2">
            <span className="text-nexus-success">{breakdown.correctCount}</span>
            <span className="text-nexus-text-muted">/</span>
            <span className="text-nexus-error">{breakdown.incorrectCount}</span>
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            {breakdown.unansweredCount} unanswered
          </div>
        </Card>

        {/* Time Spent */}
        <Card padding="md">
          <span className="text-xs font-medium text-nexus-text-secondary block">Pacing & Duration</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-1 flex items-center gap-1.5">
            <Clock className="w-5 h-5 text-nexus-text-muted" />
            <span>{formatDuration(breakdown.timeSpentSeconds)}</span>
          </div>
          <div className="text-[11px] text-nexus-text-muted mt-1">
            Avg {breakdown.total > 0 ? Math.round(breakdown.timeSpentSeconds / breakdown.total) : 0}s per question
          </div>
        </Card>
      </div>

      {retryError && <p role="alert" className="text-sm text-nexus-error">{retryError}</p>}
      {/* 4. Detailed Answer Review List */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-nexus-border">
          <div>
            <h2 id="answer-review" tabIndex={-1} className="scroll-mt-20 text-lg font-bold text-nexus-text">Answer review</h2>
            <p className="text-xs text-nexus-text-secondary">
              Compare your answers with the correct choices and explanations.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'all', label: `All (${attempt.items.length})` },
              { id: 'incorrect', label: `Incorrect (${breakdown.incorrectCount})` },
              { id: 'unanswered', label: `Unanswered (${breakdown.unansweredCount})` },
              { id: 'correct', label: `Correct (${breakdown.correctCount})` },
              { id: 'bookmarked', label: 'Bookmarked' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id as any)}
                className={`px-3 py-1 rounded-full text-xs font-mono transition-all active:scale-[0.98] ${
                  filter === f.id
                    ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold shadow-xs'
                    : 'bg-nexus-elevated text-nexus-text-secondary hover:text-nexus-text border border-nexus-border'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtered questions cards */}
        {filteredItems.length === 0 ? (
          <div className="py-12 text-center text-xs text-nexus-text-muted bg-nexus-elevated/30 rounded border border-dashed border-nexus-border">
            No questions match the "{filter}" filter.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item, idx) => {
              const q = item.originalQuestion;
              const isCorrect = item.selectedOptionId === q.correct_option_id;
              const isUnanswered = item.selectedOptionId === null;

              return (
                <Card
                  key={item.questionId}
                  padding="md"
                  className={`border-l-4 ${
                    isUnanswered
                      ? 'border-l-nexus-text-muted'
                      : isCorrect
                      ? 'border-l-nexus-success'
                      : 'border-l-nexus-error'
                  }`}
                >
                  {/* Question Header */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-nexus-text">
                        {q.question_id}
                      </span>
                      <Badge variant="default">{q.difficulty}</Badge>
                      <Badge variant="cyan">{q.topic}</Badge>
                      {isCorrect && (
                        <span className="text-xs font-mono text-nexus-success flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                        </span>
                      )}
                      {!isCorrect && !isUnanswered && (
                        <span className="text-xs font-mono text-nexus-error flex items-center gap-1 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> Incorrect
                        </span>
                      )}
                      {isUnanswered && (
                        <span className="text-xs font-mono text-nexus-text-muted flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Unanswered
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleBookmark(q.question_id)}
                      className={`p-1.5 rounded border transition-colors ${
                        isBookmarked(q.question_id)
                          ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-accent'
                          : 'border-nexus-border text-nexus-text-muted hover:text-nexus-text'
                      }`}
                      title={isBookmarked(q.question_id) ? 'Remove bookmark' : 'Bookmark question'}
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  {/* Question Text */}
                  <div className="text-sm font-semibold text-nexus-text leading-relaxed mb-4">
                    <FormattedQuestionText text={q.question_text} />
                  </div>

                  {/* 4 Options breakdown */}
                  <div className="space-y-2 mb-4">
                    {QuizService.sortOptionsCanonically(q.options).map((opt: QuestionOption, optIdx: number) => {
                      const isCandidateChoice = item.selectedOptionId === opt.id;
                      const isCorrectKey = opt.id === q.correct_option_id;
                      const displayLetter = String.fromCharCode(65 + optIdx);

                      let style = 'bg-nexus-elevated/20 border-nexus-border/60 text-nexus-text-secondary';
                      if (isCorrectKey) {
                        style = 'bg-nexus-success/15 border-nexus-success text-nexus-text font-medium';
                      } else if (isCandidateChoice && !isCorrectKey) {
                        style = 'bg-nexus-error/15 border-nexus-error text-nexus-text';
                      }

                      return (
                        <div
                          key={opt.id}
                          className={`p-2.5 rounded border text-xs flex items-start gap-2.5 ${style}`}
                        >
                          <span
                            className={`w-5 h-5 rounded flex items-center justify-center font-mono text-[10px] font-bold flex-shrink-0 ${
                              isCorrectKey
                                ? 'bg-nexus-success text-white'
                                : isCandidateChoice
                                ? 'bg-nexus-error text-white'
                                : 'bg-nexus-surface border border-nexus-border text-nexus-text-muted'
                            }`}
                          >
                            {displayLetter}
                          </span>
                          <span className="flex-1">{opt.text}</span>
                          {isCorrectKey && (
                            <span className="text-[10px] font-mono text-nexus-success font-bold uppercase">
                              Key
                            </span>
                          )}
                          {isCandidateChoice && !isCorrectKey && (
                            <span className="text-[10px] font-mono text-nexus-error uppercase">
                              Your Choice
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanations & Source details */}
                  <div className="p-3 rounded bg-nexus-elevated/40 border border-nexus-border text-xs space-y-2">
                    <div>
                      <span className="font-semibold text-nexus-cyan block mb-1">Concept Explanation</span>
                      <FormattedQuestionText text={q.explanation} className="text-nexus-text leading-relaxed" />
                    </div>

                    {q.option_explanations && (
                      <div className="pt-2 border-t border-nexus-border/60 space-y-1 text-nexus-text-secondary">
                        {Object.entries(q.option_explanations).map(([id, exp]) => (
                          <div key={id} className="flex items-start gap-1.5 text-[11px]">
                            <span className="font-mono font-bold text-nexus-text-muted shrink-0">[{id}]</span>
                            <span className="whitespace-pre-wrap break-words">{exp}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isCorrect && !isUnanswered && (
                      <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-nexus-text-muted font-medium">Classify mistake:</span>
                        <select
                          aria-label={`Mistake category for ${q.question_id}`}
                          value={mistakeCategories[q.question_id] || 'concept_not_understood'}
                          onChange={(e) =>
                            void handleClassifyMistake(q.question_id, item.selectedOptionId!, e.target.value as MistakeCategory)
                          }
                          className="rounded-lg bg-nexus-surface border border-nexus-border px-2.5 py-1 text-[11px] text-nexus-text"
                        >
                          {Object.entries(MISTAKE_CATEGORY_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {q.source?.document_id && (
                      <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-nexus-text-muted">
                        <span>{getOriginLabel(getQuestionOrigin(q))}: {q.source.document_id}</span>
                        <span>{q.source.section || 'Syllabus reference'}</span>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
      <details className="nexus-disclosure" open><summary>Detailed performance analysis</summary><div className="space-y-4">
      {/* 3. Performance Breakdown (By Subject for combined mocks, plus Topic & Difficulty) */}
      {breakdown.subjectBreakdown && Object.keys(breakdown.subjectBreakdown).length > 1 && (
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-3">
            Subject-Wise Allocation Breakdown
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.entries(breakdown.subjectBreakdown).map(([subj, stats]) => (
              <div key={subj} className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-nexus-text truncate">{getSubjectShortTitle(subj)}</span>
                  <span className="font-mono text-nexus-cyan shrink-0">
                    {stats.correct}/{stats.total} ({stats.accuracyPct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-nexus-surface overflow-hidden">
                  <div
                    className={`h-full ${stats.accuracyPct >= preferences.practicePassingThreshold ? 'bg-nexus-success' : 'bg-nexus-warning'}`}
                    style={{ width: `${stats.accuracyPct}%` }}
                  />
                </div>
                <div className="text-[10px] font-mono text-nexus-text-muted">
                  {stats.correct} correct · {stats.incorrect} incorrect · {stats.unanswered} skipped
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* By Topic */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-3">
            Performance by Topic
          </h3>
          <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
            {Object.entries(breakdown.topicBreakdown).map(([topic, stats]) => (
              <div key={topic} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-nexus-text font-medium truncate pr-2">{topic}</span>
                  <span className="font-mono text-nexus-text-muted">
                    {stats.correct}/{stats.total} ({stats.accuracyPct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-nexus-elevated overflow-hidden">
                  <div
                    className={`h-full ${
                      stats.accuracyPct >= 70 ? 'bg-nexus-success' : 'bg-nexus-warning'
                    }`}
                    style={{ width: `${stats.accuracyPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* By Difficulty */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-3">
            Performance by Difficulty
          </h3>
          <div className="space-y-4">
            {(['foundational', 'intermediate', 'advanced'] as Difficulty[]).map((d) => {
              const stats = breakdown.difficultyBreakdown[d];
              if (!stats || stats.total === 0) return null;
              return (
                <div key={d} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-nexus-text font-medium capitalize">{d}</span>
                    <span className="font-mono text-nexus-text-muted">
                      {stats.correct}/{stats.total} ({stats.accuracyPct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-nexus-elevated overflow-hidden">
                    <div
                      className={`h-full ${
                        stats.accuracyPct >= 70 ? 'bg-nexus-success' : 'bg-nexus-accent'
                      }`}
                      style={{ width: `${stats.accuracyPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Confidence Analysis & Recommended Revision Plan */}
      {(hasConfidenceData || breakdown.incorrectCount > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {hasConfidenceData && (
            <Card padding="md" className="space-y-3">
              <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">Confidence Calibration</h3>
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-nexus-success/10 border border-nexus-success/30">
                  <div className="text-[10px] text-nexus-text-muted">Confident ✓</div>
                  <div className="font-bold text-nexus-success">{confidenceSummary.confident_ok}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-nexus-error/10 border border-nexus-error/30">
                  <div className="text-[10px] text-nexus-text-muted">Overconfident ✗</div>
                  <div className="font-bold text-nexus-error">{confidenceSummary.confident_err}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-nexus-warning/10 border border-nexus-warning/30">
                  <div className="text-[10px] text-nexus-text-muted">Guessed ✓/✗</div>
                  <div className="font-bold text-nexus-warning">{confidenceSummary.guessed_ok}/{confidenceSummary.guessed_err}</div>
                </div>
              </div>
              <p className="text-[11px] text-nexus-text-muted">
                Unsure: {confidenceSummary.unsure_ok} right / {confidenceSummary.unsure_err} missed. Guessed items schedule faster SRS review (+1 day).
              </p>
            </Card>
          )}
          {breakdown.incorrectCount > 0 && (
            <Card padding="md" className="space-y-2.5">
              <h3 className="text-xs font-semibold text-nexus-text uppercase tracking-wider">Recommended Revision Plan</h3>
              <p className="text-xs text-nexus-text-secondary leading-relaxed">
                All {breakdown.incorrectCount} missed question(s) have been automatically added to your Error Notebook and scheduled for tomorrow in your Revision Center.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => navigate('/revision')}>
                  Open Revision Center
                </Button>
                <Button variant="ghost" size="sm" onClick={() => navigate('/error-notebook')}>
                  Open Error Notebook
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      </div></details>
    </div>
  );
};
