import React, { useRef, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Play, RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService } from '@/services/quiz/quiz.service';
import { classifyRevisionRecord, RevisionBucket } from '@/services/learning/srs.engine';
import { CCEE_SUBJECT_IDS, CMCE_PRIMARY_SUBJECT_IDS, getSubjectShortTitle } from '@/data/subject-registry';
import { Question, RevisionScheduleRecord, Subject } from '@/types';
import { addDaysToDateKey, formatShortDate, getTodayKey } from '@/utils/dates';

const BUCKET_OPTIONS: { id: 'all' | RevisionBucket; label: string }[] = [
  { id: 'all', label: 'All Scheduled' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'due_today', label: 'Due Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'frequently_incorrect', label: 'Frequently Incorrect' },
  { id: 'recently_learned', label: 'Recently Learned' },
  { id: 'confidently_answered', label: 'Confidently Answered' },
  { id: 'correctly_guessed', label: 'Correctly Guessed' },
  { id: 'forgotten_concepts', label: 'Forgotten' },
  { id: 'mastered_refresh', label: 'Mastered Refresh' },
];

export const RevisionCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const { profileId, profile } = useApp();

  const launchLock = useRef(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState("");
  const [records, setRecords] = useState<RevisionScheduleRecord[]>([]);
  const [questionMap, setQuestionMap] = useState<Map<string, Question>>(new Map());
  const [bucketFilter, setBucketFilter] = useState<'all' | RevisionBucket>('all');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const todayKey = getTodayKey();

  useEffect(() => {
    let active = true;
    setIsLoading(true); setLoadError(false);
    Promise.all([
      questionRepository.getRevisionSchedules(profileId),
      questionRepository.getAllQuestions(),
    ])
      .then(([revs, qs]) => {
        if (!active) return;
        setRecords(revs);
        setQuestionMap(new Map(qs.map((q) => [q.question_id, q])));
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileId, reloadKey]);

  const enriched = useMemo(
    () =>
      records.map((r) => ({
        record: r,
        question: questionMap.get(r.questionId),
        buckets: classifyRevisionRecord(r, todayKey),
      })),
    [records, questionMap, todayKey]
  );

  const dueCount = enriched.filter((e) => e.record.nextReviewDate <= todayKey).length;
  const overdueCount = enriched.filter((e) => e.record.nextReviewDate < todayKey).length;
  const estMinutes = Math.max(0, Math.round((dueCount * 70) / 60));

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (subjectFilter === 'all' || r.subject === subjectFilter) {
        if (r.topic) set.add(r.topic);
      }
    }
    return Array.from(set).sort();
  }, [records, subjectFilter]);

  const filtered = useMemo(
    () =>
      enriched
        .filter((e) => {
          if (bucketFilter !== 'all' && !e.buckets.includes(bucketFilter)) return false;
          if (subjectFilter !== 'all' && e.record.subject !== subjectFilter) return false;
          if (topicFilter !== 'all' && e.record.topic !== topicFilter) return false;
          return true;
        })
        .sort((a, b) => a.record.nextReviewDate.localeCompare(b.record.nextReviewDate)),
    [enriched, bucketFilter, subjectFilter, topicFilter]
  );

  // 14-day upcoming workload calendar
  const workloadDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const dk = addDaysToDateKey(todayKey, idx);
      const count = records.filter((r) =>
        idx === 0 ? r.nextReviewDate <= dk : r.nextReviewDate === dk
      ).length;
      return { date: dk, count };
    });
  }, [records, todayKey]);

  const filteredDue = enriched.filter(e => e.record.nextReviewDate <= todayKey && (subjectFilter === 'all' || e.record.subject === subjectFilter) && (topicFilter === 'all' || e.record.topic === topicFilter));
  const handleStartDueRevision = async () => {
    if (launchLock.current || !filteredDue.length) return;
    launchLock.current = true; setLaunching(true); setLaunchError('');
    try {
      const att = await QuizService.createAttempt(profileId, {
        stage: 'all',
        subject: subjectFilter,
        topics: topicFilter !== 'all' ? [topicFilter] : [],
        difficulty: 'mixed',
        questionCount: Math.min(25, filteredDue.length),
        selection: 'due_revision',
        practiceModeId: 'due_revision',
        mode: 'practice',
        randomizeQuestions: true,
        randomizeOptions: false,
        customTitle: 'Scheduled SRS Revision',
      });
      navigate(`/quiz/${att.id}`);
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : "Could not start revision. Try again.");
    } finally { launchLock.current = false; setLaunching(false); }
  };

  if (loadError) return <StudyLoadError retry={() => setReloadKey(k => k + 1)} />;
  if (isLoading) return <StudyLoading label="Loading revision schedule…" />;
  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Revision center</h1>
          <p className="workspace-description">
            Spaced repetition schedule adapting intervals to accuracy and confidence (Incorrect +1d, Guessed +1d, Unsure +3d, Confident +7d → 14d+).
          </p>
        </div>
        {filteredDue.length > 0 && (
          <Button isLoading={launching} variant="primary" size="md" icon={<Play className="w-4 h-4 fill-current" />} onClick={() => void handleStartDueRevision()}>
            Start Due Revision ({Math.min(25, filteredDue.length)})
          </Button>
        )}
      </div>

      {launchError && <p role="alert" className="text-sm text-nexus-error">{launchError}</p>}
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Due Today (+ Overdue)</span>
          <div className="text-2xl font-bold font-mono text-nexus-accent mt-0.5">{dueCount}</div>
          <span className="text-[10px] text-nexus-text-muted">{overdueCount} overdue</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Estimated Time</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-0.5 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-nexus-accent" />
            <span>{estMinutes}m</span>
          </div>
          <span className="text-[10px] text-nexus-text-muted">~70s incl. explanation</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Total Tracked Items</span>
          <div className="text-2xl font-bold font-mono text-nexus-text mt-0.5">{records.length}</div>
          <span className="text-[10px] text-nexus-text-muted">Profile: {profile.displayName}</span>
        </Card>
        <Card padding="sm">
          <span className="text-[11px] text-nexus-text-muted">Mastered Refresh Queue</span>
          <div className="text-2xl font-bold font-mono text-nexus-success mt-0.5">
            {enriched.filter((e) => e.buckets.includes('mastered_refresh')).length}
          </div>
          <span className="text-[10px] text-nexus-text-muted">14+ day intervals</span>
        </Card>
      </div>

      {/* 14-day Upcoming Revision Calendar */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-nexus-text flex items-center gap-2">
          <Calendar className="w-4 h-4 text-nexus-accent" />
          14-Day Revision Workload
        </h2>
        <div className="grid grid-cols-7 lg:grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5">
          {workloadDays.map((d, idx) => (
            <div
              key={d.date}
              className={`p-2 rounded-lg border text-center ${
                idx === 0 && d.count > 0
                  ? 'border-nexus-accent bg-nexus-accent/15'
                  : d.count > 0
                  ? 'border-nexus-border bg-nexus-elevated/70'
                  : 'border-nexus-border/40 bg-nexus-bg-secondary/40'
              }`}
            >
              <div className="text-[9px] font-mono text-nexus-text-muted">{idx === 0 ? 'Today' : formatShortDate(d.date).split(' ')[1]}</div>
              <div className={`text-xs font-bold font-mono mt-0.5 ${d.count > 0 ? 'text-nexus-text' : 'text-nexus-text-muted/60'}`}>
                {d.count}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Filters */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {BUCKET_OPTIONS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBucketFilter(b.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                bucketFilter === b.id
                  ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold'
                  : 'bg-nexus-elevated border border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-nexus-border">
          <select
            aria-label="Filter revision by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value as Subject | 'all');
              setTopicFilter('all');
            }}
            className="rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-xs text-nexus-text"
          >
            <option value="all">All Subjects</option>
            <optgroup label="CCEE">
              {CCEE_SUBJECT_IDS.map((id) => (
                <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
              ))}
            </optgroup>
            <optgroup label="CMCE">
              {CMCE_PRIMARY_SUBJECT_IDS.map((id) => (
                <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
              ))}
            </optgroup>
          </select>
          <select
            aria-label="Filter revision by topic"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-xs text-nexus-text"
          >
            <option value="all">All Topics ({availableTopics.length})</option>
            {availableTopics.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </Card>

      {/* Queue List */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-nexus-text">
          Revision Queue ({filtered.length})
        </h2>
        {isLoading ? (
          <p className="text-xs text-nexus-text-muted py-8 text-center">Loading revision schedule…</p>
        ) : records.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-nexus-border rounded-xl">
            <Sparkles className="w-8 h-8 text-nexus-accent/60 mx-auto" />
            <p className="text-sm font-semibold text-nexus-text">No revision history yet</p>
            <p className="text-xs text-nexus-text-muted max-w-md mx-auto">
              Complete your first practice session or mock exam to populate your spaced repetition queue automatically.
            </p>
            <Button size="sm" variant="primary" onClick={() => navigate('/ccee/practice')}>
              Start Practice
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center space-y-1 text-xs text-nexus-text-muted">
            <CheckCircle2 className="w-7 h-7 text-nexus-success mx-auto mb-1" />
            <p className="font-semibold text-nexus-text">No items match this filter</p>
            <p>All matching scheduled reviews are complete for now.</p>
          </div>
        ) : (
          <div className="divide-y divide-nexus-border/40">
            {filtered.slice(0, 60).map(({ record, question }) => {
              const isOverdue = record.nextReviewDate < todayKey;
              const isDueToday = record.nextReviewDate === todayKey;
              return (
                <div key={record.compositeKey} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-nexus-accent">{record.questionId}</span>
                      <Badge variant="outline" size="sm">{getSubjectShortTitle(record.subject)}</Badge>
                      <Badge variant={isOverdue ? 'error' : isDueToday ? 'warning' : 'default'} size="sm">
                        {isOverdue ? 'Overdue' : isDueToday ? 'Due today' : `Due ${formatShortDate(record.nextReviewDate)}`}
                      </Badge>
                      {record.lastConfidence && (
                        <span className="text-[10px] font-mono text-nexus-text-muted capitalize">({record.lastConfidence})</span>
                      )}
                    </div>
                    <p className="text-nexus-text truncate">{question?.question_text || record.topic}</p>
                    <p className="text-[11px] font-mono text-nexus-text-muted">
                      Interval: {record.intervalDays}d · Reviews: {record.reviewCount} · Streak: {record.consecutiveCorrect}✓ / {record.consecutiveIncorrect}✗
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => navigate(`/question-bank?id=${record.questionId}`)}
                  >
                    Inspect
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
