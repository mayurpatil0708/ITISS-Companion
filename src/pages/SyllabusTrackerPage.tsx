import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Info, Play, AlertTriangle } from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { makeCompositeKey } from '@/services/storage/indexeddb.repository';
import { buildSyllabusFromQuestions, SyllabusEntry } from '@/data/syllabus.data';
import { CCEE_SUBJECT_IDS, getSubjectShortTitle } from '@/data/subject-registry';
import { calculateEvidenceMastery, MasteryAttemptEvent } from '@/services/learning/mastery.engine';
import { AttemptRecord, Question, Subject, SyllabusProgressRecord } from '@/types';
import { getTodayKey } from '@/utils/dates';

export const SyllabusTrackerPage: React.FC = () => {
  const navigate = useNavigate();
  const { profileId } = useApp();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [studiedMap, setStudiedMap] = useState<Map<string, SyllabusProgressRecord>>(new Map());
  const [dueRevisionIds, setDueRevisionIds] = useState<Set<string>>(new Set());
  const [selectedSubject, setSelectedSubject] = useState<Subject | 'all'>('ndc');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true); setLoadError(false);
    Promise.all([
      questionRepository.getAllQuestions(),
      questionRepository.getAllAttempts(profileId),
      questionRepository.getSyllabusProgress(profileId),
      questionRepository.getRevisionSchedules(profileId),
    ])
      .then(([qs, atts, progress, revs]) => {
        if (!active) return;
        setQuestions(qs);
        setAttempts(atts);
        setStudiedMap(new Map(progress.map((p) => [p.entryId, p])));
        const today = getTodayKey();
        setDueRevisionIds(new Set(revs.filter((r) => r.nextReviewDate <= today).map((r) => r.questionId)));
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId, reloadKey]);

  const entries = useMemo(() => {
    const cceeQs = questions.filter((q) => CCEE_SUBJECT_IDS.includes(q.subject as any));
    return buildSyllabusFromQuestions(cceeQs);
  }, [questions]);

  const eventsByQ = useMemo(() => {
    const map = new Map<string, MasteryAttemptEvent[]>();
    for (const att of attempts) {
      if (att.mode === "exam" && !att.isCompleted) continue;
      for (const item of att.items) {
        if (!item.selectedOptionId) continue;
        const arr = map.get(item.questionId) || [];
        arr.push({
          questionId: item.questionId,
          isCorrect: item.selectedOptionId === item.originalQuestion.correct_option_id,
          confidence: item.confidence,
          difficulty: item.originalQuestion.difficulty || 'intermediate',
          timestamp: item.answeredAt || att.submittedAt || att.startedAt,
        });
        map.set(item.questionId, arr);
      }
    }
    return map;
  }, [attempts]);

  const qById = useMemo(() => new Map(questions.map((q) => [q.question_id, q])), [questions]);

  const visibleEntries = useMemo(
    () => (selectedSubject === 'all' ? entries : entries.filter((e) => e.subject === selectedSubject)),
    [entries, selectedSubject]
  );

  const toggleStudied = async (entry: SyllabusEntry) => {
    const prev = studiedMap.get(entry.entryId);
    const nextStudied = !(prev?.studied);
    const now = new Date().toISOString();
    const record: SyllabusProgressRecord = {
      compositeKey: makeCompositeKey(profileId, entry.entryId),
      profileId,
      entryId: entry.entryId,
      subject: entry.subject,
      sessionLabel: entry.sessionLabel,
      studied: nextStudied,
      studiedAt: nextStudied ? now : undefined,
      updatedAt: now,
    };
    await questionRepository.saveSyllabusProgress(profileId, record);
    setStudiedMap((m) => new Map(m).set(entry.entryId, record));
  };

  const studiedCount = visibleEntries.filter((e) => studiedMap.get(e.entryId)?.studied).length;

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      <div>
        <h1 className="workspace-title">Syllabus tracker</h1>
        <p className="workspace-description">
          Session-wise progress across all five CCEE subjects, separating manual study completion from demonstrated mastery.
        </p>
      </div>

      <div className="p-3.5 rounded-xl border border-nexus-border bg-nexus-elevated/40 flex items-start gap-2.5 text-xs text-nexus-text-secondary">
        <Info className="w-4 h-4 text-nexus-accent shrink-0 mt-0.5" />
        <p>
          <strong>Data provenance:</strong> The external PGCP-ITISS August 2026 PDF was not bundled in this repo, so session rows below are derived from verified <code className="font-mono">source.section</code> mappings across all 1,200 CCEE practice questions. Checking &ldquo;Studied&rdquo; does <strong>not</strong> grant exam mastery — mastery requires attempted question evidence.
        </p>
      </div>

      {/* Subject Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', ...CCEE_SUBJECT_IDS] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedSubject(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                selectedSubject === id
                  ? 'bg-nexus-accent text-white dark:text-[#101316]'
                  : 'bg-nexus-surface border border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              {id === 'all' ? 'All CCEE' : getSubjectShortTitle(id)}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1 min-w-44"><span className="text-sm text-nexus-text-secondary">Studied {studiedCount} / {visibleEntries.length} sessions</span>
          <div role="progressbar" aria-label="Manual syllabus progress" aria-valuemin={0} aria-valuemax={visibleEntries.length || 1} aria-valuenow={studiedCount} className="h-2 bg-nexus-elevated rounded-full overflow-hidden"><div className="h-full bg-nexus-accent" style={{width: (visibleEntries.length ? studiedCount / visibleEntries.length * 100 : 0) + "%"}} /></div>
        </div>
      </div>

      {isLoading ? (
        <StudyLoading label="Loading syllabus sessions…" />
      ) : loadError ? (
        <StudyLoadError retry={() => setReloadKey(k => k + 1)} />
      ) : (
        <div className="space-y-3">
          {visibleEntries.map((entry) => {
            const studied = Boolean(studiedMap.get(entry.entryId)?.studied);
            const entryQs = entry.questionIds.map((id) => qById.get(id)).filter((q): q is Question => Boolean(q));
            const entryEvents = entry.questionIds.flatMap((id) => eventsByQ.get(id) || []);
            const mastery = calculateEvidenceMastery({
              questions: entryQs,
              events: entryEvents,
              minSample: Math.min(5, Math.max(1, entryQs.length)),
              subjectOrTopicLabel: entry.sessionLabel,
            });
            const dueCount = entry.questionIds.filter((id) => dueRevisionIds.has(id)).length;

            return (
              <Card key={entry.entryId} padding="md" className="space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void toggleStudied(entry)}
                      className="mt-0.5 shrink-0"
                      aria-label={studied ? `Mark ${entry.sessionLabel} not studied` : `Mark ${entry.sessionLabel} studied`}
                      title="Manual study status (does not equate to mastery)"
                    >
                      <CheckCircle2 className={`w-5 h-5 ${studied ? 'text-nexus-success' : 'text-nexus-text-muted/40 hover:text-nexus-accent'}`} />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-nexus-accent">{entry.sessionLabel}</span>
                        <Badge variant="outline" size="sm">{getSubjectShortTitle(entry.subject)}</Badge>
                        <Badge variant={mastery.badgeVariant} size="sm">{mastery.label}</Badge>
                        {entry.coverageStatus !== 'covered' && (
                          <Badge variant="warning" size="sm">
                            <AlertTriangle className="w-3 h-3" /> Low Q coverage
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-nexus-text mt-1">{entry.topic}</h3>
                      <details className="text-sm text-nexus-text-secondary mt-1"><summary className="cursor-pointer">{entry.subtopics.length} syllabus subtopics</summary><ul className="list-disc pl-5 space-y-1">{entry.subtopics.map((subtopic, i) => <li key={i}>{subtopic}</li>)}</ul></details>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                    <div className="font-mono text-[11px] text-nexus-text-secondary text-right">
                      <div>Practice: {mastery.uniqueAttempted}/{entry.questionCount} ({mastery.uniqueCoveragePct}%)</div>
                      <div className="text-nexus-text-muted">
                        {dueCount > 0 ? `${dueCount} due rev` : 'No due rev'}
                        {mastery.scorePct !== null ? ` · Mastery ${mastery.scorePct}%` : ''}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Play className="w-3 h-3" />}
                      onClick={() =>
                        navigate('/ccee/practice', {
                          state: {
                            stage: 'ccee',
                            subject: entry.subject,
                            topics: [entry.topic],
                            sections: [entry.sessionLabel],
                          },
                        })
                      }
                    >
                      Practice
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
