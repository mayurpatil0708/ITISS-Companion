import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Flag,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  CheckCircle2,
  XCircle,
  Send,
  AlertTriangle,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Info,
  StickyNote,
  Strikethrough,
  AlertOctagon,
  ShieldAlert as LockAlert,
  Lock,
  Keyboard,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { FormattedQuestionText } from '@/components/common/FormattedQuestionText';
import { KeyboardShortcutsModal } from '@/components/common/KeyboardShortcutsModal';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService } from '@/services/quiz/quiz.service';
import { getOriginLabel, getQuestionOrigin, getSubjectDisplayName } from '@/data/subject-registry';
import {
  AttemptRecord,
  ConfidenceLevel,
  PersonalNoteRecord,
  QuestionIssueReport,
  QuizQuestionItem,
  QuestionOption,
} from '@/types';

const CONFIDENCE_OPTIONS: { id: ConfidenceLevel; label: string; hint: string; activeCls: string }[] = [
  { id: 'confident', label: 'Confident', hint: 'Sure of reasoning', activeCls: 'bg-nexus-success/15 border-nexus-success text-nexus-success' },
  { id: 'unsure', label: 'Unsure', hint: 'Narrowed down', activeCls: 'bg-nexus-warning/15 border-nexus-warning text-nexus-warning' },
  { id: 'guessed', label: 'Guessed', hint: 'Low certainty', activeCls: 'bg-nexus-error/15 border-nexus-error text-nexus-error' },
];

export const ActiveQuizPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { profileId, profile, toggleBookmark, isBookmarked, addNotification, preferences } = useApp();
  const { registerBeforeLeaveCallback } = useAuth();

  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [accessState, setAccessState] = useState<'loading' | 'ok' | 'forbidden' | 'not_found'>('loading');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [isTimerPaused, setIsTimerPaused] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const autoAdvanceRef = useRef(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryLoad, setRetryLoad] = useState(0);
  const pendingAdvance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const explanationRef = useRef<HTMLDetailsElement>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const questionRef = useRef<HTMLDivElement>(null);
  const [showNavigatorDrawer, setShowNavigatorDrawer] = useState<boolean>(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [timerExpiredNotice, setTimerExpiredNotice] = useState<boolean>(false);

  // Per-question personal note & issue modal
  const [showNoteModal, setShowNoteModal] = useState<boolean>(false);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [questionNotes, setQuestionNotes] = useState<Map<string, PersonalNoteRecord>>(new Map());
  const [showIssueModal, setShowIssueModal] = useState<boolean>(false);
  const [issueReason, setIssueReason] = useState<QuestionIssueReport['reason']>('wrong_answer');
  const [issueDesc, setIssueDesc] = useState<string>('');

  const attemptRef = useRef<AttemptRecord | null>(null);
  const elapsedRef = useRef<number>(0);
  const indexRef = useRef<number>(0);
  const isLeavingRef = useRef<boolean>(false);
  const autoSubmittedRef = useRef<boolean>(false);
  const submitInFlightRef = useRef<boolean>(false);

  autoAdvanceRef.current = autoAdvance;
  attemptRef.current = attempt;
  elapsedRef.current = elapsedSeconds;
  indexRef.current = currentIndex;

  const isStrictExam = Boolean(attempt?.isStrictExam || (attempt?.mode === 'exam' && attempt?.pauseAllowed === false));
  const pauseAllowed = attempt ? attempt.pauseAllowed ?? !isStrictExam : true;

  // Flush active quiz progress and stop timer before logout / profile switch
  useEffect(() => {
    const activeId = profileId;
    return registerBeforeLeaveCallback(async () => {
      isLeavingRef.current = true;
      setIsTimerPaused(true);
      const current = attemptRef.current;
      if (current && !current.isCompleted && current.profileId === activeId) {
        await saveQueue.current;
        await questionRepository.saveAttempt(activeId, {
          ...current,
          currentIndex: indexRef.current,
          timeSpentSeconds: elapsedRef.current,
        });
      }
    });
  }, [profileId, registerBeforeLeaveCallback]);

  // Persist helper
  const persistAttempt = useCallback(
    async (next: AttemptRecord) => {
      if (isLeavingRef.current || submitInFlightRef.current || next.profileId !== profileId) return false;
      const job = saveQueue.current.then(() => questionRepository.saveAttempt(profileId, next));
      saveQueue.current = job.catch(() => {});
      try { await job; setSaveFailed(false); return true; }
      catch { setSaveFailed(true); return false; }
    },
    [profileId]
  );

  // Final submit (strictly guarded against double-clicks & timer-expiry races)
  const executeFinalSubmit = useCallback(
    async (via: 'manual' | 'timeout' = 'manual') => {
      const current = attemptRef.current;
      if (!current || submitInFlightRef.current) return;
      submitInFlightRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        await saveQueue.current;
        await questionRepository.saveAttempt(profileId, {
          ...current,
          currentIndex: indexRef.current,
          timeSpentSeconds: elapsedRef.current,
        });
        const finished = await QuizService.submitAttempt(profileId, current.id, { submittedVia: via });
        isLeavingRef.current = true;
        navigate(`/results/${finished.id}`, { replace: true });
      } catch (err: unknown) {
        submitInFlightRef.current = false;
        setIsSubmitting(false);
        const msg = err instanceof Error ? err.message : 'Unable to submit session.';
        setSubmitError(msg);
        addNotification({ type: 'error', title: 'Submission Failed', message: msg });
      }
    },
    [profileId, navigate, addNotification]
  );

  // Load attempt + profile notes with strict ownership check
  useEffect(() => {
    let isMounted = true;
    const currentProfileId = profileId;
    if (pendingAdvance.current) clearTimeout(pendingAdvance.current);
    pendingAdvance.current = null;
    setAttempt(null);
    setLoadFailed(false);
    setIsLoading(true);
    autoSubmittedRef.current = false;
    submitInFlightRef.current = false;
    isLeavingRef.current = false;

    (async () => {
      if (!quizId) {
        if (isMounted) {
          setAccessState('not_found');
          setIsLoading(false);
        }
        return;
      }
      try {
        const access = await questionRepository.getAttemptAccess(currentProfileId, quizId);
        if (!isMounted) return;
        if (access === 'forbidden') {
          setAccessState('forbidden');
          setIsLoading(false);
          return;
        }
        if (access === 'not_found') {
          setAccessState('not_found');
          setIsLoading(false);
          return;
        }

        const [loaded, notes] = await Promise.all([
          questionRepository.getAttemptById(currentProfileId, quizId),
          questionRepository.getPersonalNotes(currentProfileId),
        ]);
        if (!isMounted) return;
        if (!loaded) {
          setAccessState('not_found');
          return;
        }

        if (loaded.isCompleted) {
          navigate(`/results/${loaded.id}`, { replace: true });
          return;
        }

        // Backfill deadlineAt for legacy timed attempts so refresh/background tabs never drift
        let hydrated = loaded;
        if (loaded.timeLimitMinutes && !loaded.deadlineAt) {
          const leftMs = Math.max(0, loaded.timeLimitMinutes * 60_000 - (loaded.timeSpentSeconds || 0) * 1000);
          hydrated = { ...loaded, deadlineAt: new Date(Date.now() + leftMs).toISOString() };
          await questionRepository.saveAttempt(currentProfileId, hydrated);
        }

        const startIdx =
          typeof hydrated.currentIndex === 'number' &&
          hydrated.currentIndex >= 0 &&
          hydrated.currentIndex < hydrated.items.length
            ? hydrated.currentIndex
            : Math.max(0, hydrated.items.findIndex((item) => !item.selectedOptionId));

        // Mark initial question visited
        const itemsCopy = [...hydrated.items];
        if (itemsCopy[startIdx] && !itemsCopy[startIdx].visited) {
          itemsCopy[startIdx] = { ...itemsCopy[startIdx], visited: true };
          hydrated = { ...hydrated, items: itemsCopy, currentIndex: startIdx };
        }

        const notesMap = new Map<string, PersonalNoteRecord>();
        for (const n of notes) {
          if (n.questionId) notesMap.set(n.questionId, n);
        }

        setQuestionNotes(notesMap);
        setAttempt(hydrated);
        setElapsedSeconds(hydrated.timeSpentSeconds || 0);
        setCurrentIndex(startIdx);
        if (hydrated.deadlineAt) {
          const rem = Math.max(0, Math.floor((new Date(hydrated.deadlineAt).getTime() - Date.now()) / 1000));
          setRemainingSeconds(rem);
        }
        setAccessState('ok');
      } catch (err) {
        console.error('Failed to load quiz attempt', err);
        if (isMounted) { setLoadFailed(true); setAccessState('not_found'); }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [quizId, profileId, navigate, retryLoad]);

  // Accurate deadline-backed timer tick (reliable across background tabs & refreshes)
  useEffect(() => {
    if (!attempt || attempt.isCompleted || isLeavingRef.current) return;

    const tick = () => {
      if (isLeavingRef.current || isTimerPaused) return;

      if (attempt.deadlineAt) {
        const rem = Math.max(0, Math.floor((new Date(attempt.deadlineAt).getTime() - Date.now()) / 1000));
        setRemainingSeconds(rem);
        const totalLimit = (attempt.timeLimitMinutes || 0) * 60;
        if (totalLimit > 0) {
          setElapsedSeconds(Math.max(elapsedRef.current, totalLimit - rem));
        } else {
          setElapsedSeconds((prev) => prev + 1);
        }
        if (rem <= 0 && !autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          setTimerExpiredNotice(true);
          void executeFinalSubmit('timeout');
        }
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    };

    const interval = setInterval(tick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [attempt, isTimerPaused, executeFinalSubmit]);

  // Periodic auto-save every 5 seconds
  useEffect(() => {
    if (
      attempt &&
      !attempt.isCompleted &&
      !isLeavingRef.current &&
      elapsedSeconds > 0 &&
      elapsedSeconds % 5 === 0
    ) {
      void persistAttempt({
        ...attempt,
        currentIndex: indexRef.current,
        timeSpentSeconds: elapsedSeconds,
      });
    }
  }, [elapsedSeconds, attempt, persistAttempt]);

  // Save on pagehide / unload
  useEffect(() => {
    const onUnload = () => {
      const current = attemptRef.current;
      if (current && !current.isCompleted && !isLeavingRef.current && !submitInFlightRef.current) {
        void questionRepository.saveAttempt(profileId, {
          ...current,
          currentIndex: indexRef.current,
          timeSpentSeconds: elapsedRef.current,
        });
      }
    };
    window.addEventListener('pagehide', onUnload);
    return () => window.removeEventListener('pagehide', onUnload);
  }, [profileId]);

  const items = attempt?.items || [];
  const currentItem = items[currentIndex];
  const q = currentItem?.originalQuestion;

  const orderedDisplayOptions = useMemo(() => {
    if (!currentItem) return [];
    if (currentItem.displayOptions && currentItem.displayOptions.length > 0) {
      return currentItem.displayOptions;
    }
    return QuizService.sortOptionsCanonically(currentItem.originalQuestion?.options || []);
  }, [currentItem]);

  const optionDisplayLetterMap = useMemo(() => {
    const map: Record<string, string> = {};
    orderedDisplayOptions.forEach((opt, idx) => {
      map[opt.id] = String.fromCharCode(65 + idx);
    });
    return map;
  }, [orderedDisplayOptions]);

  const navigateToIndex = useCallback(
    async (nextIdx: number) => {
      if (pendingAdvance.current) { clearTimeout(pendingAdvance.current); pendingAdvance.current = null; }
      if (!attempt || submitInFlightRef.current || nextIdx < 0 || nextIdx >= attempt.items.length) return;
      const updatedItems = [...attempt.items];
      if (!updatedItems[nextIdx].visited) {
        updatedItems[nextIdx] = { ...updatedItems[nextIdx], visited: true };
      }
      const nextAttempt: AttemptRecord = {
        ...attempt,
        items: updatedItems,
        currentIndex: nextIdx,
        timeSpentSeconds: elapsedRef.current,
      };
      indexRef.current = nextIdx;
      attemptRef.current = nextAttempt;
      setCurrentIndex(nextIdx);
      if (nextIdx !== currentIndex) requestAnimationFrame(() => questionRef.current?.scrollIntoView?.({ block: "start", behavior: "instant" }));
      setAttempt(nextAttempt);
      await persistAttempt(nextAttempt);
    },
    [attempt, currentIndex, persistAttempt]
  );

  const handleSelectOption = useCallback(
    async (optionId: string) => {
      if (!attempt || !currentItem || submitInFlightRef.current) return;
      if (pendingAdvance.current) { clearTimeout(pendingAdvance.current); pendingAdvance.current = null; }
      const updatedItems = [...attempt.items];
      const newSelected = currentItem.selectedOptionId === optionId ? null : optionId;
      updatedItems[currentIndex] = {
        ...currentItem,
        selectedOptionId: newSelected,
        visited: true,
        answeredAt: newSelected ? new Date().toISOString() : undefined,
      };
      const updatedAttempt: AttemptRecord = {
        ...attempt,
        items: updatedItems,
        currentIndex,
        timeSpentSeconds: elapsedRef.current,
      };
      attemptRef.current = updatedAttempt;
      setAttempt(updatedAttempt);
      const saved = await persistAttempt(updatedAttempt);
      if (saved && autoAdvance && autoAdvanceRef.current && attempt.mode === 'practice' && newSelected === currentItem.originalQuestion.correct_option_id && currentIndex < attempt.items.length - 1 &&
        attemptRef.current?.items[currentIndex]?.selectedOptionId === newSelected && indexRef.current === currentIndex) {
        pendingAdvance.current = setTimeout(() => {
          pendingAdvance.current = null;
          if (autoAdvanceRef.current && indexRef.current === currentIndex && !document.hidden && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]') &&
              !submitInFlightRef.current && attemptRef.current?.items[currentIndex]?.selectedOptionId === newSelected) {
            const latest = attemptRef.current;
            if (!latest) return;
            const nextItems = [...latest.items];
            nextItems[currentIndex + 1] = { ...nextItems[currentIndex + 1], visited: true };
            const next = { ...latest, items: nextItems, currentIndex: currentIndex + 1, timeSpentSeconds: elapsedRef.current };
            attemptRef.current = next;
            indexRef.current = currentIndex + 1;
            setAttempt(next); setCurrentIndex(currentIndex + 1); void persistAttempt(next);
            requestAnimationFrame(() => questionRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' }));
          }
        }, 5000);
      }
    },
    [attempt, currentItem, currentIndex, persistAttempt, autoAdvance]
  );

  const handleSetConfidence = useCallback(
    async (confidence: ConfidenceLevel) => {
      if (!attempt || !currentItem || submitInFlightRef.current) return;
      const updatedItems = [...attempt.items];
      updatedItems[currentIndex] = {
        ...currentItem,
        confidence: currentItem.confidence === confidence ? undefined : confidence,
      };
      const updatedAttempt: AttemptRecord = {
        ...attempt,
        items: updatedItems,
        timeSpentSeconds: elapsedRef.current,
      };
      attemptRef.current = updatedAttempt;
      setAttempt(updatedAttempt);
      await persistAttempt(updatedAttempt);
    },
    [attempt, currentItem, currentIndex, persistAttempt]
  );

  const handleToggleEliminate = useCallback(
    async (optionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!attempt || !currentItem || submitInFlightRef.current) return;
      const prev = new Set(currentItem.eliminatedOptionIds || []);
      if (prev.has(optionId)) prev.delete(optionId);
      else prev.add(optionId);
      const updatedItems = [...attempt.items];
      updatedItems[currentIndex] = {
        ...currentItem,
        eliminatedOptionIds: Array.from(prev),
      };
      const updatedAttempt: AttemptRecord = {
        ...attempt,
        items: updatedItems,
        timeSpentSeconds: elapsedRef.current,
      };
      attemptRef.current = updatedAttempt;
      setAttempt(updatedAttempt);
      await persistAttempt(updatedAttempt);
    },
    [attempt, currentItem, currentIndex, persistAttempt]
  );

  const handleToggleMarkForReview = useCallback(async () => {
    if (!attempt || !currentItem || submitInFlightRef.current) return;
    const updatedItems = [...attempt.items];
    updatedItems[currentIndex] = {
      ...currentItem,
      isMarkedForReview: !currentItem.isMarkedForReview,
      visited: true,
    };
    const updatedAttempt: AttemptRecord = {
      ...attempt,
      items: updatedItems,
      timeSpentSeconds: elapsedRef.current,
    };
    attemptRef.current = updatedAttempt;
    setAttempt(updatedAttempt);
    await persistAttempt(updatedAttempt);
  }, [attempt, currentItem, currentIndex, persistAttempt]);

  const handleTogglePause = () => {
    if (!attempt || !pauseAllowed) return;
    const nextPaused = !isTimerPaused;
    setIsTimerPaused(nextPaused);
    if (!nextPaused && attempt.timeLimitMinutes) {
      // Shift deadline forward by remaining time when resuming practice timer
      const rem = remainingSeconds ?? attempt.timeLimitMinutes * 60;
      const updated: AttemptRecord = {
        ...attempt,
        deadlineAt: new Date(Date.now() + rem * 1000).toISOString(),
      };
      setAttempt(updated);
      void persistAttempt(updated);
    }
  };

  const handleSaveNote = async () => {
    if (!q) return;
    const now = new Date().toISOString();
    const existing = questionNotes.get(q.question_id);
    const trimmed = noteDraft.trim();
    if (!trimmed) {
      if (existing) {
        await questionRepository.deletePersonalNote(profileId, existing.id);
        setQuestionNotes((prev) => {
          const next = new Map(prev);
          next.delete(q.question_id);
          return next;
        });
      }
      setShowNoteModal(false);
      return;
    }
    const note: PersonalNoteRecord = {
      id: existing?.id || `note_${profileId}_${q.question_id}`,
      profileId,
      title: `${q.question_id} — ${q.topic}`,
      content: trimmed,
      subject: q.subject,
      topic: q.topic,
      questionId: q.question_id,
      tags: existing?.tags || [q.subject, 'question-note'],
      isBookmarked: existing?.isBookmarked ?? false,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await questionRepository.savePersonalNote(profileId, note);
    setQuestionNotes((prev) => new Map(prev).set(q.question_id, note));
    setShowNoteModal(false);
    addNotification({ type: 'success', title: 'Personal Note Saved', message: `Attached to ${q.question_id}.` });
  };

  const handleSubmitIssue = async () => {
    if (!q || !issueDesc.trim()) return;
    await questionRepository.saveQuestionIssue(profileId, {
      id: `issue_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      profileId,
      questionId: q.question_id,
      subject: q.subject,
      reason: issueReason,
      description: issueDesc.trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    });
    setIssueDesc('');
    setShowIssueModal(false);
    addNotification({ type: 'info', title: 'Issue Logged', message: `Recorded report for ${q.question_id}.` });
  };

  useEffect(() => {
    if (autoAdvance) return;
    if (pendingAdvance.current) clearTimeout(pendingAdvance.current);
    pendingAdvance.current = null;
  }, [autoAdvance]);
  useEffect(() => () => { if (pendingAdvance.current) clearTimeout(pendingAdvance.current); }, []);

  useEffect(() => {
    if (!saveFailed) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveFailed]);

  // Keyboard shortcuts (guarded against inputs, textareas, contentEditable, and open modals)
  useEffect(() => {
    if (!preferences.keyboardShortcutsEnabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      if (showSubmitModal || showNoteModal || showIssueModal || showShortcutsModal) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;

      if (e.key === 'Enter' && target?.closest('button, a, summary')) return;
      const key = e.key.toUpperCase();
      if (e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal(true);
      } else if (key === 'F') {
        e.preventDefault();
        setFocusMode(value => !value);
        setShowNavigatorDrawer(false);
      } else if (key === 'B' && e.shiftKey && currentItem) {
        e.preventDefault();
        void toggleBookmark(currentItem.questionId);
      } else if (['1', 'A'].includes(key) && orderedDisplayOptions[0]) {
        void handleSelectOption(orderedDisplayOptions[0].id);
      } else if (['2', 'B'].includes(key) && !e.shiftKey && orderedDisplayOptions[1]) {
        void handleSelectOption(orderedDisplayOptions[1].id);
      } else if (['3', 'C'].includes(key) && orderedDisplayOptions[2]) {
        void handleSelectOption(orderedDisplayOptions[2].id);
      } else if (['4', 'D'].includes(key) && orderedDisplayOptions[3]) {
        void handleSelectOption(orderedDisplayOptions[3].id);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void navigateToIndex(currentIndex - 1);
      } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && currentItem?.selectedOptionId !== null && currentIndex < items.length - 1)) {
        e.preventDefault();
        void navigateToIndex(currentIndex + 1);
      } else if (e.key === 'Enter' && currentIndex === items.length - 1 && currentItem?.selectedOptionId) {
        e.preventDefault();
        setShowSubmitModal(true);
      } else if (key === 'E' && explanationRef.current) {
        e.preventDefault();
        explanationRef.current.open = !explanationRef.current.open;
        if (explanationRef.current.open) explanationRef.current.scrollIntoView?.({ block: 'nearest' });
      } else if (key === 'ESCAPE' && focusMode) {
        setFocusMode(false);
      } else if (key === 'M' || key === 'R') {
        void handleToggleMarkForReview();
      } else if (key === 'K' && currentItem) {
        void toggleBookmark(currentItem.questionId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    preferences.keyboardShortcutsEnabled,
    focusMode,
    showSubmitModal,
    showNoteModal,
    showIssueModal,
    showShortcutsModal,
    orderedDisplayOptions,
    currentItem,
    currentIndex,
    items.length,
    handleSelectOption,
    handleToggleMarkForReview,
    navigateToIndex,
    toggleBookmark,
  ]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-5" role="status" aria-label="Loading quiz">
        <div className="quiz-skeleton h-16 rounded-xl" />
        <Card padding="lg" className="space-y-5">
          <div className="quiz-skeleton h-5 w-3/4 rounded" />
          <div className="quiz-skeleton h-5 w-1/2 rounded" />
          {[0, 1, 2, 3].map(i => <div key={i} className="quiz-skeleton h-16 rounded-xl" />)}
        </Card>
        <p className="text-sm text-nexus-text-secondary">Loading your session…</p>
      </div>
    );
  }

  if (accessState === 'forbidden') {
    return (
      <div className="max-w-lg mx-auto py-16 animate-fadeIn">
        <Card padding="lg" className="text-center space-y-4 border-nexus-error/40">
          <div className="w-12 h-12 rounded-2xl bg-nexus-error/15 text-nexus-error flex items-center justify-center mx-auto">
            <LockAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-nexus-text">Access Restricted</h1>
          <p className="text-sm text-nexus-text-secondary leading-relaxed">
            This quiz session does not belong to {profile.displayName}&apos;s profile. Switch to the owning
            candidate profile to resume it.
          </p>
          <Button onClick={() => navigate('/')}>Return to Dashboard</Button>
        </Card>
      </div>
    );
  }

  if (loadFailed) return <div role="alert" className="max-w-lg mx-auto space-y-3"><h1 className="workspace-title">Could not load session</h1><p>Your saved session remains unchanged.</p><Button onClick={() => setRetryLoad(n => n + 1)}>Retry loading</Button></div>;

  if (accessState === 'not_found' || !attempt) {
    return (
      <div className="max-w-lg mx-auto py-16 animate-fadeIn">
        <Card padding="lg" className="text-center space-y-4">
          <h1 className="text-xl font-bold text-nexus-text">Session Not Found</h1>
          <p className="text-sm text-nexus-text-secondary">
            We could not find this quiz session in {profile.displayName}&apos;s history.
          </p>
          <Button onClick={() => navigate('/')}>Return to Dashboard</Button>
        </Card>
      </div>
    );
  }

  const answeredCount = items.filter((i) => i.selectedOptionId !== null).length;
  const markedCount = items.filter((i) => i.isMarkedForReview).length;
  const visitedUnansweredCount = items.filter((i) => i.visited && i.selectedOptionId === null).length;
  const notVisitedCount = items.filter((i) => !i.visited && i.selectedOptionId === null).length;
  const progressPercent = items.length > 0 ? Math.round((answeredCount / items.length) * 100) : 0;

  const formatTimer = (totalSecs: number) => {
    const safe = Math.max(0, Math.floor(totalSecs));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const displayTimerSeconds =
    attempt.timeLimitMinutes && remainingSeconds !== null ? remainingSeconds : elapsedSeconds;
  const isTimeWarning = Boolean(attempt.timeLimitMinutes && remainingSeconds !== null && remainingSeconds <= 300 && remainingSeconds > 60);
  const isTimeCritical = Boolean(attempt.timeLimitMinutes && remainingSeconds !== null && remainingSeconds <= 60);

  const isPracticeMode = attempt.mode === 'practice';
  const hasAnsweredCurrent = currentItem?.selectedOptionId !== null;
  const existingNote = q ? questionNotes.get(q.question_id) : undefined;
  const eliminatedSet = new Set(currentItem?.eliminatedOptionIds || []);

  // Accessible palette status (color + symbol, never color alone)
  const getNavMeta = (item: QuizQuestionItem, index: number) => {
    const isCurrent = index === currentIndex;
    const isAnswered = item.selectedOptionId !== null;
    const isMarked = item.isMarkedForReview;
    const isVisited = Boolean(item.visited);

    let bgClass = 'bg-nexus-bg-secondary border-nexus-border/70 text-nexus-text-muted';
    let statusLabel = 'Not visited';
    let symbol = '';

    if (isAnswered && isMarked) {
      bgClass = 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300 font-bold';
      statusLabel = 'Answered and marked for review';
      symbol = '★';
    } else if (isMarked) {
      bgClass = 'bg-nexus-warning/15 border-nexus-warning text-nexus-warning font-semibold';
      statusLabel = 'Marked for review';
      symbol = '⚑';
    } else if (isAnswered) {
      bgClass = 'bg-nexus-accent/20 border-nexus-accent text-nexus-accent font-semibold';
      statusLabel = 'Answered';
      symbol = '✓';
      if (isPracticeMode) {
        const correct = item.selectedOptionId === item.originalQuestion.correct_option_id;
        bgClass = correct ? 'bg-nexus-success/15 border-nexus-success text-nexus-success font-semibold' : 'bg-nexus-error/15 border-nexus-error text-nexus-error font-semibold';
        statusLabel = correct ? 'Correct' : 'Incorrect';
        symbol = correct ? '✓' : '×';
      }
    } else if (isVisited) {
      bgClass = 'bg-nexus-elevated border-nexus-border-strong text-nexus-text';
      statusLabel = 'Unanswered (visited)';
      symbol = '·';
    }

    if (isCurrent) {
      bgClass += ' ring-2 ring-nexus-accent ring-offset-1 ring-offset-nexus-bg';
    }

    return { bgClass, statusLabel, symbol };
  };

  return (
    <div className={`quiz-workspace space-y-4 pb-16 max-w-7xl mx-auto ${focusMode ? "quiz-focus-active" : ""}`}>
      {/* Sticky Quiz Header Bar */}
      <div className="quiz-toolbar sticky top-14 z-20 p-3.5 sm:p-4 rounded-2xl bg-nexus-surface border border-nexus-border flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-card">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setShowNavigatorDrawer((p) => !p)}
            className={`${focusMode ? "" : "lg:hidden"} p-2 rounded-lg bg-nexus-elevated border border-nexus-border text-nexus-text-secondary hover:text-nexus-text shrink-0`}
            aria-expanded={showNavigatorDrawer}
            aria-label="Toggle Question Navigator"
          >
            {showNavigatorDrawer ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-mono font-semibold text-nexus-accent uppercase truncate max-w-[240px]">
                {attempt.title}
              </span>
              <Badge variant={attempt.mode === 'exam' ? 'warning' : 'primary'} size="sm">
                {attempt.mode === 'exam' ? (isStrictExam ? 'Strict Exam' : 'Exam Mode') : 'Practice Mode'}
              </Badge>
              {attempt.isReservedMock && (
                <Badge variant="cyan" size="sm">
                  {attempt.isFirstExposureMock ? 'First Exposure' : 'Repeat Mock'}
                </Badge>
              )}
            </div>
            <div className="text-xs text-nexus-text-muted mt-0.5 truncate">
              Question {currentIndex + 1} of {items.length} · {q?.topic}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
          <div className="flex items-center gap-3 text-xs font-mono">
            <span>
              <strong className="text-nexus-accent">{answeredCount}</strong>/{items.length}
            </span>
            {markedCount > 0 && (
              <span className="inline-flex items-center gap-1 text-nexus-warning">
                <Flag className="w-3 h-3" /> {markedCount}
              </span>
            )}
          </div>

          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-mono ${
              isTimeCritical
                ? 'bg-nexus-error/15 border-nexus-error text-nexus-error font-bold'
                : isTimeWarning
                ? 'bg-nexus-warning/15 border-nexus-warning text-nexus-warning font-semibold'
                : 'bg-nexus-elevated border-nexus-border text-nexus-text'
            }`}
            aria-live="off"
            aria-label={attempt.timeLimitMinutes ? 'Remaining time' : 'Elapsed time'}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(displayTimerSeconds)}</span>
            {pauseAllowed ? (
              <button
                type="button"
                onClick={handleTogglePause}
                className="ml-1 text-nexus-text-muted hover:text-nexus-text"
                title={isTimerPaused ? 'Resume timer' : 'Pause timer'}
                aria-label={isTimerPaused ? 'Resume timer' : 'Pause timer'}
              >
                {isTimerPaused ? <Play className="w-3 h-3 text-nexus-success" /> : <Pause className="w-3 h-3" />}
              </button>
            ) : (
              <span title="Strict exam simulation cannot be paused" aria-label="No pause allowed">
                <Lock className="w-3 h-3 opacity-60 ml-0.5" />
              </span>
            )}
          </div>

          <Button variant="ghost" size="sm"
            onClick={() => { setFocusMode(value => !value); setShowNavigatorDrawer(false); }}
            aria-pressed={focusMode} aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
            icon={focusMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          >{focusMode ? 'Exit focus' : 'Focus'}</Button>

          <Button
            variant="ghost"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => setShowShortcutsModal(true)}
            aria-label="Keyboard shortcuts"
            icon={<Keyboard className="w-3.5 h-3.5" />}
          />

          <Button
            variant="primary"
            size="sm"
            icon={<Send className="w-3.5 h-3.5" />}
            onClick={() => setShowSubmitModal(true)}
          >
            Submit
          </Button>
        </div>
      </div>

      {saveFailed && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-nexus-warning/40 text-nexus-text-secondary bg-nexus-surface"><span>Progress is still in this tab, but saving failed. Keep this page open.</span><Button size="sm" onClick={() => { if (attemptRef.current) void persistAttempt(attemptRef.current); }}>Retry save</Button></div>}
      {isPracticeMode && <label className="flex w-fit items-center gap-2 text-sm text-nexus-text-secondary select-none">
        <input type="checkbox" checked={autoAdvance} onChange={e => setAutoAdvance(e.target.checked)} className="accent-nexus-accent w-4 h-4" />
        Auto-next after correct answers (5 seconds)
      </label>}

      {/* Time Warning / Expiry Banner */}
      {(isTimeWarning || isTimeCritical || timerExpiredNotice) && (
        <div
          role="alert"
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            isTimeCritical || timerExpiredNotice
              ? 'border-nexus-error/40 bg-nexus-error/10 text-nexus-error'
              : 'border-nexus-warning/40 bg-nexus-warning/10 text-nexus-warning'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {timerExpiredNotice
              ? 'Time expired. Submitting your answers automatically...'
              : isTimeCritical
              ? 'Less than 1 minute remaining. Examination will submit automatically at 00:00.'
              : 'Less than 5 minutes remaining. Review your flagged questions.'}
          </span>
        </div>
      )}

      {submitError && (
        <div role="alert" className="p-3 rounded-xl border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error">
          {submitError}
        </div>
      )}

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPercent}
        className="w-full h-1.5 bg-nexus-elevated rounded-full overflow-hidden"
      >
        <div className="h-full bg-nexus-accent transition-all duration-200" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Main Layout */}
      <div className={`grid grid-cols-1 gap-5 items-start ${focusMode ? "max-w-3xl mx-auto" : "lg:grid-cols-12"}`}>
        {/* Question Palette */}
        <div className={`${focusMode ? "" : "lg:col-span-3"} space-y-4 ${showNavigatorDrawer ? 'block' : focusMode ? 'hidden' : 'hidden lg:block'}`}>
          <Card padding="md" className="sticky top-36">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                Question Palette
              </span>
              <span className="text-[11px] font-mono text-nexus-text-muted">{items.length}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 max-h-[50vh] overflow-y-auto p-1">
              {items.map((item, idx) => {
                const meta = getNavMeta(item, idx);
                return (
                  <button
                    key={item.questionId}
                    type="button"
                    onClick={() => {
                      void navigateToIndex(idx);
                      setShowNavigatorDrawer(false);
                    }}
                    className={`h-9 rounded-lg text-xs font-mono transition-all flex items-center justify-center relative border ${meta.bgClass}`}
                    title={`Q${idx + 1}: ${meta.statusLabel}`}
                    aria-label={`Question ${idx + 1}, ${meta.statusLabel}${idx === currentIndex ? ', current' : ''}`}
                    aria-current={idx === currentIndex ? 'step' : undefined}
                  >
                    <span>{idx + 1}</span>
                    {meta.symbol && (
                      <span className="absolute top-0.5 right-1 text-[8px] leading-none" aria-hidden="true">
                        {meta.symbol}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Accessible Non-Color Legend */}
            <div className="mt-4 pt-3 border-t border-nexus-border grid grid-cols-2 gap-1.5 text-[10px] font-mono text-nexus-text-muted">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-nexus-border/70 bg-nexus-bg-secondary inline-flex items-center justify-center text-[8px]" />
                <span>Not visited ({notVisitedCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-nexus-border-strong bg-nexus-elevated inline-flex items-center justify-center text-[10px]">·</span>
                <span>Skipped ({visitedUnansweredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-nexus-accent bg-nexus-accent/20 text-nexus-accent inline-flex items-center justify-center text-[8px]">✓</span>
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded border border-nexus-warning bg-nexus-warning/15 text-nexus-warning inline-flex items-center justify-center text-[8px]">⚑</span>
                <span>Marked ({markedCount})</span>
              </div>
            </div>
            {isPracticeMode && <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              <span className="text-nexus-success">✓ Correct</span>
              <span className="text-nexus-error">× Incorrect</span>
            </div>}
          </Card>
        </div>

        {/* Question Card */}
        <div ref={questionRef} className={`quiz-question-anchor min-w-0 space-y-4 ${focusMode ? "" : "lg:col-span-9 xl:col-span-7"}`}>
          <Card variant="elevated" padding="lg" className="border-t-2 border-t-nexus-accent">
            {/* Top Metadata & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nexus-border mb-4">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-mono font-bold text-nexus-accent px-2 py-0.5 rounded bg-nexus-accent/10 border border-nexus-accent/20">
                  {q?.question_id}
                </span>
                <Badge variant="default" size="sm">{q?.difficulty}</Badge>
                <Badge variant="cyan" size="sm">{q?.question_type?.replace(/_/g, ' ')}</Badge>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!q) return;
                    setNoteDraft(existingNote?.content || '');
                    setShowNoteModal(true);
                  }}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    existingNote
                      ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-accent'
                      : 'border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated'
                  }`}
                  title={existingNote ? 'Edit personal note' : 'Add personal note'}
                  aria-label="Personal note"
                >
                  <StickyNote className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => q && void toggleBookmark(q.question_id)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    q && isBookmarked(q.question_id)
                      ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-accent'
                      : 'border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated'
                  }`}
                  title={q && isBookmarked(q.question_id) ? 'Remove bookmark (K)' : 'Bookmark (K)'}
                  aria-label={q && isBookmarked(q.question_id) ? 'Remove bookmark' : 'Bookmark question'}
                >
                  <Bookmark className={`w-4 h-4 ${q && isBookmarked(q.question_id) ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleMarkForReview()}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    currentItem?.isMarkedForReview
                      ? 'bg-amber-500/20 border-amber-500 text-amber-500'
                      : 'border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated'
                  }`}
                  title="Mark for review (M)"
                  aria-label={currentItem?.isMarkedForReview ? 'Unmark for review' : 'Mark for review'}
                >
                  <Flag className={`w-4 h-4 ${currentItem?.isMarkedForReview ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIssueDesc('');
                    setShowIssueModal(true);
                  }}
                  className="p-1.5 rounded-lg border border-nexus-border text-nexus-text-muted hover:text-nexus-error hover:border-nexus-error/40 transition-colors"
                  title="Report question issue"
                  aria-label="Report question issue"
                >
                  <AlertOctagon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Question Text */}
            <div key={currentItem?.questionId} className="quiz-question question-enter mb-5">
              <FormattedQuestionText text={q?.question_text || ''} />
            </div>

            {/* Answer Options */}
            <div className="space-y-3" role="radiogroup" aria-label="Answer options">
              {orderedDisplayOptions.map((opt: QuestionOption, optIdx: number) => {
                const isSelected = currentItem?.selectedOptionId === opt.id;
                const isCorrect = opt.id === q?.correct_option_id;
                const isEliminated = eliminatedSet.has(opt.id);

                let optionStyles =
                  'bg-nexus-elevated/40 border-nexus-border text-nexus-text hover:bg-nexus-elevated hover:border-nexus-accent/40';
                if (isSelected) {
                  optionStyles =
                    'bg-nexus-accent/15 border-nexus-accent text-nexus-text ring-1 ring-nexus-accent';
                }
                // Strict Exam Mode guard: NEVER expose correctness before final submission!
                if (isPracticeMode && hasAnsweredCurrent) {
                  if (isCorrect) {
                    optionStyles =
                      'bg-nexus-success/15 border-nexus-success text-nexus-text ring-1 ring-nexus-success';
                  } else if (isSelected && !isCorrect) {
                    optionStyles =
                      'bg-nexus-error/15 border-nexus-error text-nexus-text ring-1 ring-nexus-error';
                  }
                }

                const displayLetter = String.fromCharCode(65 + optIdx);

                return (
                  <div key={opt.id} className="flex items-stretch gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSelectOption(opt.id)}
                      className={`flex-1 text-left p-4 rounded-xl border cursor-pointer transition-all duration-150 flex items-start gap-3.5 min-w-0 ${optionStyles} ${
                        isEliminated && !isSelected ? 'opacity-50' : ''
                      }`}
                      role="radio"
                      aria-checked={isSelected}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-bold flex-shrink-0 ${
                          isSelected
                            ? 'bg-nexus-accent text-white dark:text-[#101316]'
                            : 'bg-nexus-surface border border-nexus-border text-nexus-text-secondary'
                        }`}
                      >
                        {displayLetter}
                      </span>

                      <span
                        className={`flex-1 text-base leading-relaxed pt-0.5 whitespace-pre-wrap break-words ${
                          isEliminated ? 'line-through decoration-nexus-text-muted' : ''
                        }`}
                      >
                        {opt.text}
                      </span>

                      {isPracticeMode && hasAnsweredCurrent && (
                        <span className="flex-shrink-0 pt-0.5">
                          {isCorrect && <CheckCircle2 className="w-5 h-5 text-nexus-success quiz-check" />}
                          {isSelected && !isCorrect && <XCircle className="w-5 h-5 text-nexus-error" />}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => void handleToggleEliminate(opt.id, e)}
                      className={`px-2 rounded-xl border text-xs transition-colors shrink-0 ${
                        isEliminated
                          ? 'bg-nexus-elevated border-nexus-border-strong text-nexus-text'
                          : 'border-nexus-border/50 text-nexus-text-muted hover:text-nexus-text hover:bg-nexus-elevated/60'
                      }`}
                      title={isEliminated ? 'Restore option' : 'Eliminate distractor (strike-through)'}
                      aria-label={isEliminated ? `Restore option ${displayLetter}` : `Eliminate option ${displayLetter}`}
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Practice Mode Immediate Explanation */}
            {isPracticeMode && hasAnsweredCurrent && (
              <div className={`nexus-answer-feedback mt-5 p-4 sm:p-5 rounded-xl border space-y-3 ${currentItem?.selectedOptionId === q?.correct_option_id ? "bg-nexus-success/10 border-nexus-success" : "bg-nexus-error/10 border-nexus-error"}`} role="status">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-nexus-accent" />
                    <span className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                      {currentItem?.selectedOptionId === q?.correct_option_id ? 'Correct! Here is why.' : 'Not quite. Here is why.'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-nexus-success font-bold">
                    Answer: {optionDisplayLetterMap[q?.correct_option_id || ''] || q?.correct_option_id}
                  </span>
                </div>

                {q?.explanation ? (
                  <FormattedQuestionText text={q.explanation} className="text-base text-nexus-text leading-relaxed" />
                ) : (
                  <p className="text-xs text-nexus-text-muted italic">No conceptual explanation provided in source bank.</p>
                )}

                {q?.option_explanations && Object.keys(q.option_explanations).length > 0 && (
                  <details ref={explanationRef} key={q.question_id} className="pt-3 border-t border-nexus-border text-sm text-nexus-text-secondary">
                    <summary className="cursor-pointer font-semibold mb-2">Why each option is right or wrong</summary>
                    <div className="space-y-2">
                    {orderedDisplayOptions.map((opt) => {
                      const exp = q.option_explanations?.[opt.id];
                      if (!exp) return null;
                      const displayLetter = optionDisplayLetterMap[opt.id] || opt.id;
                      return (
                        <div key={opt.id} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-nexus-text-muted shrink-0">
                            [{displayLetter}{displayLetter !== opt.id ? ` / key ${opt.id}` : ''}]
                          </span>
                          <span className="whitespace-pre-wrap break-words">{exp}</span>
                        </div>
                      );
                    })}
                    </div>
                  </details>
                )}

                {existingNote && (
                  <div className="pt-3 border-t border-nexus-border text-xs">
                    <span className="font-semibold text-nexus-accent block mb-1">Your Personal Note</span>
                    <p className="text-nexus-text-secondary whitespace-pre-wrap">{existingNote.content}</p>
                  </div>
                )}
              </div>
            )}

            {/* Optional Confidence Tracker */}
            <div className="mt-5 pt-4 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-nexus-text-muted">
                Confidence (optional — refines mastery & SRS):
              </span>
              <div className="flex items-center gap-1.5" role="group" aria-label="Confidence level">
                {CONFIDENCE_OPTIONS.map((opt) => {
                  const active = currentItem?.confidence === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => void handleSetConfidence(opt.id)}
                      title={opt.hint}
                      aria-pressed={active}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                        active
                          ? opt.activeCls
                          : 'border-nexus-border text-nexus-text-muted hover:text-nexus-text hover:bg-nexus-elevated'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Navigation */}
            <div className="quiz-action-bar flex flex-wrap items-center justify-between gap-2 mt-6 pt-4 border-t border-nexus-border">
              <Button
                variant="outline"
                size="md"
                onClick={() => void navigateToIndex(currentIndex - 1)}
                disabled={currentIndex === 0}
                icon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>

              {currentIndex < items.length - 1 && !hasAnsweredCurrent && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void navigateToIndex(currentIndex + 1)}
                >
                  Skip
                </Button>
              )}

              {currentIndex === items.length - 1 ? (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setShowSubmitModal(true)}
                  icon={<Send className="w-4 h-4" />}
                >
                  Review & Submit
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void navigateToIndex(currentIndex + 1)}
                  icon={<ChevronRight className="w-4 h-4" />}
                  iconPosition="right"
                >
                  Next
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Right Context Panel */}
        <div className={`min-w-0 space-y-4 ${focusMode ? "hidden" : "lg:col-span-12 xl:col-span-2"}`}>
          <Card padding="md">
            <h4 className="text-xs font-semibold text-nexus-text uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-nexus-accent" />
              Reference
            </h4>
            <div className="space-y-2 text-xs text-nexus-text-secondary">
              <div>
                <span className="text-[11px] text-nexus-text-muted block">Subject</span>
                <span className="text-nexus-text font-medium">{getSubjectDisplayName(q?.subject)}</span>
              </div>
              <div>
                <span className="text-[11px] text-nexus-text-muted block">Topic</span>
                <span className="text-nexus-text font-medium">{q?.topic}</span>
              </div>
              <div>
                <span className="text-[11px] text-nexus-text-muted block">Subtopic</span>
                <span className="text-nexus-text font-medium">{q?.subtopic}</span>
              </div>
              {q?.source?.section && (
                <div>
                  <span className="text-[11px] text-nexus-text-muted block">Syllabus Session</span>
                  <span className="text-nexus-text font-mono text-[11px]">{q.source.section}</span>
                </div>
              )}
              {q?.source?.document_id && (
                <div className="pt-2 border-t border-nexus-border space-y-0.5">
                  <span className="text-[11px] text-nexus-text-muted block">
                    {getOriginLabel(getQuestionOrigin(q))}
                  </span>
                  <span className="font-mono text-[11px] text-nexus-accent block break-words">
                    {q.source.document_id}
                  </span>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Submission Confirmation Modal */}
      <Modal
        isOpen={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        title="Confirm Submission"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-nexus-elevated border border-nexus-border">
              <span className="text-nexus-text-muted block">TOTAL</span>
              <span className="text-lg font-bold text-nexus-text">{items.length}</span>
            </div>
            <div className="p-3 rounded-xl bg-nexus-elevated border border-nexus-border">
              <span className="text-nexus-text-muted block">ANSWERED</span>
              <span className="text-lg font-bold text-nexus-accent">{answeredCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-nexus-elevated border border-nexus-border">
              <span className="text-nexus-text-muted block">UNANSWERED</span>
              <span className="text-lg font-bold text-nexus-error">{items.length - answeredCount}</span>
            </div>
            <div className="p-3 rounded-xl bg-nexus-elevated border border-nexus-border">
              <span className="text-nexus-text-muted block">MARKED</span>
              <span className="text-lg font-bold text-nexus-warning">{markedCount}</span>
            </div>
          </div>

          <div className="text-xs text-nexus-text-secondary flex items-center justify-between px-1">
            <span>{attempt.timeLimitMinutes ? 'Remaining time' : 'Elapsed time'}</span>
            <span className="font-mono font-bold text-nexus-text">{formatTimer(displayTimerSeconds)}</span>
          </div>

          {items.length - answeredCount > 0 && (
            <div className="p-3 rounded-xl bg-nexus-warning/15 border border-nexus-warning/40 flex items-start gap-2 text-xs text-nexus-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>You still have {items.length - answeredCount} unanswered question(s).</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-nexus-border">
            <Button variant="outline" size="md" onClick={() => setShowSubmitModal(false)}>
              Return to Session
            </Button>
            <Button
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              onClick={() => void executeFinalSubmit('manual')}
            >
              Submit & View Results
            </Button>
          </div>
        </div>
      </Modal>

      {/* Personal Note Modal */}
      <Modal isOpen={showNoteModal} onClose={() => setShowNoteModal(false)} title={`Personal Note — ${q?.question_id || ''}`} maxWidth="md">
        <div className="space-y-3">
          <p className="text-xs text-nexus-text-secondary">
            Stored strictly in {profile.displayName}&apos;s profile. Supports Markdown formatting and code fences.
          </p>
          <textarea
            rows={5}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write a mnemonic, command snippet, or distinction to remember..."
            className="w-full rounded-xl bg-nexus-elevated border border-nexus-border p-3 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowNoteModal(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={() => void handleSaveNote()}>Save Note</Button>
          </div>
        </div>
      </Modal>

      {/* Issue Report Modal */}
      <Modal isOpen={showIssueModal} onClose={() => setShowIssueModal(false)} title={`Report Issue — ${q?.question_id || ''}`} maxWidth="md">
        <div className="space-y-3">
          <label className="block text-xs font-medium text-nexus-text">
            Issue Category
            <select
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value as QuestionIssueReport['reason'])}
              className="mt-1 w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-2 text-xs text-nexus-text"
            >
              <option value="wrong_answer">Suspected wrong answer key</option>
              <option value="ambiguous">Ambiguous wording or multiple valid answers</option>
              <option value="explanation">Unclear or inaccurate explanation</option>
              <option value="typo">Typo or formatting error</option>
              <option value="duplicate">Duplicate question</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-nexus-text">
            Details
            <textarea
              rows={4}
              value={issueDesc}
              onChange={(e) => setIssueDesc(e.target.value)}
              placeholder="Explain what should be reviewed..."
              className="mt-1 w-full rounded-lg bg-nexus-elevated border border-nexus-border p-3 text-xs text-nexus-text"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowIssueModal(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!issueDesc.trim()} onClick={() => void handleSubmitIssue()}>
              Log Issue
            </Button>
          </div>
        </div>
      </Modal>

      <KeyboardShortcutsModal isOpen={showShortcutsModal} onClose={() => setShowShortcutsModal(false)} />
    </div>
  );
};
