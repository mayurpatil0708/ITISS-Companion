import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  RotateCcw,
  Bookmark,
  Play,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FormattedQuestionText } from '@/components/common/FormattedQuestionText';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService } from '@/services/quiz/quiz.service';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  getOriginLabel,
  getQuestionOrigin,
  getQuestionStage,
  getSubjectShortTitle,
  matchesSubjectFilter,
  resolveSubjectFromRoute,
} from '@/data/subject-registry';
import { ExamStage, Question, Subject } from '@/types';

const PAGE_SIZE = 25;

export const ReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { stage: routeStage, moduleSlug } = useParams<{ stage?: string; moduleSlug?: string }>();
  const { profileId, bookmarks, toggleBookmark, isBookmarked } = useApp();

  const initialStage: ExamStage | 'all' =
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all';
  const initialSubject: Subject | 'all' = moduleSlug
    ? resolveSubjectFromRoute(moduleSlug) || 'all'
    : 'all';

  const [activeTab, setActiveTab] = useState<'incorrect' | 'bookmarked'>('incorrect');
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [incorrectQuestionIds, setIncorrectQuestionIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<ExamStage | 'all'>(initialStage);
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>(initialSubject);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setStageFilter(initialStage);
    setSubjectFilter(initialSubject);
    setPage(1);
  }, [initialStage, initialSubject]);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const currentProfileId = profileId;
        const [questions, attempts] = await Promise.all([
          questionRepository.getAllQuestions(),
          questionRepository.getAllAttempts(currentProfileId),
        ]);

        const missed = new Set<string>();
        for (const att of attempts) {
          for (const item of att.items) {
            if (item.selectedOptionId && item.selectedOptionId !== item.originalQuestion.correct_option_id) {
              missed.add(item.questionId);
            }
          }
        }

        if (isMounted) {
          setAllQuestions(questions);
          setIncorrectQuestionIds(Array.from(missed));
        }
      } catch (err) {
        console.error('Failed to load review items', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [profileId]);

  const questionMap = useMemo(() => {
    return new Map(allQuestions.map((q) => [q.question_id, q]));
  }, [allQuestions]);

  const subjectOptions = useMemo(() => {
    const ids: string[] = [];
    if (stageFilter === 'all' || stageFilter === 'ccee') ids.push(...CCEE_SUBJECT_IDS);
    if (stageFilter === 'all' || stageFilter === 'cmce') ids.push(...CMCE_PRIMARY_SUBJECT_IDS);
    return ids;
  }, [stageFilter]);

  const targetQuestions = useMemo(() => {
    const ids = activeTab === 'incorrect' ? incorrectQuestionIds : Array.from(bookmarks);
    let list = ids.map((id) => questionMap.get(id)).filter((q): q is Question => q !== undefined);

    if (stageFilter !== 'all') {
      list = list.filter((q) => getQuestionStage(q) === stageFilter);
    }
    if (subjectFilter !== 'all') {
      list = list.filter((q) => matchesSubjectFilter(q.subject, subjectFilter));
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list.filter(
        (q) =>
          q.question_id.toLowerCase().includes(query) ||
          (q.question_text || q.question || '').toLowerCase().includes(query) ||
          (q.topic || '').toLowerCase().includes(query) ||
          (q.source?.section && String(q.source.section).toLowerCase().includes(query))
      );
    }

    return list;
  }, [activeTab, incorrectQuestionIds, bookmarks, questionMap, stageFilter, subjectFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(targetQuestions.length / PAGE_SIZE));
  const pagedQuestions = targetQuestions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const startTargetedPractice = async () => {
    if (targetQuestions.length === 0) return;

    try {
      const attempt = await QuizService.createAttempt(profileId, {
        stage: stageFilter,
        subject: subjectFilter,
        topics: [],
        difficulty: 'mixed',
        questionCount: targetQuestions.length,
        selection: activeTab === 'incorrect' ? 'incorrect' : 'bookmarked',
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: false,
      });

      navigate(`/quiz/${attempt.id}`);
    } catch (e) {
      console.error(e);
      alert('Failed to launch targeted session');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="workspace-title">Review mistakes</h1>
          <p className="workspace-description">Revisit missed questions and bookmarks across CMCE and CCEE.</p>
        </div>

        {targetQuestions.length > 0 && (
          <Button
            variant="cyan"
            size="md"
            icon={<Play className="w-4 h-4 fill-current" />}
            onClick={startTargetedPractice}
          >
            Practice Filtered ({targetQuestions.length})
          </Button>
        )}
      </div>

      {/* Tabs & Controls */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => {
                setActiveTab('incorrect');
                setPage(1);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.98] ${
                activeTab === 'incorrect'
                  ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold shadow-xs'
                  : 'bg-nexus-elevated text-nexus-text-secondary hover:text-nexus-text border border-nexus-border'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Incorrect Questions ({incorrectQuestionIds.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('bookmarked');
                setPage(1);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-[0.98] ${
                activeTab === 'bookmarked'
                  ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold shadow-xs'
                  : 'bg-nexus-elevated text-nexus-text-secondary hover:text-nexus-text border border-nexus-border'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Bookmarked Questions ({bookmarks.size})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'ccee', 'cmce'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStageFilter(st);
                  setSubjectFilter('all');
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  stageFilter === st
                    ? 'bg-nexus-elevated border border-nexus-accent text-nexus-accent'
                    : 'bg-nexus-elevated/40 border border-nexus-border text-nexus-text-muted hover:text-nexus-text'
                }`}
              >
                {st === 'all' ? 'All' : st.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Subject Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('all');
              setPage(1);
            }}
            className={`px-2.5 py-1 rounded text-xs font-mono transition-colors whitespace-nowrap ${
              subjectFilter === 'all'
                ? 'bg-nexus-elevated border border-nexus-accent text-nexus-accent font-semibold'
                : 'bg-nexus-elevated/40 text-nexus-text-muted hover:text-nexus-text'
            }`}
          >
            All Subjects
          </button>
          {subjectOptions.map((subId) => (
            <button
              key={subId}
              type="button"
              onClick={() => {
                setSubjectFilter(subId);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors whitespace-nowrap ${
                subjectFilter === subId
                  ? 'bg-nexus-elevated border border-nexus-accent text-nexus-accent font-semibold'
                  : 'bg-nexus-elevated/40 text-nexus-text-muted hover:text-nexus-text'
              }`}
            >
              {getSubjectShortTitle(subId)}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative pt-2 border-t border-nexus-border">
          <Search className="w-4 h-4 text-nexus-text-muted absolute left-3 top-4" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={`Filter ${activeTab} items by text, question ID, topic, or session...`}
            className="w-full bg-nexus-elevated border border-nexus-border rounded pl-9 pr-3 py-1.5 text-xs text-nexus-text placeholder:text-nexus-text-muted focus:outline-none focus:border-nexus-accent"
          />
        </div>
      </Card>

      {/* Questions List */}
      <div className="space-y-4">
        {isLoading ? (
          <p className="text-xs text-nexus-text-muted text-center py-10">Loading review items…</p>
        ) : pagedQuestions.length === 0 ? (
          <div className="py-16 text-center text-xs text-nexus-text-muted bg-nexus-elevated/20 rounded border border-dashed border-nexus-border">
            {activeTab === 'incorrect' ? (
              <div>
                <CheckCircle2 className="w-8 h-8 text-nexus-success mx-auto mb-2" />
                <p className="font-semibold text-nexus-text">No Recorded Mistakes</p>
                <p className="text-[11px] text-nexus-text-muted mt-1">
                  You have not answered any matching questions incorrectly yet.
                </p>
              </div>
            ) : (
              <div>
                <Bookmark className="w-8 h-8 text-nexus-accent/50 mx-auto mb-2" />
                <p className="font-semibold text-nexus-text">No Bookmarked Questions</p>
                <p className="text-[11px] text-nexus-text-muted mt-1">
                  Use the bookmark icon during practice or in the question bank to save items here.
                </p>
              </div>
            )}
          </div>
        ) : (
          pagedQuestions.map((q) => (
            <Card key={q.question_id} padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-nexus-accent">{q.question_id}</span>
                  <Badge variant="outline" size="sm">{getSubjectShortTitle(q.subject)}</Badge>
                  <Badge variant="default" size="sm">{q.difficulty}</Badge>
                  <Badge variant="cyan" size="sm">{q.topic}</Badge>
                </div>

                <button
                  type="button"
                  onClick={() => toggleBookmark(q.question_id)}
                  className={`p-1.5 rounded border transition-colors ${
                    isBookmarked(q.question_id)
                      ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-accent'
                      : 'border-nexus-border text-nexus-text-muted hover:text-nexus-text'
                  }`}
                  title={isBookmarked(q.question_id) ? 'Remove bookmark' : 'Bookmark'}
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>

              <div className="text-sm font-semibold text-nexus-text leading-relaxed">
                <FormattedQuestionText text={q.question_text} />
              </div>

              <div className="space-y-2">
                {QuizService.sortOptionsCanonically(q.options).map((opt, optIdx) => {
                  const isKey = opt.id === q.correct_option_id;
                  const displayLetter = String.fromCharCode(65 + optIdx);

                  return (
                    <div
                      key={opt.id}
                      className={`p-3 rounded-md border text-xs flex items-start gap-2.5 transition-colors ${
                        isKey
                          ? 'bg-nexus-success/15 border-nexus-success text-nexus-text font-medium'
                          : 'bg-nexus-surface border-nexus-border text-nexus-text-secondary'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center font-mono text-[10px] font-bold flex-shrink-0 ${
                          isKey
                            ? 'bg-nexus-success text-white'
                            : 'bg-nexus-elevated border border-nexus-border text-nexus-text-muted'
                        }`}
                      >
                        {displayLetter}
                      </span>
                      <span className="flex-1 leading-relaxed whitespace-pre-wrap break-words">{opt.text}</span>
                      {isKey && (
                        <span className="text-[10px] font-mono text-nexus-success font-bold uppercase tracking-wider shrink-0">
                          Correct Key
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-lg bg-nexus-elevated/40 border border-nexus-border text-xs space-y-2 mt-2">
                <div>
                  <span className="font-semibold text-nexus-accent block mb-1">Pedagogical Explanation</span>
                  <FormattedQuestionText text={q.explanation} className="text-nexus-text leading-relaxed" />
                </div>

                {q.option_explanations && (
                  <div className="pt-2 border-t border-nexus-border/60 space-y-1.5 text-nexus-text-secondary">
                    {Object.entries(q.option_explanations).map(([id, exp]) => (
                      <div key={id} className="flex items-start gap-2 text-[11px]">
                        <span className="font-mono font-bold text-nexus-text-muted shrink-0">[{id}]</span>
                        <span className="leading-relaxed whitespace-pre-wrap break-words">{exp}</span>
                      </div>
                    ))}
                  </div>
                )}

                {q.source?.document_id && (
                  <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-nexus-text-muted">
                    <span>{getOriginLabel(getQuestionOrigin(q))}: {q.source.document_id}</span>
                    <span>
                      {q.source.section || (q.source.pdf_page_start ? `Pages ${q.source.pdf_page_start}-${q.source.pdf_page_end}` : '')}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          ))
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className="text-nexus-text-muted">
              Page {page} of {totalPages} ({targetQuestions.length} items)
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
