import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useParams } from 'react-router-dom';
import {
  Upload,
  Download,
  Search,
  Trash2,
  AlertTriangle,
  Eye,
  RefreshCw,
  Bookmark,
  ShieldCheck,
  Flag,
  Lock,
  Database,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Modal } from '@/components/common/Modal';
import { FormattedQuestionText } from '@/components/common/FormattedQuestionText';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QuizService } from '@/services/quiz/quiz.service';
import { QuestionBankValidator, ValidationReport } from '@/services/validation/bank-validator';
import {
  CCEE_SUBJECT_IDS,
  CMCE_PRIMARY_SUBJECT_IDS,
  EXPECTED_CCEE_TOTAL,
  EXPECTED_CMCE_TOTAL,
  getOriginLabel,
  getQuestionOrigin,
  getQuestionStage,
  getSubjectShortTitle,
  isReservedMockQuestion,
  matchesSubjectFilter,
} from '@/data/subject-registry';
import {
  Question,
  Subject,
  Difficulty,
  ExamStage,
  QuestionOrigin,
  QuestionType,
  QuestionIssueReport,
} from '@/types';
import { formatShortDate } from '@/utils/dates';

const PAGE_SIZE = 50;

type ActiveTab = 'browse' | 'diagnostics' | 'issues';

interface QualityDiagnostics {
  total: number;
  emptyQuestionText: string[];
  emptyExplanations: string[];
  missingOptionExplanations: number;
  emptyOptions: string[];
  duplicateOptions: string[];
  invalidKeys: string[];
  missingSectionMeta: number;
  exactDuplicateGroups: { text: string; ids: string[] }[];
  nearDuplicatePairs: { idA: string; idB: string; preview: string }[];
  answerDistribution: Record<'ccee' | 'cmce', Record<string, number>>;
}

function computeQualityDiagnostics(questions: Question[]): QualityDiagnostics {
  const emptyQuestionText: string[] = [];
  const emptyExplanations: string[] = [];
  const emptyOptions: string[] = [];
  const duplicateOptions: string[] = [];
  const invalidKeys: string[] = [];
  let missingOptionExplanations = 0;
  let missingSectionMeta = 0;

  const exactMap = new Map<string, string[]>();
  const stemMap = new Map<string, string>();
  const nearDuplicatePairs: { idA: string; idB: string; preview: string }[] = [];

  const answerDistribution: Record<'ccee' | 'cmce', Record<string, number>> = {
    ccee: { A: 0, B: 0, C: 0, D: 0, other: 0 },
    cmce: { A: 0, B: 0, C: 0, D: 0, other: 0 },
  };

  for (const q of questions) {
    const qText = (q.question_text || q.question || '').trim();
    if (!qText) emptyQuestionText.push(q.question_id);
    if (!q.explanation || !q.explanation.trim()) emptyExplanations.push(q.question_id);

    const optIds = new Set(q.options.map((o) => o.id));
    if (!optIds.has(q.correct_option_id)) invalidKeys.push(q.question_id);

    const seenOptTexts = new Set<string>();
    let hasEmptyOpt = false;
    let hasDupOpt = false;
    let hasMissingOptExp = false;

    for (const o of q.options) {
      const normalizedOpt = (o.text || '').trim().toLowerCase();
      if (!normalizedOpt) hasEmptyOpt = true;
      else if (seenOptTexts.has(normalizedOpt)) hasDupOpt = true;
      else seenOptTexts.add(normalizedOpt);

      if (!q.option_explanations || !q.option_explanations[o.id]?.trim()) {
        hasMissingOptExp = true;
      }
    }
    if (hasEmptyOpt) emptyOptions.push(q.question_id);
    if (hasDupOpt) duplicateOptions.push(q.question_id);
    if (hasMissingOptExp) missingOptionExplanations++;
    if (!q.source?.section) missingSectionMeta++;

    // Answer key distribution
    const stage = getQuestionStage(q) === 'ccee' ? 'ccee' : 'cmce';
    const sorted = QuizService.sortOptionsCanonically(q.options);
    const keyIdx = sorted.findIndex((o) => o.id === q.correct_option_id);
    const letter = keyIdx >= 0 && keyIdx < 4 ? String.fromCharCode(65 + keyIdx) : 'other';
    answerDistribution[stage][letter] = (answerDistribution[stage][letter] || 0) + 1;

    // Exact duplicate check (normalized text)
    if (qText) {
      const norm = qText.toLowerCase().replace(/\s+/g, ' ');
      const list = exactMap.get(norm) || [];
      list.push(q.question_id);
      exactMap.set(norm, list);

      // Near-duplicate candidate check via 12-word normalized prefix fingerprint
      const tokens = norm.replace(/[^a-z0-9\s]/g, '').split(' ').filter((w) => w.length > 2);
      if (tokens.length >= 10) {
        const stem = tokens.slice(0, 12).join(' ');
        const prevId = stemMap.get(stem);
        if (prevId && prevId !== q.question_id && nearDuplicatePairs.length < 40) {
          nearDuplicatePairs.push({
            idA: prevId,
            idB: q.question_id,
            preview: qText.slice(0, 110),
          });
        } else if (!prevId) {
          stemMap.set(stem, q.question_id);
        }
      }
    }
  }

  const exactDuplicateGroups: { text: string; ids: string[] }[] = [];
  for (const [text, ids] of exactMap.entries()) {
    if (ids.length > 1) {
      exactDuplicateGroups.push({ text: text.slice(0, 120), ids });
    }
  }

  return {
    total: questions.length,
    emptyQuestionText,
    emptyExplanations,
    missingOptionExplanations,
    emptyOptions,
    duplicateOptions,
    invalidKeys,
    missingSectionMeta,
    exactDuplicateGroups,
    nearDuplicatePairs,
    answerDistribution,
  };
}

export const QuestionBankPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { stage: routeStage } = useParams<{ stage?: string }>();
  const highlightedId = searchParams.get('id');

  const {
    profileId,
    profile,
    addNotification,
    toggleBookmark,
    isBookmarked,
    refreshAppData,
    isCmceLoaded,
    isLoadingCmce,
    loadCmceBanks,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ActiveTab>('browse');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reservedMockCount, setReservedMockCount] = useState<number>(0);
  const [issues, setIssues] = useState<QuestionIssueReport[]>([]);
  const [searchQuery, setSearchQuery] = useState(highlightedId || '');
  const [stageFilter, setStageFilter] = useState<ExamStage | 'all'>(
    routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : 'all'
  );
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [subtopicFilter, setSubtopicFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'all'>('all');
  const [originFilter, setOriginFilter] = useState<QuestionOrigin | 'all'>('all');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);

  const [inspectQuestion, setInspectQuestion] = useState<Question | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importReport, setImportReport] = useState<ValidationReport | null>(null);
  const [importFileName, setImportFileName] = useState<string>('');
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetPreserveImported, setResetPreserveImported] = useState(true);
  const [resetPreserveProgress, setResetPreserveProgress] = useState(true);
  const [resetConfirmAllProfiles, setResetConfirmAllProfiles] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadQuestions = async () => {
    try {
      const [allQ, reservedA, reservedB, issueList] = await Promise.all([
        questionRepository.getAllQuestions(),
        questionRepository.getReservedMockQuestions('set-a'),
        questionRepository.getReservedMockQuestions('set-b'),
        questionRepository.getQuestionIssues(profileId),
      ]);
      // Explicitly exclude reserved mock questions from normal Question Bank browse/exports
      const safePracticeQuestions = allQ.filter((q) => !isReservedMockQuestion(q));
      setQuestions(safePracticeQuestions);
      setReservedMockCount(reservedA.length + reservedB.length);
      setIssues(issueList);
      if (highlightedId) {
        setSearchQuery(highlightedId); setPage(1); setActiveTab("browse");
        const found = safePracticeQuestions.find((q) => q.question_id === highlightedId);
        if (found) setInspectQuestion(found);
      }
    } catch (e) {
      console.error('Failed to load questions', e);
      addNotification({
        type: 'error',
        title: 'Failed to load question bank',
        message: e instanceof Error ? e.message : 'Database read error.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadQuestions();
  }, [highlightedId, profileId]);

  useEffect(() => {
    setPage(1);
  }, [stageFilter, subjectFilter, topicFilter, subtopicFilter, difficultyFilter, typeFilter, originFilter, searchQuery]);

  // Live summary counts
  const counts = useMemo(() => {
    let cmce = 0;
    let ccee = 0;
    let imported = 0;
    const bySubject: Record<string, number> = {};
    for (const q of questions) {
      const st = getQuestionStage(q);
      if (st === 'cmce') cmce++;
      else if (st === 'ccee') ccee++;
      if (getQuestionOrigin(q) === 'user_imported') imported++;
      bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    }
    return { cmce, ccee, imported, bySubject };
  }, [questions]);

  const diagnostics = useMemo(() => {
    if (activeTab !== 'diagnostics') return null;
    return computeQualityDiagnostics(questions);
  }, [activeTab, questions]);

  const availableTopics = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of questions) {
      if (stageFilter !== 'all' && getQuestionStage(q) !== stageFilter) continue;
      if (subjectFilter !== 'all' && !matchesSubjectFilter(q.subject, subjectFilter)) continue;
      if (q.topic) map.set(q.topic, (map.get(q.topic) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count);
  }, [questions, stageFilter, subjectFilter]);

  const availableSubtopics = useMemo(() => {
    const subMap = new Map<string, number>();
    for (const q of questions) {
      if (stageFilter !== 'all' && getQuestionStage(q) !== stageFilter) continue;
      if (subjectFilter !== 'all' && !matchesSubjectFilter(q.subject, subjectFilter)) continue;
      if (topicFilter !== 'all' && q.topic !== topicFilter && q.topic_id !== topicFilter) continue;
      if (q.subtopic) subMap.set(q.subtopic, (subMap.get(q.subtopic) || 0) + 1);
    }
    return Array.from(subMap.entries())
      .map(([subtopic, count]) => ({ subtopic, count }))
      .sort((a, b) => b.count - a.count);
  }, [questions, stageFilter, subjectFilter, topicFilter]);

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (q.question_type) set.add(q.question_type);
    }
    return Array.from(set).sort();
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (stageFilter !== 'all' && getQuestionStage(q) !== stageFilter) return false;
      if (subjectFilter !== 'all' && !matchesSubjectFilter(q.subject, subjectFilter)) return false;
      if (topicFilter !== 'all' && q.topic !== topicFilter && q.topic_id !== topicFilter) return false;
      if (subtopicFilter !== 'all' && q.subtopic !== subtopicFilter && q.subtopic_id !== subtopicFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (typeFilter !== 'all' && q.question_type !== typeFilter) return false;
      if (originFilter !== 'all' && getQuestionOrigin(q) !== originFilter) return false;
      if (query) {
        const matchesId = q.question_id.toLowerCase().includes(query);
        const matchesText = (q.question_text || q.question || '').toLowerCase().includes(query);
        const matchesTopic = (q.topic || '').toLowerCase().includes(query);
        const matchesSubtopic = (q.subtopic || '').toLowerCase().includes(query);
        const matchesSection = q.source?.section ? String(q.source.section).toLowerCase().includes(query) : false;
        const matchesTags = q.tags?.some((t) => t.toLowerCase().includes(query));
        if (!matchesId && !matchesText && !matchesTopic && !matchesSubtopic && !matchesSection && !matchesTags) {
          return false;
        }
      }
      return true;
    });
  }, [questions, stageFilter, subjectFilter, topicFilter, subtopicFilter, difficultyFilter, typeFilter, originFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const pagedQuestions = useMemo(
    () => filteredQuestions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredQuestions, page]
  );

  const toggleSelectAllFiltered = () => {
    if (selectedQuestionIds.size === filteredQuestions.length && filteredQuestions.length > 0) {
      setSelectedQuestionIds(new Set());
    } else {
      setSelectedQuestionIds(new Set(filteredQuestions.map((q) => q.question_id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExport = (scope: 'all' | 'filtered' | 'selected') => {
    const baseList =
      scope === 'all'
        ? questions
        : scope === 'filtered'
        ? filteredQuestions
        : questions.filter((q) => selectedQuestionIds.has(q.question_id));

    const listToExport = baseList.filter((q) => !isReservedMockQuestion(q));

    if (listToExport.length === 0) {
      addNotification({
        type: 'warning',
        title: 'Nothing to Export',
        message: 'No practice questions available in the chosen export scope.',
      });
      return;
    }

    const exportData = {
      schema_version: '2.0.0',
      exported_at: new Date().toISOString(),
      scope,
      reserved_mocks_excluded: true,
      question_count: listToExport.length,
      questions: listToExport,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `itiss_question_bank_${scope}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addNotification({
      type: 'success',
      title: 'Export Complete',
      message: `Exported ${listToExport.length} ${scope} practice questions (reserved mocks excluded).`,
    });
  };

  const handleExportDiagnostics = () => {
    if (!diagnostics) return;
    const blob = new Blob(
      [JSON.stringify({ generatedAt: new Date().toISOString(), ...diagnostics }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `itiss_quality_diagnostics_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addNotification({
      type: 'success',
      title: 'Diagnostics Exported',
      message: 'Downloaded structural question-bank validation report.',
    });
  };

  const handleFileUpload = (file: File) => {
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const existingIds = new Set(questions.map((q) => q.question_id));
      const report = QuestionBankValidator.validateRawJson(content, existingIds);
      setImportReport(report);
      setIsImportModalOpen(true);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!importReport || importReport.validQuestions.length === 0) return;
    setIsProcessingImport(true);
    try {
      const tagged = importReport.validQuestions.map((q) => ({ ...q, origin: 'user_imported' as const }));
      const count = await questionRepository.saveQuestions(tagged);
      await loadQuestions();
      await refreshAppData();
      setIsImportModalOpen(false);
      setImportReport(null);
      addNotification({
        type: 'success',
        title: 'Import Successful',
        message: `Validated and merged ${count} user-imported questions alongside built-in banks.`,
      });
    } catch (err) {
      console.error(err);
      addNotification({
        type: 'error',
        title: 'Import Failed',
        message: err instanceof Error ? err.message : 'Failed to save imported questions.',
      });
    } finally {
      setIsProcessingImport(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await questionRepository.deleteQuestion(id);
      await loadQuestions();
      await refreshAppData();
      setDeleteTargetId(null);
      addNotification({
        type: 'info',
        title: 'Question Deleted',
        message: `Question ${id} removed from local database.`,
      });
    } catch (e) {
      console.error(e);
      addNotification({
        type: 'error',
        title: 'Delete Failed',
        message: e instanceof Error ? e.message : 'Failed to delete question.',
      });
    }
  };

  const handleRestoreBuiltInBanks = async () => {
    if (!resetPreserveProgress && !resetConfirmAllProfiles) {
      return;
    }
    setIsProcessingImport(true);
    try {
      const report = await questionRepository.resetBuiltInBanks({
        preserveUserImported: resetPreserveImported,
        preserveProgress: resetPreserveProgress,
        confirmAllProfiles: !resetPreserveProgress && resetConfirmAllProfiles,
      });
      await loadQuestions();
      await refreshAppData();
      setIsResetModalOpen(false);
      setResetConfirmAllProfiles(false);
      addNotification({
        type: report.status === 'complete' ? 'success' : 'warning',
        title: report.status === 'complete' ? 'Built-in Banks Restored' : 'Restore Incomplete',
        message:
          report.status === 'complete'
            ? `Loaded ${report.totalInserted.toLocaleString()} built-in questions.${resetPreserveImported ? ' User imports preserved.' : ''}${resetPreserveProgress ? ' Study progress preserved.' : ''}`
            : `Failed bank(s): ${report.failedBanks.join(', ')}. Existing questions kept safe.`,
      });
    } catch (e) {
      console.error(e);
      addNotification({
        type: 'error',
        title: 'Restore Failed',
        message: e instanceof Error ? e.message : 'Failed to restore built-in banks.',
      });
    } finally {
      setIsProcessingImport(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="workspace-title">Question bank</h1>
          <p className="workspace-description">
            Browse native CMCE and CCEE practice banks ({questions.length.toLocaleString()} total: {counts.cmce.toLocaleString()} CMCE · {counts.ccee.toLocaleString()} CCEE · {counts.imported} imported).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileUpload(e.target.files[0]);
                e.target.value = '';
              }
            }}
          />

          <Button variant="outline" size="sm" icon={<Upload className="w-3.5 h-3.5" />} onClick={() => fileInputRef.current?.click()}>
            Import JSON
          </Button>
          <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleExport('filtered')} disabled={filteredQuestions.length === 0}>
            Export Filtered ({filteredQuestions.length})
          </Button>
          <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleExport('selected')} disabled={selectedQuestionIds.size === 0}>
            Export Selected ({selectedQuestionIds.size})
          </Button>
          <Button variant="secondary" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleExport('all')}>
            Export All ({questions.length})
          </Button>
        </div>
      </div>

      {/* Holdout Isolation Banner & Summary Pills */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
        <Badge variant="primary" size="sm">CMCE: {counts.cmce.toLocaleString()}</Badge>
        <Badge variant="success" size="sm">CCEE: {counts.ccee.toLocaleString()}</Badge>
        {!isCmceLoaded && (
          <Button
            size="sm"
            variant="outline"
            isLoading={isLoadingCmce}
            onClick={async () => {
              await loadCmceBanks();
              await loadQuestions();
            }}
          >
            {isLoadingCmce ? 'Loading CMCE…' : 'Load CMCE Bank (7,782 Qs)'}
          </Button>
        )}
        {CCEE_SUBJECT_IDS.map((id) => (
          <span key={id} className="px-2 py-1 rounded-full bg-nexus-surface border border-nexus-border text-nexus-text-secondary">
            {getSubjectShortTitle(id)}: {counts.bySubject[id] || 0}
          </span>
        ))}
        {counts.imported > 0 && <Badge variant="cyan" size="sm">Imported: {counts.imported}</Badge>}
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-nexus-text-muted ml-auto">
          <Lock className="w-3 h-3 text-nexus-accent" />
          Reserved Mock Holdout Isolated ({reservedMockCount} loaded, excluded from browse/export)
        </span>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-nexus-border pb-3">
        {[
          { id: 'browse' as const, label: 'Browse Bank', icon: Database },
          { id: 'diagnostics' as const, label: 'Quality Diagnostics', icon: ShieldCheck },
          { id: 'issues' as const, label: `Reported Issues (${issues.length})`, icon: Flag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-nexus-accent text-white dark:text-[#101316]'
                  : 'bg-nexus-surface border border-nexus-border text-nexus-text-secondary hover:text-nexus-text'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}

        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-nexus-warning"
          icon={<RefreshCw className="w-3.5 h-3.5" />}
          onClick={() => setIsResetModalOpen(true)}
        >
          Maintenance: Restore Banks
        </Button>
      </div>

      {activeTab === 'browse' && (
        <>
          {/* Filter Toolbar */}
          <Card padding="md" className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4 relative">
                <Search className="w-4 h-4 text-nexus-text-muted absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, text, topic, session, or tag..."
                  className="w-full bg-nexus-elevated border border-nexus-border rounded pl-9 pr-3 py-1.5 text-xs text-nexus-text placeholder:text-nexus-text-muted focus:outline-none focus:border-nexus-accent"
                />
              </div>

              <div className="sm:col-span-2">
                <select
                  aria-label="Filter by exam stage"
                  value={stageFilter}
                  onChange={(e) => {
                    setStageFilter(e.target.value as ExamStage | 'all');
                    setSubjectFilter('all');
                    setTopicFilter('all');
                    setSubtopicFilter('all');
                  }}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Stages ({questions.length})</option>
                  <option value="ccee">CCEE ({counts.ccee})</option>
                  <option value="cmce">CMCE ({counts.cmce})</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => {
                    setSubjectFilter(e.target.value as Subject | 'all');
                    setTopicFilter('all');
                    setSubtopicFilter('all');
                  }}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Subjects</option>
                  <optgroup label="CCEE Technical Subjects">
                    {CCEE_SUBJECT_IDS.map((id) => (
                      <option key={id} value={id}>
                        {getSubjectShortTitle(id)} ({counts.bySubject[id] || 0})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="CMCE Subjects">
                    {CMCE_PRIMARY_SUBJECT_IDS.map((id) => (
                      <option key={id} value={id}>
                        {getSubjectShortTitle(id)}
                      </option>
                    ))}
                    <option value="linux">Linux & OS (legacy)</option>
                    <option value="windows">Windows Server (legacy)</option>
                    <option value="cross_platform">Cross-platform (legacy)</option>
                  </optgroup>
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by topic"
                  value={topicFilter}
                  onChange={(e) => {
                    setTopicFilter(e.target.value);
                    setSubtopicFilter('all');
                  }}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Topics ({availableTopics.length})</option>
                  {availableTopics.map((t) => (
                    <option key={t.topic} value={t.topic}>
                      {t.topic} ({t.count})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4">
                <select
                  aria-label="Filter by subtopic"
                  value={subtopicFilter}
                  onChange={(e) => setSubtopicFilter(e.target.value)}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Subtopics ({availableSubtopics.length})</option>
                  {availableSubtopics.map((st) => (
                    <option key={st.subtopic} value={st.subtopic}>
                      {st.subtopic} ({st.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by difficulty"
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value as Difficulty | 'all')}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Difficulties</option>
                  <option value="foundational">Foundational</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by question type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as QuestionType | 'all')}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Question Types</option>
                  {availableTypes.map((qt) => (
                    <option key={qt} value={qt}>{qt}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <select
                  aria-label="Filter by origin"
                  value={originFilter}
                  onChange={(e) => setOriginFilter(e.target.value as QuestionOrigin | 'all')}
                  className="w-full bg-nexus-elevated border border-nexus-border rounded px-2.5 py-1.5 text-xs text-nexus-text focus:outline-none focus:border-nexus-accent"
                >
                  <option value="all">All Origins</option>
                  <option value="verified_cmce">CMCE Bank</option>
                  <option value="syllabus_practice">CCEE Practice</option>
                  <option value="user_imported">User Imported</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-nexus-text-muted pt-2 border-t border-nexus-border">
              <div className="flex items-center gap-2 flex-wrap">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filteredQuestions.length > 0 && selectedQuestionIds.size === filteredQuestions.length}
                    onChange={toggleSelectAllFiltered}
                    className="rounded text-nexus-accent focus:ring-nexus-accent"
                  />
                  <span>Select All Filtered</span>
                </label>
                <span>•</span>
                <span>
                  Showing {pagedQuestions.length} of {filteredQuestions.length.toLocaleString()} matching ({questions.length.toLocaleString()} total)
                </span>
              </div>
              {selectedQuestionIds.size > 0 && (
                <span className="font-mono text-nexus-cyan">{selectedQuestionIds.size} selected</span>
              )}
            </div>
          </Card>

          {/* Paginated Questions Data Table */}
          <Card padding="none" className="overflow-hidden border border-nexus-border">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-nexus-elevated/70 border-b border-nexus-border font-mono text-nexus-text-muted text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 w-36">ID</th>
                    <th className="py-2.5 px-3 w-32">Subject</th>
                    <th className="py-2.5 px-3">Question Text</th>
                    <th className="py-2.5 px-3 w-40">Topic</th>
                    <th className="py-2.5 px-3 w-24">Diff</th>
                    <th className="py-2.5 px-3 w-16 text-center">Key</th>
                    <th className="py-2.5 px-3 w-28 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-nexus-border/40">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-nexus-text-muted">Loading question bank…</td>
                    </tr>
                  ) : pagedQuestions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-nexus-text-muted">
                        No questions found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    pagedQuestions.map((q) => {
                      const isSelected = selectedQuestionIds.has(q.question_id);
                      const isHighlighted = q.question_id === highlightedId;
                      const saved = isBookmarked(q.question_id);
                      return (
                        <tr
                          key={q.question_id}
                          className={`hover:bg-nexus-elevated/40 transition-colors ${
                            isHighlighted ? 'bg-nexus-accent/10' : isSelected ? 'bg-nexus-accent/5' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(q.question_id)}
                              aria-label={`Select question ${q.question_id}`}
                              className="rounded text-nexus-accent focus:ring-nexus-accent"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-nexus-accent whitespace-nowrap">
                            {q.question_id}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <Badge variant={getQuestionStage(q) === 'ccee' ? 'success' : 'primary'} size="sm">
                              {getSubjectShortTitle(q.subject)}
                            </Badge>
                          </td>
                          <td
                            className="py-2.5 px-3 font-medium text-nexus-text max-w-md truncate cursor-pointer hover:text-nexus-cyan"
                            onClick={() => setInspectQuestion(q)}
                            title={q.question_text}
                          >
                            {q.question_text}
                          </td>
                          <td className="py-2.5 px-3 text-nexus-text-secondary truncate max-w-xs">
                            {q.topic}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono text-[11px] capitalize text-nexus-text-muted">{q.difficulty}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono font-bold text-nexus-success">
                            {q.correct_option_id}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => void toggleBookmark(q.question_id)}
                                className={`p-1 rounded hover:bg-nexus-elevated ${saved ? 'text-nexus-accent' : 'text-nexus-text-muted hover:text-nexus-text'}`}
                                title={saved ? 'Remove bookmark' : 'Bookmark question'}
                                aria-label={saved ? `Remove bookmark for ${q.question_id}` : `Bookmark ${q.question_id}`}
                              >
                                <Bookmark className="w-3.5 h-3.5 fill-current" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setInspectQuestion(q)}
                                className="p-1 rounded text-nexus-text-muted hover:text-nexus-text hover:bg-nexus-elevated"
                                title="Inspect Question"
                                aria-label={`Inspect ${q.question_id}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(q.question_id)}
                                className="p-1 rounded text-nexus-text-muted hover:text-nexus-error hover:bg-nexus-elevated"
                                title="Delete Question"
                                aria-label={`Delete ${q.question_id}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-nexus-border flex items-center justify-between text-xs">
                <span className="text-nexus-text-muted font-mono">
                  Page {page} / {totalPages}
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
          </Card>
        </>
      )}

      {activeTab === 'diagnostics' && diagnostics && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-nexus-elevated/40 border border-nexus-border text-xs text-nexus-text-secondary">
            <span>
              <strong>Structural Validation Only:</strong> Automated checks detect missing fields, duplicate text, key balance, and malformed options. They do <strong>not</strong> guarantee factual accuracy; legacy bank items are preserved untouched without auto-merging.
            </span>
            <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={handleExportDiagnostics}>
              Export Report JSON
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Practice Qs', val: diagnostics.total, bad: false },
              { label: 'Invalid Answer Keys', val: diagnostics.invalidKeys.length, bad: diagnostics.invalidKeys.length > 0 },
              { label: 'Empty Question Text', val: diagnostics.emptyQuestionText.length, bad: diagnostics.emptyQuestionText.length > 0 },
              { label: 'Empty Explanations', val: diagnostics.emptyExplanations.length, bad: diagnostics.emptyExplanations.length > 0 },
              { label: 'Missing Opt Exp', val: diagnostics.missingOptionExplanations, bad: diagnostics.missingOptionExplanations > 0 },
              { label: 'Empty Option Text', val: diagnostics.emptyOptions.length, bad: diagnostics.emptyOptions.length > 0 },
              { label: 'Duplicate Options', val: diagnostics.duplicateOptions.length, bad: diagnostics.duplicateOptions.length > 0 },
              { label: 'Exact Dup Text Grps', val: diagnostics.exactDuplicateGroups.length, bad: diagnostics.exactDuplicateGroups.length > 0 },
              { label: 'Near-Dup Candidates', val: diagnostics.nearDuplicatePairs.length, bad: diagnostics.nearDuplicatePairs.length > 0 },
              { label: 'Missing Section Meta', val: diagnostics.missingSectionMeta, bad: false },
            ].map((item) => (
              <Card key={item.label} padding="sm">
                <div className="text-[11px] text-nexus-text-muted">{item.label}</div>
                <div className={`text-xl font-bold font-mono mt-0.5 ${item.bad ? 'text-nexus-warning' : 'text-nexus-text'}`}>
                  {item.val.toLocaleString()}
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['ccee', 'cmce'] as const).map((st) => {
              const dist = diagnostics.answerDistribution[st];
              const total = Object.values(dist).reduce((a, b) => a + b, 0) || 1;
              return (
                <Card key={st} padding="md" className="space-y-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-nexus-text">
                    {st.toUpperCase()} Answer-Key Position Balance
                  </h2>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {['A', 'B', 'C', 'D'].map((letter) => {
                      const pct = Math.round(((dist[letter] || 0) / total) * 100);
                      return (
                        <div key={letter} className="p-2 rounded-lg bg-nexus-elevated/50 border border-nexus-border">
                          <div className="text-xs font-mono font-bold text-nexus-accent">{letter}</div>
                          <div className="text-sm font-mono font-bold text-nexus-text">{dist[letter] || 0}</div>
                          <div className="text-[10px] font-mono text-nexus-text-muted">{pct}%</div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>

          {diagnostics.exactDuplicateGroups.length > 0 && (
            <Card padding="md" className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-nexus-text">
                Exact Duplicate Question Groups ({diagnostics.exactDuplicateGroups.length}) — Preserved Untouched
              </h2>
              <div className="max-h-60 overflow-y-auto divide-y divide-nexus-border/40 text-xs">
                {diagnostics.exactDuplicateGroups.slice(0, 25).map((grp, i) => (
                  <div key={i} className="py-2 flex flex-col gap-1">
                    <div className="text-nexus-text line-clamp-1">{grp.text}</div>
                    <div className="text-[10px] font-mono text-nexus-text-muted">{grp.ids.join(', ')}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'issues' && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-nexus-text">
              Question Issues Reported by {profile.displayName}
            </h2>
            <span className="text-[11px] font-mono text-nexus-text-muted">Profile-scoped</span>
          </div>
          {issues.length === 0 ? (
            <p className="text-xs text-nexus-text-muted py-6 text-center">
              No question issues reported yet. Use the Flag button inside Practice/Quiz mode to report ambiguous items.
            </p>
          ) : (
            <div className="divide-y divide-nexus-border/40 text-xs">
              {issues.map((issue) => (
                <div key={issue.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-nexus-accent">{issue.questionId}</span>
                      <Badge variant="warning" size="sm">{issue.reason}</Badge>
                      <Badge variant="outline" size="sm">{issue.status}</Badge>
                    </div>
                    {issue.description && <p className="text-nexus-text-secondary">{issue.description}</p>}
                    <div className="text-[10px] font-mono text-nexus-text-muted">
                      Logged {formatShortDate(issue.createdAt.slice(0, 10))}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const found = questions.find((q) => q.question_id === issue.questionId);
                      if (found) setInspectQuestion(found);
                    }}
                  >
                    Inspect
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Inspect Modal */}
      {inspectQuestion && (
        <Modal
          isOpen={!!inspectQuestion}
          onClose={() => setInspectQuestion(null)}
          title={`Question Inspector: ${inspectQuestion.question_id}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="cyan">{getSubjectShortTitle(inspectQuestion.subject)}</Badge>
              <Badge variant="default">{inspectQuestion.difficulty}</Badge>
              <Badge variant="primary">{inspectQuestion.question_type}</Badge>
              <Badge variant="outline">{getOriginLabel(getQuestionOrigin(inspectQuestion))}</Badge>
              <span className="text-xs text-nexus-text-muted font-mono ml-auto">
                {inspectQuestion.topic} • {inspectQuestion.subtopic}
              </span>
            </div>

            <div className="text-sm font-semibold text-nexus-text leading-relaxed">
              <FormattedQuestionText text={inspectQuestion.question_text} />
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-mono text-nexus-text-muted uppercase">Answer Options</span>
              {QuizService.sortOptionsCanonically(inspectQuestion.options).map((opt, optIdx) => {
                const isKey = opt.id === inspectQuestion.correct_option_id;
                const displayLetter = String.fromCharCode(65 + optIdx);
                return (
                  <div
                    key={opt.id}
                    className={`p-3 rounded border text-xs flex items-start gap-2.5 ${
                      isKey
                        ? 'bg-nexus-success/15 border-nexus-success text-nexus-text font-medium'
                        : 'bg-nexus-elevated/40 border-nexus-border text-nexus-text-secondary'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${
                        isKey ? 'bg-nexus-success text-white' : 'bg-nexus-surface border border-nexus-border text-nexus-text-muted'
                      }`}
                    >
                      {displayLetter}
                    </span>
                    <span className="flex-1 whitespace-pre-wrap break-words">{opt.text}</span>
                    {isKey && <Badge variant="success">Correct Key</Badge>}
                  </div>
                );
              })}
            </div>

            <div className="p-3 rounded bg-nexus-elevated/50 border border-nexus-border space-y-2 text-xs">
              <div>
                <strong className="text-nexus-cyan block mb-1">Pedagogical Explanation:</strong>
                <FormattedQuestionText text={inspectQuestion.explanation} className="text-nexus-text leading-relaxed" />
              </div>

              {inspectQuestion.option_explanations && (
                <div className="pt-2 border-t border-nexus-border/60 space-y-1">
                  {Object.entries(inspectQuestion.option_explanations).map(([id, exp]) => (
                    <div key={id} className="text-[11px] text-nexus-text-secondary">
                      <strong className="font-mono text-nexus-text-muted">[{id}]:</strong>{' '}
                      <span className="whitespace-pre-wrap break-words">{exp}</span>
                    </div>
                  ))}
                </div>
              )}

              {inspectQuestion.tags && inspectQuestion.tags.length > 0 && (
                <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap gap-1">
                  {inspectQuestion.tags.map((tg) => (
                    <span key={tg} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-nexus-surface border border-nexus-border">
                      {tg}
                    </span>
                  ))}
                </div>
              )}

              {inspectQuestion.source?.document_id && (
                <div className="pt-2 border-t border-nexus-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-nexus-text-muted">
                  <span>Source: {inspectQuestion.source.document_id}</span>
                  <span>
                    {inspectQuestion.source.section ||
                      (inspectQuestion.source.pdf_page_start
                        ? `Pages ${inspectQuestion.source.pdf_page_start}-${inspectQuestion.source.pdf_page_end}`
                        : '')}
                  </span>
                </div>
              )}
              {inspectQuestion.estimated_time_seconds && (
                <div className="text-[11px] font-mono text-nexus-text-muted">
                  Estimated solving time: {inspectQuestion.estimated_time_seconds}s
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="outline" size="sm" onClick={() => setInspectQuestion(null)}>
                Close Inspector
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Import Validation Report Modal */}
      {isImportModalOpen && importReport && (
        <Modal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          title={`Import Validation Report: ${importFileName}`}
          maxWidth="2xl"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded bg-nexus-elevated border border-nexus-border">
                <span className="text-nexus-text-muted block">TOTAL PARSED</span>
                <span className="text-lg font-bold text-nexus-text">{importReport.totalParsed}</span>
              </div>
              <div className="p-3 rounded bg-nexus-elevated border border-nexus-border">
                <span className="text-nexus-text-muted block">VALID RECORDS</span>
                <span className="text-lg font-bold text-nexus-success">{importReport.validQuestions.length}</span>
              </div>
              <div className="p-3 rounded bg-nexus-elevated border border-nexus-border">
                <span className="text-nexus-text-muted block">SCHEMA ERRORS</span>
                <span className="text-lg font-bold text-nexus-error">{importReport.errors.length}</span>
              </div>
            </div>

            {importReport.errors.length > 0 && (
              <div className="p-3 rounded bg-nexus-error/15 border border-nexus-error/30 max-h-40 overflow-y-auto space-y-1 text-xs text-nexus-error font-mono">
                <div className="font-bold mb-1">Validation Errors ({importReport.errors.length}):</div>
                {importReport.errors.map((err, idx) => (
                  <div key={idx}>• {err.questionId ? `[${err.questionId}] ` : ''}{err.message}</div>
                ))}
              </div>
            )}

            {importReport.warnings.length > 0 && (
              <div className="p-3 rounded bg-nexus-warning/15 border border-nexus-warning/30 max-h-32 overflow-y-auto space-y-1 text-xs text-nexus-warning font-mono">
                <div className="font-bold mb-1">Import Warnings ({importReport.warnings.length}):</div>
                {importReport.warnings.map((warn, idx) => (
                  <div key={idx}>• {warn}</div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-nexus-border">
              <span className="text-xs text-nexus-text-muted">
                {importReport.validQuestions.length > 0
                  ? `Ready to merge ${importReport.validQuestions.length} user-imported questions into IndexedDB.`
                  : 'Cannot import: no valid questions found.'}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsImportModalOpen(false)}>Cancel</Button>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isProcessingImport}
                  disabled={importReport.validQuestions.length === 0}
                  onClick={() => void handleConfirmImport()}
                >
                  Commit Import ({importReport.validQuestions.length})
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetId && (
        <Modal isOpen={!!deleteTargetId} onClose={() => setDeleteTargetId(null)} title="Confirm Shared Question Deletion" maxWidth="sm">
          <div className="space-y-4">
            <p className="text-xs text-nexus-text-secondary leading-relaxed">
              Remove question <strong className="text-nexus-text">{deleteTargetId}</strong> from the shared local database? This affects <strong className="text-nexus-text">both Mayur and Sakshi</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteTargetId(null)}>Cancel</Button>
              <Button variant="danger" size="sm" onClick={() => void handleDeleteQuestion(deleteTargetId)}>Delete Shared Question</Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Restore Built-in Seed Banks Modal */}
      {isResetModalOpen && (
        <Modal
          isOpen={isResetModalOpen}
          onClose={() => {
            setIsResetModalOpen(false);
            setResetConfirmAllProfiles(false);
          }}
          title="Maintenance: Restore Built-in Question Banks"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3 rounded bg-amber-500/15 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                The question bank is shared by <strong>both Mayur and Sakshi</strong>. Re-loads built-in seed banks ({EXPECTED_CMCE_TOTAL.toLocaleString()} CMCE + {EXPECTED_CCEE_TOTAL.toLocaleString()} CCEE practice questions) only after replacement files load and pass validation.
              </div>
            </div>

            <div className="space-y-2 text-xs text-nexus-text">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetPreserveImported}
                  onChange={(e) => setResetPreserveImported(e.target.checked)}
                  className="rounded text-nexus-accent"
                />
                <span>Keep user-imported questions ({counts.imported} currently stored)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetPreserveProgress}
                  onChange={(e) => {
                    setResetPreserveProgress(e.target.checked);
                    if (e.target.checked) setResetConfirmAllProfiles(false);
                  }}
                  className="rounded text-nexus-accent"
                />
                <span>Keep attempts, bookmarks, notes, and progress history for both profiles</span>
              </label>

              {!resetPreserveProgress && (
                <label className="flex items-start gap-2 p-2.5 rounded-lg border border-nexus-error/40 bg-nexus-error/10 text-nexus-error cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetConfirmAllProfiles}
                    onChange={(e) => setResetConfirmAllProfiles(e.target.checked)}
                    className="rounded mt-0.5 accent-red-500"
                  />
                  <span>
                    I understand this will delete study attempts and bookmarks for <strong>BOTH Mayur and Sakshi</strong>.
                  </span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsResetModalOpen(false);
                  setResetConfirmAllProfiles(false);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="cyan"
                size="sm"
                disabled={!resetPreserveProgress && !resetConfirmAllProfiles}
                isLoading={isProcessingImport}
                onClick={() => void handleRestoreBuiltInBanks()}
              >
                Restore Built-in Banks
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
