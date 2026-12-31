import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  Sparkles,
  Check,
  Search,
  Play,
  Eye,
  FileQuestion,
  Network,
  Code2,
  Monitor,
  Cloud,
  ShieldAlert,
  ShieldCheck,
  ClipboardCheck,
  Key,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService, PracticeConfig } from '@/services/quiz/quiz.service';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  getQuestionStage,
  getSubjectConfig,
  getSubjectShortTitle,
  matchesSubjectFilter,
  resolveSubjectFromRoute,
} from '@/data/subject-registry';
import { Subject, Difficulty, Question, ExamStage } from '@/types';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Sparkles,
  Network,
  Code2,
  Monitor,
  Cloud,
  ShieldAlert,
  ShieldCheck,
  ClipboardCheck,
  Search,
  Key,
};

interface SubtopicInfo {
  subtopic: string;
  subtopicId?: string;
  count: number;
}

interface TopicGroup {
  topic: string;
  topicId?: string;
  count: number;
  subject: Subject;
  sections: string[];
  subtopics: SubtopicInfo[];
}

export const PracticeSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { stage: routeStageParam, moduleSlug } = useParams<{ stage?: string; moduleSlug?: string }>();
  const { profileId } = useApp();

  // Determine stage from route or query
  const detectedRouteStage: ExamStage | 'all' = useMemo(() => {
    if (routeStageParam === 'ccee' || location.pathname.startsWith('/ccee')) return 'ccee';
    if (routeStageParam === 'cmce' || location.pathname.startsWith('/cmce')) return 'cmce';
    if (location.state?.stage === 'ccee' || location.state?.stage === 'cmce') return location.state.stage;
    return 'all';
  }, [routeStageParam, location.pathname, location.state]);

  // Detect subject from URL query param, route moduleSlug, path, or navigation state
  const detectedSubject: Subject | 'all' = useMemo(() => {
    const searchParams = new URLSearchParams(location.search);
    const querySubject = searchParams.get('subject') || searchParams.get('module');
    if (querySubject) {
      return resolveSubjectFromRoute(querySubject) || (querySubject as Subject);
    }
    if (moduleSlug) {
      const resolved = resolveSubjectFromRoute(moduleSlug);
      if (resolved) return resolved;
    }
    const parts = location.pathname.split('/').filter(Boolean);
    const practiceIdx = parts.indexOf('practice');
    if (practiceIdx >= 0 && parts[practiceIdx + 1]) {
      const resolved = resolveSubjectFromRoute(parts[practiceIdx + 1]);
      if (resolved) return resolved;
    }
    if (location.state?.subject) {
      return resolveSubjectFromRoute(location.state.subject) || location.state.subject;
    }
    return 'all';
  }, [location, moduleSlug]);

  const [stageFilter, setStageFilter] = useState<ExamStage | 'all'>(() => {
    if (detectedRouteStage !== 'all') return detectedRouteStage;
    if (detectedSubject !== 'all' && CCEE_SUBJECT_IDS.includes(detectedSubject as any)) return 'ccee';
    if (detectedSubject !== 'all' && (CMCE_PRIMARY_SUBJECT_IDS as readonly string[]).includes(detectedSubject)) return 'cmce';
    return 'all';
  });
  const [subject, setSubject] = useState<Subject | 'all'>(detectedSubject);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(() => location.state?.topics || []);
  const [selectedSubtopics, setSelectedSubtopics] = useState<string[]>(() => location.state?.subtopics || []);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [topicSearch, setTopicSearch] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty | 'mixed'>(() => location.state?.difficulty || 'mixed');
  const [selection, setSelection] = useState<PracticeConfig['selection']>(() => location.state?.selection || 'all');
  const [mode, setMode] = useState<'practice' | 'exam'>('practice');
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [randomizeOptions, setRandomizeOptions] = useState(false);
  const [prioritizeRevision, setPrioritizeRevision] = useState(false);
  const [enableTimer, setEnableTimer] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(30);
  const [customQuestionCount, setCustomQuestionCount] = useState<number>(20);

  // Question bank state
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [eligibleCount, setEligibleCount] = useState<number>(0);
  const [isStarting, setIsStarting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Synchronize subject/stage when route changes
  useEffect(() => {
    setSubject(detectedSubject);
    if (detectedRouteStage !== 'all') {
      setStageFilter(detectedRouteStage);
    } else if (detectedSubject !== 'all') {
      if (CCEE_SUBJECT_IDS.includes(detectedSubject as any)) setStageFilter('ccee');
      else setStageFilter('cmce');
    }
    if (location.state?.topics) setSelectedTopics(location.state.topics);
    if (location.state?.subtopics) setSelectedSubtopics(location.state.subtopics);
    if (location.state?.difficulty) setDifficulty(location.state.difficulty);
    if (location.state?.selection) setSelection(location.state.selection);
  }, [detectedSubject, detectedRouteStage, location.state]);

  // Load all questions from repository
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const questions = await questionRepository.getAllQuestions();
        if (isMounted) setAllQuestions(questions);
      } catch (err) {
        console.error('Failed to load questions', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Live subject counts from loaded questions
  const liveSubjectCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0, cmce: 0, ccee: 0 };
    for (const q of allQuestions) {
      counts.all++;
      const st = getQuestionStage(q);
      if (st === 'cmce') counts.cmce++;
      if (st === 'ccee') counts.ccee++;
    }
    for (const id of [...CMCE_PRIMARY_SUBJECT_IDS, ...CCEE_SUBJECT_IDS]) {
      counts[id] = allQuestions.filter((q) => matchesSubjectFilter(q.subject, id)).length;
    }
    return counts;
  }, [allQuestions]);

  // Subject cards matching active stage
  const subjectCards = useMemo(() => {
    const showCmce = stageFilter === 'all' || stageFilter === 'cmce';
    const showCcee = stageFilter === 'all' || stageFilter === 'ccee';
    const cards: { id: Subject | 'all'; label: string; count: number; icon: React.FC<{ className?: string }>; color: string; stageTag?: string }[] = [
      {
        id: 'all',
        label: stageFilter === 'ccee' ? 'All CCEE' : stageFilter === 'cmce' ? 'All CMCE' : 'All Banks',
        count:
          stageFilter === 'ccee'
            ? liveSubjectCounts.ccee
            : stageFilter === 'cmce'
            ? liveSubjectCounts.cmce
            : liveSubjectCounts.all,
        icon: Sparkles,
        color: 'text-nexus-accent',
      },
    ];

    if (showCcee) {
      for (const id of CCEE_SUBJECT_IDS) {
        const cfg = getSubjectConfig(id)!;
        cards.push({
          id,
          label: cfg.shortTitle,
          count: liveSubjectCounts[id] || 0,
          icon: ICON_MAP[cfg.icon] || ShieldCheck,
          color: cfg.accentClass || 'text-nexus-accent',
          stageTag: cfg.paperCode,
        });
      }
    }
    if (showCmce) {
      for (const id of CMCE_PRIMARY_SUBJECT_IDS) {
        const cfg = getSubjectConfig(id)!;
        cards.push({
          id,
          label: cfg.shortTitle,
          count: liveSubjectCounts[id] || 0,
          icon: ICON_MAP[cfg.icon] || Monitor,
          color: cfg.accentClass || 'text-nexus-accent',
          stageTag: 'CMCE',
        });
      }
    }
    return cards;
  }, [stageFilter, liveSubjectCounts]);

  // Compute available topics and nested subtopics based on chosen stage + subject
  const availableTopics: TopicGroup[] = useMemo(() => {
    const topicMap: Record<
      string,
      {
        count: number;
        subject: Subject;
        topicId?: string;
        sections: Set<string>;
        subtopics: Record<string, { count: number; subtopicId?: string }>;
      }
    > = {};

    for (const q of allQuestions) {
      if (stageFilter !== 'all' && getQuestionStage(q) !== stageFilter) continue;
      if (!matchesSubjectFilter(q.subject, subject)) continue;

      const topName = q.topic || 'General';
      if (!topicMap[topName]) {
        topicMap[topName] = {
          count: 0,
          subject: q.subject,
          topicId: q.topic_id || q.topicId,
          sections: new Set(),
          subtopics: {},
        };
      }
      topicMap[topName].count++;
      if (q.source?.section) topicMap[topName].sections.add(String(q.source.section));

      const subName = q.subtopic || topName;
      if (!topicMap[topName].subtopics[subName]) {
        topicMap[topName].subtopics[subName] = {
          count: 0,
          subtopicId: q.subtopic_id || q.subtopicId,
        };
      }
      topicMap[topName].subtopics[subName].count++;
    }

    return Object.entries(topicMap)
      .map(([topic, data]) => ({
        topic,
        topicId: data.topicId,
        count: data.count,
        subject: data.subject,
        sections: Array.from(data.sections),
        subtopics: Object.entries(data.subtopics)
          .map(([subtopic, subData]) => ({
            subtopic,
            subtopicId: subData.subtopicId,
            count: subData.count,
          }))
          .sort((a, b) => b.count - a.count),
      }))
      .sort((a, b) => b.count - a.count);
  }, [allQuestions, stageFilter, subject]);

  // Calculate live preview of eligible questions count
  useEffect(() => {
    let isMounted = true;
    const calculateEligible = async () => {
      try {
        if (allQuestions.length > 0 && selection === 'all') {
          let list = allQuestions;
          if (stageFilter !== 'all') {
            list = list.filter((q) => getQuestionStage(q) === stageFilter);
          }
          if (subject !== 'all') {
            list = list.filter((q) => matchesSubjectFilter(q.subject, subject));
          }
          if (selectedTopics.length > 0) {
            const topSet = new Set(selectedTopics);
            list = list.filter(
              (q) =>
                topSet.has(q.topic) ||
                topSet.has(q.topic_id) ||
                (q.topicId && topSet.has(q.topicId))
            );
          }
          if (selectedSubtopics.length > 0) {
            const subSet = new Set(selectedSubtopics);
            list = list.filter(
              (q) =>
                subSet.has(q.subtopic) ||
                subSet.has(q.subtopic_id) ||
                (q.subtopicId && subSet.has(q.subtopicId))
            );
          }
          if (difficulty !== 'mixed') {
            list = list.filter((q) => q.difficulty === difficulty);
          }
          if (isMounted) setEligibleCount(list.length);
          return;
        }

        const matches = await questionRepository.getQuestions({
          profileId,
          stage: stageFilter,
          subject,
          topics: selectedTopics.length > 0 ? selectedTopics : undefined,
          subtopics: selectedSubtopics.length > 0 ? selectedSubtopics : undefined,
          difficulty,
          selection,
        });
        if (isMounted) setEligibleCount(matches.length);
      } catch (e) {
        console.error(e);
      }
    };
    calculateEligible();
    return () => {
      isMounted = false;
    };
  }, [profileId, stageFilter, subject, selectedTopics, selectedSubtopics, difficulty, selection, allQuestions]);

  // Filtered topics for search (includes syllabus session metadata!)
  const filteredTopics = useMemo(() => {
    if (!topicSearch.trim()) return availableTopics;
    const query = topicSearch.toLowerCase();
    return availableTopics.filter(
      (t) =>
        t.topic.toLowerCase().includes(query) ||
        (t.topicId && t.topicId.toLowerCase().includes(query)) ||
        t.sections.some((sec) => sec.toLowerCase().includes(query)) ||
        t.subtopics.some((st) => st.subtopic.toLowerCase().includes(query))
    );
  }, [availableTopics, topicSearch]);

  const toggleTopic = (topicName: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topicName) ? prev.filter((t) => t !== topicName) : [...prev, topicName]
    );
  };

  const toggleSubtopic = (subtopicName: string) => {
    setSelectedSubtopics((prev) =>
      prev.includes(subtopicName)
        ? prev.filter((st) => st !== subtopicName)
        : [...prev, subtopicName]
    );
  };

  const toggleTopicExpand = (topicName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicName)) next.delete(topicName);
      else next.add(topicName);
      return next;
    });
  };

  const selectAllTopics = () => {
    setSelectedTopics(filteredTopics.map((t) => t.topic));
    setSelectedSubtopics([]);
  };

  const clearTopicSelection = () => {
    setSelectedTopics([]);
    setSelectedSubtopics([]);
  };

  const handleStartPractice = async () => {
    if (eligibleCount === 0) return;
    setIsStarting(true);
    try {
      const config: PracticeConfig = {
        stage: stageFilter,
        subject,
        topics: selectedTopics,
        subtopics: selectedSubtopics.length > 0 ? selectedSubtopics : undefined,
        difficulty,
        questionCount: Math.min(customQuestionCount, eligibleCount),
        selection,
        mode,
        randomizeQuestions,
        randomizeOptions,
        prioritizeRevision,
        timeLimitMinutes: enableTimer ? timerMinutes : undefined,
      };

      const attempt = await QuizService.createAttempt(profileId, config);
      navigate(`/quiz/${attempt.id}`);
    } catch (err: unknown) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to generate quiz');
      setIsStarting(false);
    }
  };

  const effectiveCount = Math.min(customQuestionCount, eligibleCount);

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-12">
      {/* Page Header */}
      <div>
        <h1 className="workspace-title">Set up practice</h1>
        <p className="workspace-description">
          Choose a track and subject, filter by topic, difficulty, or mastery pool, and start when ready.
        </p>
        <a className="module-practice mt-3 lg:hidden" href="#session-summary">Jump to session summary</a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Configuration Controls */}
        <div className="lg:col-span-2 space-y-6">
          {/* Step 1: Stage & Subject Selection */}
          <Card padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider">
                1. Select Certification Stage & Subject
              </label>
              <div className="flex items-center gap-1.5">
                {(['all', 'ccee', 'cmce'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStageFilter(st);
                      setSubject('all');
                      setSelectedTopics([]);
                      setSelectedSubtopics([]);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                      stageFilter === st
                        ? 'bg-nexus-accent text-white dark:text-[#101316]'
                        : 'bg-nexus-elevated text-nexus-text-secondary border border-nexus-border hover:text-nexus-text'
                    }`}
                  >
                    {st === 'all' ? 'All' : st.toUpperCase()} ({(st === 'all' ? liveSubjectCounts.all : liveSubjectCounts[st]).toLocaleString()})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {subjectCards.map((sub) => {
                const Icon = sub.icon;
                const isSelected =
                  subject === sub.id ||
                  (sub.id === 'cosa' && (subject === 'linux' || subject === 'windows' || subject === 'cross_platform'));
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setSubject(sub.id);
                      setSelectedTopics([]);
                      setSelectedSubtopics([]);
                    }}
                    className={`p-3 rounded-lg border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-text font-semibold shadow-xs'
                        : 'bg-nexus-elevated/40 border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1.5">
                      <Icon className={`w-4 h-4 ${sub.color}`} />
                      <span className="text-[10px] font-mono text-nexus-text-muted">
                        {sub.count.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="text-xs truncate font-medium">{sub.label}</span>
                      {sub.stageTag && (
                        <span className="text-[9px] uppercase px-1 rounded bg-nexus-surface border border-nexus-border text-nexus-text-muted font-mono shrink-0">
                          {sub.stageTag}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Step 2: Topics & Subtopics Selection */}
          <Card padding="md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block">
                  2. Select Topics & Subtopics (
                  {selectedTopics.length === 0 && selectedSubtopics.length === 0
                    ? 'All Selected'
                    : `${selectedTopics.length} Topics, ${selectedSubtopics.length} Subtopics`}
                  )
                </label>
                <span className="text-[11px] text-nexus-text-muted">
                  Click a topic to toggle, or expand to select specific subtopics
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={selectAllTopics}>
                  Select All
                </Button>
                {(selectedTopics.length > 0 || selectedSubtopics.length > 0) && (
                  <Button variant="ghost" size="sm" onClick={clearTopicSelection}>
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Topic Search input */}
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-nexus-text-muted absolute left-3 top-2.5" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder="Search topics, subtopics, or session (e.g. Session 13, PKI, Wazuh, DNS)..."
                className="w-full bg-nexus-elevated border border-nexus-border rounded pl-9 pr-3 py-1.5 text-xs text-nexus-text placeholder:text-nexus-text-muted focus:outline-none focus:border-nexus-accent"
              />
            </div>

            {/* Topics & Subtopics Scrollable List */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {filteredTopics.length === 0 ? (
                <p className="text-xs text-nexus-text-muted py-4 text-center">No topics match your current filter.</p>
              ) : (
                filteredTopics.map((top) => {
                  const isSelected = selectedTopics.includes(top.topic);
                  const isExpanded = expandedTopics.has(top.topic);
                  const activeSubtopicsInTopic = top.subtopics.filter((st) => selectedSubtopics.includes(st.subtopic));

                  return (
                    <div
                      key={`${top.subject}-${top.topic}`}
                      className={`rounded border transition-colors ${
                        isSelected || activeSubtopicsInTopic.length > 0
                          ? 'border-nexus-accent/60 bg-nexus-accent/5'
                          : 'border-nexus-border/60 bg-nexus-elevated/20'
                      }`}
                    >
                      <div
                        onClick={() => toggleTopic(top.topic)}
                        className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer rounded transition-colors ${
                          isSelected
                            ? 'bg-nexus-accent/15 text-nexus-text font-semibold'
                            : 'text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 truncate pr-2">
                          <div
                            className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 ${
                              isSelected
                                ? 'bg-nexus-accent border-nexus-accent text-white'
                                : 'border-nexus-border'
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </div>
                          <span className="truncate">{top.topic}</span>
                          {activeSubtopicsInTopic.length > 0 && !isSelected && (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-nexus-accent/20 text-nexus-accent">
                              {activeSubtopicsInTopic.length} subtopics
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-nexus-surface border border-nexus-border text-nexus-text-muted">
                            {top.count} Qs
                          </span>
                          {top.subtopics.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => toggleTopicExpand(top.topic, e)}
                              className="p-1 rounded hover:bg-nexus-surface text-nexus-text-muted hover:text-nexus-text transition-colors"
                              aria-label={isExpanded ? `Collapse ${top.topic} subtopics` : `Expand ${top.topic} subtopics`}
                            >
                              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && top.subtopics.length > 0 && (
                        <div className="pl-7 pr-3 pb-2 pt-1 space-y-1 border-t border-nexus-border/30 bg-nexus-surface/40">
                          {top.subtopics.map((st) => {
                            const isSubSelected = selectedSubtopics.includes(st.subtopic);
                            return (
                              <div
                                key={st.subtopic}
                                onClick={() => toggleSubtopic(st.subtopic)}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded text-[11px] cursor-pointer border transition-colors ${
                                  isSubSelected
                                    ? 'bg-nexus-cyan/15 border-nexus-cyan/50 text-nexus-text font-medium'
                                    : 'bg-nexus-elevated/40 border-nexus-border/40 text-nexus-text-muted hover:text-nexus-text hover:bg-nexus-elevated'
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate pr-2">
                                  <div
                                    className={`w-3 h-3 rounded border flex items-center justify-center flex-shrink-0 ${
                                      isSubSelected
                                        ? 'bg-nexus-cyan border-nexus-cyan text-black'
                                        : 'border-nexus-border'
                                    }`}
                                  >
                                    {isSubSelected && <Check className="w-2 h-2 stroke-[3]" />}
                                  </div>
                                  <span className="truncate">{st.subtopic}</span>
                                </div>
                                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-nexus-surface text-nexus-text-muted flex-shrink-0">
                                  {st.count} Qs
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          {/* Step 3: Difficulty & Question Pool Selection */}
          <Card padding="md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block mb-2">
                  3. Difficulty
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'mixed', label: 'Mixed Difficulty' },
                    { id: 'foundational', label: 'Foundational' },
                    { id: 'intermediate', label: 'Intermediate' },
                    { id: 'advanced', label: 'Advanced' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id as Difficulty | 'mixed')}
                      className={`px-3 py-2 rounded border text-xs text-center transition-all ${
                        difficulty === d.id
                          ? 'bg-nexus-accent/15 border-nexus-accent text-nexus-text font-semibold'
                          : 'bg-nexus-elevated/40 border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block mb-2">
                  4. Question Filter Pool
                </label>
                <div className="space-y-1.5">
                  {[
                    { id: 'all', label: 'All Eligible Questions' },
                    { id: 'unseen', label: 'Never Attempted (Unseen)' },
                    { id: 'incorrect', label: 'Previously Incorrect (Revision)' },
                    { id: 'bookmarked', label: 'Bookmarked Only' },
                    { id: 'previously_correct', label: 'Previously Correct' },
                    { id: 'previously_attempted', label: 'Previously Attempted' },
                  ].map((sel) => (
                    <label
                      key={sel.id}
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                        selection === sel.id
                          ? 'bg-nexus-accent/10 border-nexus-accent/50 text-nexus-text'
                          : 'bg-nexus-elevated/30 border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
                      }`}
                    >
                      <input
                        type="radio"
                        name="question_pool_selection"
                        checked={selection === sel.id}
                        onChange={() => setSelection(sel.id as PracticeConfig['selection'])}
                        className="text-nexus-accent focus:ring-nexus-accent"
                      />
                      <span>{sel.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Step 4: Mode & Behavior */}
          <Card padding="md">
            <label className="text-xs font-semibold text-nexus-text uppercase tracking-wider block mb-3">
              5. Examination Behavior
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                onClick={() => setMode('practice')}
                className={`p-4 rounded border cursor-pointer transition-all ${
                  mode === 'practice'
                    ? 'bg-nexus-accent/10 border-nexus-accent'
                    : 'bg-nexus-elevated/30 border-nexus-border hover:bg-nexus-elevated/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-nexus-cyan" />
                    <span className="text-xs font-semibold text-nexus-text">Practice Mode</span>
                  </div>
                  {mode === 'practice' && <Check className="w-4 h-4 text-nexus-accent" />}
                </div>
                <p className="text-[11px] text-nexus-text-secondary mt-1.5 leading-relaxed">
                  Instant feedback and detailed option-by-option explanations after every answer choice.
                </p>
              </div>

              <div
                onClick={() => setMode('exam')}
                className={`p-4 rounded border cursor-pointer transition-all ${
                  mode === 'exam'
                    ? 'bg-nexus-accent/10 border-nexus-accent'
                    : 'bg-nexus-elevated/30 border-nexus-border hover:bg-nexus-elevated/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileQuestion className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-semibold text-nexus-text">Exam Mode</span>
                  </div>
                  {mode === 'exam' && <Check className="w-4 h-4 text-nexus-accent" />}
                </div>
                <p className="text-[11px] text-nexus-text-secondary mt-1.5 leading-relaxed">
                  Answers remain sealed until submission. Full scorecard and explanations appear afterwards.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-nexus-border">
              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={randomizeQuestions}
                  onChange={(e) => setRandomizeQuestions(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span>Shuffle Questions</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={randomizeOptions}
                  onChange={(e) => setRandomizeOptions(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span>Shuffle Options (preserves IDs & keys)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={prioritizeRevision}
                  onChange={(e) => setPrioritizeRevision(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span>Prioritize incorrect & unseen first</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-nexus-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTimer}
                  onChange={(e) => setEnableTimer(e.target.checked)}
                  className="rounded text-nexus-accent focus:ring-nexus-accent"
                />
                <span>Enable Timer</span>
                {enableTimer && (
                  <input
                    type="number"
                    min={5}
                    max={180}
                    step={5}
                    value={timerMinutes}
                    onChange={(e) => setTimerMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 30)))}
                    className="w-16 ml-1 px-2 py-0.5 rounded bg-nexus-elevated border border-nexus-border text-xs font-mono text-nexus-text"
                  />
                )}
                {enableTimer && <span className="text-[11px] text-nexus-text-muted">min</span>}
              </label>
            </div>
          </Card>
        </div>

        {/* Right 1 Column: Session Summary & Launch Panel */}
        <div id="session-summary" className="space-y-5 scroll-mt-20">
          <Card variant="elevated" padding="lg" className="sticky top-20 border-t-2 border-t-nexus-accent">
            <h3 className="text-sm font-semibold text-nexus-text uppercase tracking-wider mb-4">
              Your session
            </h3>

            <div className="p-4 rounded bg-nexus-surface border border-nexus-border text-center mb-5">
              <div className="text-xs text-nexus-text-secondary">Available questions</div>
              <div className="text-3xl font-bold font-mono text-nexus-cyan mt-1">
                {eligibleCount.toLocaleString()}
              </div>
              <div className="text-[11px] text-nexus-text-muted mt-1">
                {stageFilter === 'all' ? 'All stages' : stageFilter.toUpperCase()} •{' '}
                {subject === 'all' ? 'All subjects' : getSubjectShortTitle(subject)} • {difficulty.toUpperCase()}
              </div>
              {stageFilter === 'ccee' && (
                <div className="mt-2">
                  <Badge variant="outline" size="sm">Syllabus-Based Practice</Badge>
                </div>
              )}
            </div>

            <div className="space-y-2 mb-5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-nexus-text-secondary">Session Question Count:</span>
                <span className="font-mono font-bold text-nexus-text">{effectiveCount}</span>
              </div>
              <input
                type="range"
                min={Math.min(1, eligibleCount || 1)}
                max={Math.max(eligibleCount, 5)}
                step="1"
                value={Math.min(customQuestionCount, Math.max(eligibleCount, 1))}
                onChange={(e) => setCustomQuestionCount(Number(e.target.value))}
                disabled={eligibleCount === 0}
                aria-label="Session question count"
                className="w-full accent-nexus-accent"
              />
              <div className="flex justify-between text-[10px] font-mono text-nexus-text-muted">
                <span>1</span>
                <span>Max: {eligibleCount}</span>
              </div>
            </div>

            <div className="space-y-2 text-xs text-nexus-text-secondary border-t border-nexus-border pt-4 mb-6">
              <div className="flex justify-between">
                <span>Target Subject:</span>
                <span className="text-nexus-text font-medium">
                  {subject === 'all' ? 'All' : getSubjectShortTitle(subject)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Selected Topics:</span>
                <span className="text-nexus-text font-medium">
                  {selectedTopics.length === 0 ? 'All' : `${selectedTopics.length}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Mode:</span>
                <span className="text-nexus-text font-medium capitalize">{mode}</span>
              </div>
              <div className="flex justify-between">
                <span>Filter Pool:</span>
                <span className="text-nexus-text font-medium capitalize">{selection.replace('_', ' ')}</span>
              </div>
              {prioritizeRevision && (
                <div className="flex justify-between">
                  <span>Revision Order:</span>
                  <span className="text-nexus-accent font-medium">Incorrect → Unseen</span>
                </div>
              )}
              {enableTimer && (
                <div className="flex justify-between">
                  <span>Time Limit:</span>
                  <span className="text-nexus-text font-medium">{timerMinutes} Minutes</span>
                </div>
              )}
            </div>

            {isLoading ? (
              <p role="status" className="text-xs text-nexus-text-muted text-center">Loading questions…</p>
            ) : eligibleCount > 0 ? (
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={isStarting}
                icon={<Play className="w-4 h-4 fill-current" />}
                onClick={handleStartPractice}
              >
                Launch Practice Session
              </Button>
            ) : (
              <div className="p-3 rounded bg-nexus-error/10 border border-nexus-error/30 text-center">
                <p className="text-xs font-medium text-nexus-error">No Questions Match Criteria</p>
                <p className="text-[11px] text-nexus-text-muted mt-1">
                  Adjust your subject, topics, difficulty, or filter pool above to find eligible questions.
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
