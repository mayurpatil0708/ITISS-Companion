import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  RotateCcw,
  Bookmark,
  Play,
  Search,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FormattedQuestionText } from '@/components/common/FormattedQuestionText';
import { useApp } from '@/context/AppContext';
import { makeCompositeKey, questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService } from '@/services/quiz/quiz.service';
import { MISTAKE_CATEGORY_LABELS } from '@/services/learning/srs.engine';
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
import { ExamStage, MistakeCategory, MistakeNoteRecord, Question, Subject } from '@/types';

const PAGE_SIZE = 20;

export const ReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { stage: routeStage, moduleSlug } = useParams<{ stage?: string; moduleSlug?: string }>();
  const { profileId, bookmarks, toggleBookmark, isBookmarked, addNotification } = useApp();

  const initialStage: ExamStage | 'all' =
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all';
  const initialSubject: Subject | 'all' = moduleSlug
    ? resolveSubjectFromRoute(moduleSlug) || 'all'
    : 'all';
  const isBookmarksRoute = location.pathname.endsWith('/bookmarks');

  const [activeTab, setActiveTab] = useState<'incorrect' | 'resolved' | 'bookmarked'>(
    isBookmarksRoute ? 'bookmarked' : 'incorrect'
  );
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [mistakeRecords, setMistakeRecords] = useState<Map<string, MistakeNoteRecord>>(new Map());
  const [incorrectIds, setIncorrectIds] = useState<Set<string>>(new Set());
  const [totalAttemptedCount, setTotalAttemptedCount] = useState<number>(0);
  const [categoryFilter, setCategoryFilter] = useState<'all' | MistakeCategory>('all');
  const [topicFilter, setTopicFilter] = useState("all");
  const launchLock = useRef(false);
  const [launching, setLaunching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<ExamStage | 'all'>(initialStage);
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>(initialSubject);
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setStageFilter(initialStage);
    setSubjectFilter(initialSubject);
    if (isBookmarksRoute) setActiveTab('bookmarked');
    setPage(1);
  }, [initialStage, initialSubject, isBookmarksRoute]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true); setLoadError(false);
    Promise.all([
      questionRepository.getAllQuestions(),
      questionRepository.getAllAttempts(profileId),
      questionRepository.getMistakeNotes(profileId),
    ])
      .then(([questions, attempts, mistakes]) => {
        if (!isMounted) return;
        const missed = new Set<string>();
        const attempted = new Set<string>();
        const mistakeMap = new Map<string, MistakeNoteRecord>();
        for (const m of mistakes) mistakeMap.set(m.questionId, m);

        for (const att of attempts) {
          if (att.mode === "exam" && !att.isCompleted) continue;
          for (const item of att.items) {
            if (!item.selectedOptionId) continue;
            attempted.add(item.questionId);
            if (item.selectedOptionId !== item.originalQuestion.correct_option_id) {
              missed.add(item.questionId);
              if (!mistakeMap.has(item.questionId)) {
                mistakeMap.set(item.questionId, {
                  compositeKey: makeCompositeKey(profileId, item.questionId),
                  profileId,
                  questionId: item.questionId,
                  subject: item.originalQuestion.subject,
                  topic: item.originalQuestion.topic,
                  selectedOptionId: item.selectedOptionId,
                  correctOptionId: item.originalQuestion.correct_option_id,
                  attemptDate: item.answeredAt || att.submittedAt || att.startedAt,
                  attemptNumber: 1,
                  confidence: item.confidence,
                  category: 'concept_not_understood',
                  repeatMistakeCount: 1,
                  resolved: false,
                  updatedAt: att.startedAt,
                });
              }
            }
          }
        }

        setAllQuestions(questions);
        setIncorrectIds(missed);
        setTotalAttemptedCount(attempted.size);
        setMistakeRecords(mistakeMap);
      })
      .catch(() => { if (isMounted) setLoadError(true); })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [profileId, reloadKey]);

  const questionMap = useMemo(() => new Map(allQuestions.map((q) => [q.question_id, q])), [allQuestions]);

  const unresolvedIds = useMemo(
    () => Array.from(incorrectIds).filter((id) => !mistakeRecords.get(id)?.resolved),
    [incorrectIds, mistakeRecords]
  );
  const resolvedIds = useMemo(
    () => Array.from(mistakeRecords.values()).filter((m) => m.resolved).map((m) => m.questionId),
    [mistakeRecords]
  );

  // Most frequently missed topics
  const topMissedTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of unresolvedIds) {
      const m = mistakeRecords.get(id);
      if (m?.topic) counts.set(m.topic, (counts.get(m.topic) || 0) + (m.repeatMistakeCount || 1));
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [unresolvedIds, mistakeRecords]);

  const subjectOptions = useMemo(() => {
    const ids: string[] = [];
    if (stageFilter === 'all' || stageFilter === 'ccee') ids.push(...CCEE_SUBJECT_IDS);
    if (stageFilter === 'all' || stageFilter === 'cmce') ids.push(...CMCE_PRIMARY_SUBJECT_IDS);
    return ids;
  }, [stageFilter]);

  const targetQuestions = useMemo(() => {
    const ids =
      activeTab === 'incorrect'
        ? unresolvedIds
        : activeTab === 'resolved'
        ? resolvedIds
        : Array.from(bookmarks);
    let list = ids.map((id) => questionMap.get(id)).filter((q): q is Question => q !== undefined);

    if (stageFilter !== 'all') list = list.filter((q) => getQuestionStage(q) === stageFilter);
    if (subjectFilter !== 'all') list = list.filter((q) => matchesSubjectFilter(q.subject, subjectFilter));
    if (activeTab !== 'bookmarked' && categoryFilter !== 'all') {
      list = list.filter((q) => (mistakeRecords.get(q.question_id)?.category || 'concept_not_understood') === categoryFilter);
    }
    if (topicFilter !== 'all') list = list.filter(q => q.topic === topicFilter);
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list.filter(
        (q) =>
          q.question_id.toLowerCase().includes(query) ||
          q.question_text.toLowerCase().includes(query) ||
          q.topic.toLowerCase().includes(query) ||
          (mistakeRecords.get(q.question_id)?.personalNote || '').toLowerCase().includes(query)
      );
    }

    return list.sort((a, b) => {
      if (activeTab === 'incorrect') {
        return (mistakeRecords.get(b.question_id)?.repeatMistakeCount || 1) - (mistakeRecords.get(a.question_id)?.repeatMistakeCount || 1);
      }
      return 0;
    });
  }, [activeTab, unresolvedIds, resolvedIds, bookmarks, questionMap, stageFilter, subjectFilter, categoryFilter, searchQuery, mistakeRecords, topicFilter]);

  const topicOptions = useMemo(() => [...new Set(allQuestions.filter(q => (stageFilter === 'all' || getQuestionStage(q) === stageFilter) && (subjectFilter === 'all' || matchesSubjectFilter(q.subject, subjectFilter))).map(q => q.topic))].sort(), [allQuestions, subjectFilter, stageFilter]);
  useEffect(() => { setTopicFilter('all'); setPage(1); }, [stageFilter, subjectFilter, activeTab]);
  const totalPages = Math.max(1, Math.ceil(targetQuestions.length / PAGE_SIZE));
  const pagedQuestions = targetQuestions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const updateMistake = async (q: Question, patch: Partial<MistakeNoteRecord>) => {
    const prev = mistakeRecords.get(q.question_id);
    const now = new Date().toISOString();
    const record: MistakeNoteRecord = {
      compositeKey: makeCompositeKey(profileId, q.question_id),
      profileId,
      questionId: q.question_id,
      subject: q.subject,
      topic: q.topic,
      selectedOptionId: prev?.selectedOptionId || '',
      correctOptionId: q.correct_option_id,
      attemptDate: prev?.attemptDate || now,
      attemptNumber: prev?.attemptNumber || 1,
      category: prev?.category || 'concept_not_understood',
      personalNote: prev?.personalNote,
      repeatMistakeCount: prev?.repeatMistakeCount || 1,
      resolved: prev?.resolved ?? false,
      ...patch,
      updatedAt: now,
    };
    await questionRepository.saveMistakeNote(profileId, record);
    setMistakeRecords((m) => new Map(m).set(q.question_id, record));
  };

  const startTargetedPractice = async () => {
    if (targetQuestions.length === 0 || launchLock.current) return;
    launchLock.current = true; setLaunching(true);
    try {
      const attempt = await QuizService.createAttempt(profileId, {
        stage: stageFilter,
        subject: subjectFilter,
        topics: [],
        difficulty: 'mixed',
        questionCount: targetQuestions.length,
        selection: 'all',
        questionIds: targetQuestions.map(q => q.question_id),
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: false,
      });
      navigate(`/quiz/${attempt.id}`);
    } catch (err) {
      addNotification({ type: 'error', title: 'Unable to start retest', message: err instanceof Error ? err.message : 'Try adjusting filters.' });
    } finally { launchLock.current = false; setLaunching(false); }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="workspace-title">{activeTab === 'bookmarked' ? 'Bookmarks' : 'Error notebook'}</h1>
          <p className="workspace-description">
            Classify mistakes, track repeat errors, attach notes, and retest unresolved items until retention sticks.
          </p>
        </div>

        {targetQuestions.length > 0 && (
          <Button variant="primary" size="md" icon={<Play className="w-4 h-4 fill-current" />} isLoading={launching} onClick={() => void startTargetedPractice()}>
            Retest Filtered ({targetQuestions.length})
          </Button>
        )}
      </div>

      {/* Frequently Missed Topics Strip */}
      {topMissedTopics.length > 0 && (
        <Card padding="sm" className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-nexus-text-muted">
            Most Frequently Missed Topics
          </div>
          <div className="flex flex-wrap gap-1.5">
            {topMissedTopics.map(([topic, count]) => (
              <button type="button" key={topic} onClick={() => { setTopicFilter(topic); setPage(1); }} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nexus-error/10 border border-nexus-error/25 text-xs text-nexus-text">
                <span>{topic}</span>
                <strong className="font-mono text-nexus-error">{count}×</strong>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Tabs & Controls */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {([
              { id: 'incorrect', label: `Unresolved (${unresolvedIds.length})`, icon: AlertTriangle },
              { id: 'resolved', label: `Resolved (${resolvedIds.length})`, icon: CheckCircle2 },
              { id: 'bookmarked', label: `Bookmarks (${bookmarks.size})`, icon: Bookmark },
            ] as const).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setPage(1);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                    activeTab === t.id
                      ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold'
                      : 'bg-nexus-elevated text-nexus-text-secondary hover:text-nexus-text border border-nexus-border'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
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
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  stageFilter === st
                    ? 'bg-nexus-elevated border border-nexus-accent text-nexus-accent'
                    : 'bg-nexus-elevated/40 border border-nexus-border text-nexus-text-muted'
                }`}
              >
                {st === 'all' ? 'All' : st.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-nexus-border">
          <div className="relative">
            <Search className="w-4 h-4 text-nexus-text-muted absolute left-3 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, topic, or note..."
              className="w-full bg-nexus-elevated border border-nexus-border rounded-lg pl-9 pr-3 py-1.5 text-xs text-nexus-text"
            />
          </div>
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value as Subject | 'all');
              setPage(1);
            }}
            className="bg-nexus-elevated border border-nexus-border rounded-lg px-3 py-1.5 text-xs text-nexus-text"
          >
            <option value="all">All Subjects</option>
            {subjectOptions.map((id) => (
              <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
            ))}
          </select>
          <select aria-label="Filter by topic" value={topicFilter} onChange={e => { setTopicFilter(e.target.value); setPage(1); }} className="bg-nexus-elevated border border-nexus-border rounded-lg px-3 text-sm"><option value="all">All topics</option>{topicOptions.map(topic => <option key={topic} value={topic}>{topic}</option>)}</select>
          {activeTab !== 'bookmarked' && (
            <select
              aria-label="Filter by mistake category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as 'all' | MistakeCategory);
                setPage(1);
              }}
              className="bg-nexus-elevated border border-nexus-border rounded-lg px-3 py-1.5 text-xs text-nexus-text"
            >
              <option value="all">All Mistake Categories</option>
              {Object.entries(MISTAKE_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          )}
        </div>
      </Card>

      {/* List */}
      <div className="space-y-4">
        {isLoading ? (
          <StudyLoading label="Loading notebook…" />
        ) : loadError ? (
          <StudyLoadError retry={() => setReloadKey(k => k + 1)} />
        ) : pagedQuestions.length === 0 ? (
          <div className="py-16 text-center text-xs text-nexus-text-muted bg-nexus-elevated/20 rounded-xl border border-dashed border-nexus-border space-y-2">
            {activeTab === 'bookmarked' ? (
              <>
                <Bookmark className="w-8 h-8 text-nexus-accent/50 mx-auto" />
                <p className="font-semibold text-nexus-text">No Bookmarked Questions</p>
                <p>Save tricky questions during practice or from Question Bank to keep them handy here.</p>
              </>
            ) : totalAttemptedCount === 0 ? (
              <>
                <Sparkles className="w-8 h-8 text-nexus-accent/60 mx-auto" />
                <p className="font-semibold text-nexus-text">No Attempts Recorded Yet</p>
                <p>Complete a practice session or mock exam first — missed questions will automatically appear here for classification and spaced review.</p>
                <Button size="sm" variant="primary" className="mt-2" onClick={() => navigate('/ccee/practice')}>
                  Start First Practice
                </Button>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-8 h-8 text-nexus-success mx-auto" />
                <p className="font-semibold text-nexus-text">
                  {activeTab === 'resolved' ? 'No Resolved Mistakes Yet' : 'No Matching Unresolved Mistakes'}
                </p>
                <p>
                  {activeTab === 'resolved'
                    ? 'Answering a missed question correctly on delayed review marks it resolved.'
                    : 'All matching items have been resolved or filtered out.'}
                </p>
              </>
            )}
          </div>
        ) : (
          pagedQuestions.map((q) => {
            const rec = mistakeRecords.get(q.question_id);
            const draftNote = noteEdits[q.question_id] ?? rec?.personalNote ?? '';
            return (
              <Card key={q.question_id} padding="md" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-xs font-bold text-nexus-accent">{q.question_id}</span>
                    <Badge variant="outline" size="sm">{getSubjectShortTitle(q.subject)}</Badge>
                    <Badge variant="default" size="sm">{q.difficulty}</Badge>
                    {rec && rec.repeatMistakeCount > 1 && (
                      <Badge variant="error" size="sm">Missed {rec.repeatMistakeCount}×</Badge>
                    )}
                    {rec?.resolved && <Badge variant="success" size="sm">Resolved</Badge>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rec && activeTab !== 'bookmarked' && (
                      <select
                        aria-label={`Classify mistake ${q.question_id}`}
                        value={rec.category}
                        onChange={(e) => void updateMistake(q, { category: e.target.value as MistakeCategory })}
                        className="rounded-lg bg-nexus-elevated border border-nexus-border px-2 py-1 text-[11px] text-nexus-text"
                      >
                        {Object.entries(MISTAKE_CATEGORY_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>{label}</option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleBookmark(q.question_id)}
                      className={`p-1.5 rounded border transition-colors ${
                        isBookmarked(q.question_id) ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-accent' : 'border-nexus-border text-nexus-text-muted'
                      }`}
                      aria-label="Bookmark question"
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked(q.question_id) ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="text-sm font-semibold text-nexus-text leading-relaxed">
                  <FormattedQuestionText text={q.question_text} />
                </div>

                <div className="space-y-1.5">
                  {QuizService.sortOptionsCanonically(q.options).map((opt, optIdx) => {
                    const isKey = opt.id === q.correct_option_id;
                    const wasPickedWrong = rec && !rec.resolved && opt.id === rec.selectedOptionId && !isKey;
                    const displayLetter = String.fromCharCode(65 + optIdx);
                    return (
                      <div
                        key={opt.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                          isKey
                            ? 'bg-nexus-success/15 border-nexus-success text-nexus-text font-medium'
                            : wasPickedWrong
                            ? 'bg-nexus-error/10 border-nexus-error/40 text-nexus-text'
                            : 'bg-nexus-surface border-nexus-border text-nexus-text-secondary'
                        }`}
                      >
                        <span className="font-mono font-bold text-[10px] w-5 shrink-0">{displayLetter}</span>
                        <span className="flex-1 whitespace-pre-wrap break-words">{opt.text}</span>
                        {isKey && <span className="text-[10px] font-mono text-nexus-success font-bold shrink-0">KEY</span>}
                        {wasPickedWrong && <span className="text-[10px] font-mono text-nexus-error shrink-0">YOURS</span>}
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border text-xs space-y-2">
                  <FormattedQuestionText text={q.explanation} className="text-nexus-text leading-relaxed" />
                  {q.source?.document_id && (
                    <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap justify-between gap-2 text-[11px] font-mono text-nexus-text-muted">
                      <span>{getOriginLabel(getQuestionOrigin(q))}: {q.source.document_id}</span>
                      <span>{q.source.section || ''}</span>
                    </div>
                  )}
                </div>

                {activeTab !== 'bookmarked' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setNoteEdits((prev) => ({ ...prev, [q.question_id]: e.target.value }))}
                      placeholder="Add personal takeaway / why you missed this..."
                      className="flex-1 rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-xs text-nexus-text"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<RotateCcw className="w-3 h-3" />}
                      onClick={async () => {
                        await updateMistake(q, { personalNote: draftNote });
                        addNotification({ type: 'success', title: 'Note Updated', message: `Saved on ${q.question_id}.` });
                      }}
                    >
                      Save Note
                    </Button>
                  </div>
                )}
              </Card>
            );
          })
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className="text-nexus-text-muted">Page {page} of {totalPages} ({targetQuestions.length} items)</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
