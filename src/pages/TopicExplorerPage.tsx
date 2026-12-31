import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  Server,
  Layers,
  Network,
  Code2,
  Monitor,
  Cloud,
  ShieldAlert,
  ShieldCheck,
  ClipboardCheck,
  Search,
  Key,
  Play,
  AlertTriangle,
} from 'lucide-react';
import { StudyLoading, StudyLoadError } from '@/components/common/StudyLoading';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  getQuestionStage,
  isReservedMockQuestion,
  getSubjectShortTitle,
  getSubjectStage,
  matchesSubjectFilter,
  resolveSubjectFromRoute,
} from '@/data/subject-registry';
import { TopicItem, Question, Subject, Difficulty, ExamStage } from '@/types';

interface SubtopicNodeData {
  subtopic_id: string;
  subtopic: string;
  description?: string;
  sections: string[];
  difficultyCounts: Record<Difficulty, number>;
  questions: Question[];
  uniqueAttempted: number;
  accuracyPct: number;
}

interface TopicNodeData {
  topic_id: string;
  topic: string;
  subject: Subject;
  stage: ExamStage | null;
  sections: string[];
  tags: string[];
  questions: Question[];
  subtopics: SubtopicNodeData[];
  difficultyCounts: Record<Difficulty, number>;
  uniqueAttempted: number;
  attemptedCount: number;
  correctCount: number;
  completionPct: number;
  accuracyPct: number;
  isWeakTopic: boolean;
}

const renderSubjectIcon = (subject: Subject) => {
  switch (subject) {
    case 'fundamental-computer-networks':
    case 'fcn':
      return <Network className="w-4 h-4 text-blue-500" />;
    case 'programming-concepts':
    case 'pc':
      return <Code2 className="w-4 h-4 text-violet-500" />;
    case 'cosa':
    case 'linux':
      return <Monitor className="w-4 h-4 text-indigo-500" />;
    case 'windows':
      return <Server className="w-4 h-4 text-cyan-500" />;
    case 'cross_platform':
      return <Layers className="w-4 h-4 text-emerald-500" />;
    case 'it-infrastructure-devops':
    case 'itid':
    case 'iimd':
      return <Cloud className="w-4 h-4 text-sky-500" />;
    case 'ndc':
      return <ShieldAlert className="w-4 h-4 text-emerald-500" />;
    case 'compliance-audit':
      return <ClipboardCheck className="w-4 h-4 text-amber-500" />;
    case 'security-concepts':
      return <ShieldCheck className="w-4 h-4 text-teal-500" />;
    case 'cyber-forensics':
      return <Search className="w-4 h-4 text-rose-500" />;
    case 'pki':
      return <Key className="w-4 h-4 text-cyan-500" />;
    default:
      return <Layers className="w-4 h-4 text-nexus-accent" />;
  }
};

export const TopicExplorerPage: React.FC = () => {
  const navigate = useNavigate();
  const { stage: routeStage, moduleSlug } = useParams<{ stage?: string; moduleSlug?: string }>();
  const { profileId, isCmceLoaded, isLoadingCmce, loadCmceBanks } = useApp();

  const initialStage: ExamStage | 'all' =
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all';
  const initialSubject: Subject | 'all' = moduleSlug
    ? resolveSubjectFromRoute(moduleSlug) || 'all'
    : 'all';

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attemptsStats, setAttemptsStats] = useState<Map<string, { attempted: number; correct: number }>>(new Map());
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [stageFilter, setStageFilter] = useState<ExamStage | 'all'>(initialStage);
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>(initialSubject);
  const [searchQuery, setSearchQuery] = useState('');
  const [progressFilter, setProgressFilter] = useState<"all" | "untouched" | "weak" | "covered">("all");
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setStageFilter(initialStage);
    setSubjectFilter(initialSubject);
  }, [initialStage, initialSubject]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true); setLoadError(false);
    (async () => {
      try {
        const currentProfileId = profileId;
        const [allTopics, allQuestions, allAttempts] = await Promise.all([
          questionRepository.getAllTopics(),
          questionRepository.getAllQuestions(),
          questionRepository.getAllAttempts(currentProfileId),
        ]);

        const qStats = new Map<string, { attempted: number; correct: number }>();
        for (const att of allAttempts) {
          if (att.mode === "exam" && !att.isCompleted) continue;
          for (const item of att.items) {
            if (!item.selectedOptionId) continue;
            const prev = qStats.get(item.questionId) || { attempted: 0, correct: 0 };
            prev.attempted++;
            if (item.selectedOptionId === item.originalQuestion.correct_option_id) {
              prev.correct++;
            }
            qStats.set(item.questionId, prev);
          }
        }

        if (isMounted) {
          setTopics(allTopics);
          setQuestions(allQuestions.filter(q => !isReservedMockQuestion(q)));
          setAttemptsStats(qStats);
          if (allTopics.length > 0) {
            const scoped = initialStage === 'all'
              ? allTopics
              : allTopics.filter((t) => (t.stage || getSubjectStage(t.subject)) === initialStage);
            setExpandedTopics(new Set((scoped.length > 0 ? scoped : allTopics).slice(0, 2).map((t) => t.topic_id)));
          }
        }
      } catch (err) {
        console.error('Failed to load topic hierarchy', err);
        if (isMounted) setLoadError(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [initialStage, profileId, reloadKey, isCmceLoaded]);

  // Organize questions into full Stage -> Subject -> Topic -> Subtopic -> Questions hierarchy
  const hierarchyNodes = useMemo(() => {
    const questionByTopicId = new Map<string, Question[]>();
    const questionByTopicName = new Map<string, Question[]>();

    for (const q of questions) {
      if (!questionByTopicId.has(q.topic_id)) questionByTopicId.set(q.topic_id, []);
      questionByTopicId.get(q.topic_id)!.push(q);

      if (!questionByTopicName.has(q.subject + ":" + q.topic)) questionByTopicName.set(q.subject + ":" + q.topic, []);
      questionByTopicName.get(q.subject + ":" + q.topic)!.push(q);
    }

    const nodes: TopicNodeData[] = topics.map((t) => {
      const topicQuestions =
        questionByTopicId.get(t.topic_id) ||
        questionByTopicName.get(t.subject + ":" + t.topic) ||
        [];
      const topicSections = new Set<string>(t.sections || []);
      const topicTags = new Set<string>(t.tags || []);

      const subtopics: SubtopicNodeData[] = t.subtopics.map((st) => {
        const subQuestions = topicQuestions.filter(
          (q) => q.subtopic_id === st.subtopic_id || q.subtopic === st.subtopic
        );
        const subDiff: Record<Difficulty, number> = { foundational: 0, intermediate: 0, advanced: 0 };
        const subSections = new Set<string>(st.sections || []);
        let subUnique = 0;
        let subAtt = 0;
        let subCorrect = 0;

        for (const sq of subQuestions) {
          if (subDiff[sq.difficulty] !== undefined) subDiff[sq.difficulty]++;
          if (sq.source?.section) {
            subSections.add(String(sq.source.section));
            topicSections.add(String(sq.source.section));
          }
          if (Array.isArray(sq.tags)) sq.tags.forEach((tg) => topicTags.add(tg));
          const stats = attemptsStats.get(sq.question_id);
          if (stats && stats.attempted > 0) {
            subUnique++;
            subAtt += stats.attempted;
            subCorrect += stats.correct;
          }
        }

        return {
          subtopic_id: st.subtopic_id,
          subtopic: st.subtopic,
          description: st.description,
          sections: Array.from(subSections),
          difficultyCounts: subDiff,
          questions: subQuestions,
          uniqueAttempted: subUnique,
          accuracyPct: subAtt > 0 ? Math.round((subCorrect / subAtt) * 100) : 0,
        };
      });

      const difficultyCounts: Record<Difficulty, number> = {
        foundational: 0,
        intermediate: 0,
        advanced: 0,
      };
      let uniqueAttempted = 0;
      let attemptedCount = 0;
      let correctCount = 0;

      for (const q of topicQuestions) {
        if (difficultyCounts[q.difficulty] !== undefined) difficultyCounts[q.difficulty]++;
        if (q.source?.section) topicSections.add(String(q.source.section));
        if (Array.isArray(q.tags)) q.tags.forEach((tg) => topicTags.add(tg));
        const stats = attemptsStats.get(q.question_id);
        if (stats && stats.attempted > 0) {
          uniqueAttempted++;
          attemptedCount += stats.attempted;
          correctCount += stats.correct;
        }
      }

      const completionPct =
        topicQuestions.length > 0 ? Math.round((uniqueAttempted / topicQuestions.length) * 100) : 0;
      const accuracyPct = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
      const isWeakTopic = attemptedCount >= 3 && accuracyPct < 60;

      return {
        topic_id: t.topic_id,
        topic: t.topic,
        subject: t.subject,
        stage: t.stage || getSubjectStage(t.subject),
        sections: Array.from(topicSections),
        tags: Array.from(topicTags),
        questions: topicQuestions,
        subtopics,
        difficultyCounts,
        uniqueAttempted,
        attemptedCount,
        correctCount,
        completionPct,
        accuracyPct,
        isWeakTopic,
      };
    });

    return nodes;
  }, [topics, questions, attemptsStats]);

  // Subject filter pills dynamically calculated from hierarchyNodes
  const subjectPills = useMemo(() => {
    const stageNodes =
      stageFilter === 'all' ? hierarchyNodes : hierarchyNodes.filter((n) => n.stage === stageFilter);

    const ids: string[] = [];
    if (stageFilter === 'all' || stageFilter === 'ccee') ids.push(...CCEE_SUBJECT_IDS);
    if (stageFilter === 'all' || stageFilter === 'cmce') ids.push(...CMCE_PRIMARY_SUBJECT_IDS);

    return [
      {
        id: 'all',
        label:
          stageFilter === 'all'
            ? `All (${stageNodes.length} Topics)`
            : `${stageFilter.toUpperCase()} (${stageNodes.length})`,
      },
      ...ids.map((id) => {
        const cnt = stageNodes.filter((n) => matchesSubjectFilter(n.subject, id)).length;
        return {
          id,
          label: `${getSubjectShortTitle(id)} (${cnt})`,
        };
      }),
    ];
  }, [hierarchyNodes, stageFilter]);

  // Filter hierarchy nodes by stage, subject, difficulty, and search (including syllabus session & tags!)
  const filteredNodes = useMemo(() => {
    return hierarchyNodes.filter((node) => {
      if (stageFilter !== 'all' && node.stage !== stageFilter) return false;
      if (subjectFilter !== 'all' && !matchesSubjectFilter(node.subject, subjectFilter)) return false;
      if (difficultyFilter !== 'all' && node.difficultyCounts[difficultyFilter] === 0) return false;
      if (progressFilter === 'untouched' && node.uniqueAttempted !== 0) return false;
      if (progressFilter === 'weak' && !node.isWeakTopic) return false;
      if (progressFilter === 'covered' && (node.completionPct !== 100 || !node.questions.length)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTopic =
          node.topic.toLowerCase().includes(q) ||
          node.topic_id.toLowerCase().includes(q) ||
          node.sections.some((sec) => sec.toLowerCase().includes(q)) ||
          node.tags.some((tg) => tg.toLowerCase().includes(q));
        const matchesSubtopic = node.subtopics.some(
          (st) =>
            st.subtopic.toLowerCase().includes(q) ||
            st.subtopic_id.toLowerCase().includes(q) ||
            st.sections.some((sec) => sec.toLowerCase().includes(q)) ||
            (st.description && st.description.toLowerCase().includes(q))
        );
        const matchesQuestions = node.questions.some((item) =>
          (item.question_text || item.question || '').toLowerCase().includes(q)
        );
        if (!matchesTopic && !matchesSubtopic && !matchesQuestions) return false;
      }

      return true;
    });
  }, [hierarchyNodes, stageFilter, subjectFilter, difficultyFilter, searchQuery, progressFilter]);

  const toggleExpand = (topicId: string) => {
    setExpandedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  };

  const expandAll = () => setExpandedTopics(new Set(filteredNodes.map((n) => n.topic_id)));
  const collapseAll = () => setExpandedTopics(new Set());

  const startTopicPractice = (topicName: string, subject: Subject, stage: ExamStage | null) => {
    const target = stage ? `/${stage}/practice` : '/practice';
    navigate(target, { state: { stage: stage || undefined, subject, topics: [topicName], difficulty: difficultyFilter === "all" ? "mixed" : difficultyFilter } });
  };

  const cmceTopicCount = hierarchyNodes.filter((n) => n.stage === 'cmce').length;
  const cceeTopicCount = hierarchyNodes.filter((n) => n.stage === 'ccee').length;

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Explore topics</h1>
          <p className="workspace-description">
            Browse CMCE and CCEE hierarchies (Stage → Subject → Topic → Subtopic → Questions) with live progress and syllabus session search.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-full bg-nexus-surface border border-nexus-border self-start sm:self-auto">
          {([
            { id: 'all', label: `All (${hierarchyNodes.length})` },
            { id: 'ccee', label: `CCEE (${cceeTopicCount})` },
            { id: 'cmce', label: `CMCE (${cmceTopicCount})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStageFilter(tab.id);
                setSubjectFilter('all');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                stageFilter === tab.id
                  ? 'bg-nexus-accent text-white dark:text-[#101316]'
                  : 'text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {stageFilter === 'cmce' && !isCmceLoaded && <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-nexus-text-secondary">Load CMCE questions to see complete topic coverage.</p><Button isLoading={isLoadingCmce} onClick={() => void loadCmceBanks()}>Load CMCE bank</Button></Card>}
      {/* Filter Toolbar */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1">
            {subjectPills.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubjectFilter(sub.id as Subject | 'all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all active:scale-[0.98] whitespace-nowrap ${
                  subjectFilter === sub.id
                    ? 'bg-nexus-accent text-white dark:text-[#101316] font-semibold shadow-xs'
                    : 'bg-nexus-elevated text-nexus-text-secondary hover:text-nexus-text border border-nexus-border'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto text-xs">
            <Button variant="ghost" size="sm" onClick={expandAll}>Expand All</Button>
            <Button variant="ghost" size="sm" onClick={collapseAll}>Collapse All</Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-nexus-border">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-nexus-text-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics, subtopics, tags, or session (e.g. Session 13, PKI, Wazuh, DNS)..."
              className="w-full bg-nexus-elevated border border-nexus-border rounded pl-9 pr-3 py-1.5 text-xs text-nexus-text placeholder:text-nexus-text-muted focus:outline-none focus:border-nexus-accent"
            />
          </div>

          <div>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as Difficulty | 'all')}
              className="w-full bg-nexus-elevated border border-nexus-border rounded px-3 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
            >
              <option value="all">Any Difficulty</option>
              <option value="foundational">Foundational</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-nexus-text-secondary">{filteredNodes.length} topics</span>
        <label className="flex items-center gap-2 text-sm">Progress <select className="rounded-lg border border-nexus-border bg-nexus-surface px-3 text-sm" value={progressFilter} onChange={e => setProgressFilter(e.target.value as typeof progressFilter)}>
          <option value="all">All topics</option><option value="untouched">Not started</option><option value="weak">Needs review</option><option value="covered">Fully covered</option>
        </select></label>
      </div>
      {/* Hierarchical Topic Tree */}
      <div className="space-y-4">
        {isLoading ? (
          <StudyLoading label="Loading topics…" />
        ) : loadError ? (
          <StudyLoadError retry={() => setReloadKey(k => k + 1)} />
        ) : filteredNodes.length === 0 ? (
          <div className="py-16 text-center text-xs text-nexus-text-muted bg-nexus-elevated/20 rounded border border-dashed border-nexus-border">
            No topics match the selected search criteria. <Button variant="outline" size="sm" onClick={() => { setSearchQuery(''); setDifficultyFilter('all'); setProgressFilter('all'); setSubjectFilter('all'); }}>Clear filters</Button>
          </div>
        ) : (
          filteredNodes.map((node) => {
            const isExpanded = searchQuery.trim().length > 0 || expandedTopics.has(node.topic_id);
            const questionCount = node.questions.length;
            const hasQuestions = questionCount > 0;

            return (
              <Card
                key={node.topic_id}
                padding="none"
                className={`overflow-hidden border transition-all ${
                  isExpanded ? 'border-nexus-accent/40 shadow-card' : 'border-nexus-border'
                }`}
              >
                <div
                  className="p-4 bg-nexus-surface hover:bg-nexus-elevated/40 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <button type="button" aria-expanded={isExpanded} onClick={() => toggleExpand(node.topic_id)} className="flex items-start sm:items-center gap-3 min-w-0 flex-1 text-left">
                    <span className="p-1 rounded text-nexus-text-muted shrink-0">
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      {renderSubjectIcon(node.subject)}
                      <span className="font-mono text-xs text-nexus-text-muted">{node.topic_id}</span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-nexus-text">{node.topic}</h3>
                        {node.stage && (
                          <Badge variant="outline" size="sm" className="text-[10px] py-0.5 px-1.5">
                            {node.stage.toUpperCase()}
                          </Badge>
                        )}
                        {node.isWeakTopic && (
                          <Badge variant="warning" size="sm" className="text-[10px] py-0.5 px-1.5">
                            <AlertTriangle className="w-3 h-3" /> Weak ({node.accuracyPct}%)
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-nexus-text-muted block mt-0.5">
                        {getSubjectShortTitle(node.subject)} • {node.subtopics.length} Subtopics
                        {node.attemptedCount > 0 ? ` • ${node.completionPct}% explored (${node.accuracyPct}% acc)` : ''}
                      </span>
                      {hasQuestions && <div className="mt-2 flex items-center gap-2">
                        <div role="progressbar" aria-label={node.topic + " question coverage"} aria-valuenow={node.completionPct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-28 bg-nexus-elevated rounded-full overflow-hidden"><div className="h-full bg-nexus-accent" style={{width: node.completionPct + "%"}} /></div>
                        <span className="text-xs text-nexus-text-secondary">{node.uniqueAttempted === 0 ? "Not started" : node.completionPct === 100 ? "Covered" : node.completionPct + "% covered"}</span>
                      </div>}
                    </div>
                  </button>

                  <div className="flex items-center gap-3 flex-shrink-0 pl-8 sm:pl-0" onClick={(e) => e.stopPropagation()}>
                    <div className="hidden md:flex items-center gap-1.5 text-[10px] font-mono text-nexus-text-muted">
                      <span title="Foundational">F:{node.difficultyCounts.foundational}</span>
                      <span>•</span>
                      <span title="Intermediate">I:{node.difficultyCounts.intermediate}</span>
                      <span>•</span>
                      <span title="Advanced">A:{node.difficultyCounts.advanced}</span>
                    </div>

                    <Badge variant={hasQuestions ? 'primary' : 'outline'}>
                      {hasQuestions ? `${questionCount} Qs` : 'No Qs'}
                    </Badge>

                    {hasQuestions && (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Play className="w-3 h-3 fill-current" />}
                        onClick={() => startTopicPractice(node.topic, node.subject, node.stage)}
                      >
                        Practice
                      </Button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 py-4 bg-nexus-elevated/30 border-t border-nexus-border space-y-3">
                    {node.subtopics.map((st) => (
                      <div
                        key={st.subtopic_id}
                        className="p-3 rounded bg-nexus-surface border border-nexus-border/60 hover:border-nexus-border transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-nexus-cyan shrink-0" />
                            <span className="text-xs font-semibold text-nexus-text">{st.subtopic}</span>
                            <span className="font-mono text-[10px] text-nexus-text-muted">[{st.subtopic_id}]</span>
                            {st.sections.map((sec) => (
                              <span
                                key={sec}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-nexus-elevated border border-nexus-border text-nexus-text-muted"
                              >
                                {sec}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-[10px] font-mono text-nexus-text-muted hidden sm:inline">
                              F:{st.difficultyCounts.foundational} I:{st.difficultyCounts.intermediate} A:{st.difficultyCounts.advanced}
                            </span>
                            <span className="text-[11px] font-mono text-nexus-cyan">
                              {st.uniqueAttempted > 0 ? `${st.uniqueAttempted}/` : ''}
                              {st.questions.length} Qs
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                navigate(node.stage ? `/${node.stage}/practice` : '/practice', {
                                  state: {
                                    stage: node.stage || undefined,
                                    subject: node.subject,
                                    topics: [node.topic],
                                    subtopics: [st.subtopic],
                                  },
                                })
                              }
                            >
                              Practice →
                            </Button>
                          </div>
                        </div>

                        {st.description && st.sections.length === 0 && (
                          <p className="text-[11px] text-nexus-text-secondary mt-1 leading-normal pl-3.5">
                            {st.description}
                          </p>
                        )}

                        {st.questions.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-nexus-border/40 pl-3.5 space-y-1">
                            {st.questions.slice(0, 2).map((sq) => (
                              <div
                                key={sq.question_id}
                                onClick={() => navigate(`/question-bank?id=${sq.question_id}`)}
                                className="text-[11px] text-nexus-text-muted hover:text-nexus-accent cursor-pointer truncate flex items-center gap-1.5"
                              >
                                <span className="font-mono text-nexus-accent shrink-0">{sq.question_id}:</span>
                                <span className="truncate">{sq.question_text}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
