import { QUICK_REVISION_SECTIONS } from '@/data/revision-library';
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  FolderTree,
  RotateCcw,
  BarChart3,
  Database,
  Moon,
  Sun,
  PlayCircle,
  FileText,
  Bookmark,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  ClipboardCheck,
  Key,
  CalendarDays,
  Target,
  NotebookPen,
  ListChecks,
  Settings,
  AlertOctagon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';
import { PersonalNoteRecord, Question } from '@/types';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { getSubjectStage, isReservedMockQuestion } from '@/data/subject-registry';

interface CommandItem {
  id: string;
  category: 'Actions' | 'Navigation' | 'Topics' | 'Notes' | 'Questions' | 'Preferences';
  title: string;
  description?: string;
  icon: React.ReactNode;
  onSelect: () => void;
  shortcut?: string;
}

export const CommandPalette: React.FC = () => {
  const { profileId, commandPaletteOpen, setCommandPaletteOpen, lastInProgressAttempt } = useApp();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [questionResults, setQuestionResults] = useState<Question[]>([]);
  const [noteResults, setNoteResults] = useState<PersonalNoteRecord[]>([]);
  const [topicResults, setTopicResults] = useState<{ topic: string; subject: string }[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery('');
      setSelectedIndex(0);
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus?.();
      previousFocusRef.current = null;
    }
  }, [commandPaletteOpen]);

  useEffect(() => {
    setQuestionResults([]);
    setNoteResults([]);
    setTopicResults([]);
    setSearchFailed(false);
    if (!commandPaletteOpen || !query.trim()) {
      setQuestionResults([]);
      setNoteResults([]);
      setTopicResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const qLower = query.trim().toLowerCase();
    const timer = setTimeout(async () => {
      try {
        const [matches, notes, topics] = await Promise.all([
          questionRepository.getQuestions({
            searchQuery: query,
            excludeReservedMock: true, // NEVER expose reserved unseen mocks via search
            limit: 6,
          }),
          questionRepository.getPersonalNotes(profileId),
          questionRepository.getAllTopics(),
        ]);

        if (cancelled) return;
        setQuestionResults(matches.filter((q) => !isReservedMockQuestion(q)));
        setNoteResults(
          notes
            .filter(
              (n) =>
                n.title.toLowerCase().includes(qLower) ||
                n.content.toLowerCase().includes(qLower) ||
                n.tags.some((t) => t.toLowerCase().includes(qLower))
            )
            .slice(0, 4)
        );
        setTopicResults(
          topics
            .filter((t) => t.topic.toLowerCase().includes(qLower))
            .slice(0, 4)
            .map((t) => ({ topic: t.topic, subject: t.subject }))
        );
      } catch (e) {
        if (!cancelled) { console.error('Search error', e); setSearchFailed(true); }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 160);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, profileId, commandPaletteOpen, retryCount]);

  const close = () => setCommandPaletteOpen(false);

  const baseActions: CommandItem[] = [
    ...(lastInProgressAttempt
      ? [
          {
            id: 'resume_attempt',
            category: 'Actions' as const,
            title: `Resume: ${lastInProgressAttempt.title}`,
            description: `${lastInProgressAttempt.items.filter((i) => i.selectedOptionId).length}/${lastInProgressAttempt.totalQuestions} answered`,
            icon: <PlayCircle className="w-4 h-4 text-nexus-accent" />,
            onSelect: () => {
              navigate(`/quiz/${lastInProgressAttempt.id}`);
              close();
            },
            shortcut: 'Enter',
          },
        ]
      : []),
    {
      id: 'nav_dashboard',
      category: 'Navigation',
      title: 'Dashboard',
      description: 'Personalized CCEE-first workspace & priority actions',
      icon: <Sparkles className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/');
        close();
      },
    },
    {
      id: 'nav_planner',
      category: 'Navigation',
      title: "Today's Study Plan & Calendar",
      description: 'Feasibility-aware daily schedule and rest-day planning',
      icon: <CalendarDays className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/planner');
        close();
      },
    },
    {
      id: 'nav_adaptive',
      category: 'Actions',
      title: 'Adaptive Practice Setup',
      description: '15 intelligent practice modes & saved presets',
      icon: <Sparkles className="w-4 h-4 text-nexus-cyan" />,
      onSelect: () => {
        navigate('/ccee/adaptive');
        close();
      },
    },
    {
      id: 'nav_readiness',
      category: 'Navigation',
      title: 'CCEE Exam Readiness',
      description: 'Paper-wise ITISS05, ITISS06, ITISS07 readiness breakdown',
      icon: <Target className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/ccee/readiness');
        close();
      },
    },
    {
      id: 'nav_mock_ccee',
      category: 'Actions',
      title: 'CCEE Mock Examinations',
      description: 'ITISS05, ITISS06, ITISS07, 120-Q full sim & reserved holdout sets',
      icon: <FileText className="w-4 h-4 text-emerald-400" />,
      onSelect: () => {
        navigate('/ccee/exam');
        close();
      },
    },
    {
      id: 'nav_revision',
      category: 'Navigation',
      title: 'Revision Center (SRS)',
      description: 'Spaced repetition due queue and 14-day workload',
      icon: <RotateCcw className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/revision');
        close();
      },
    },
    {
      id: 'nav_errors',
      category: 'Navigation',
      title: 'Error Notebook & Bookmarks',
      description: 'Mistake root-cause classification and saved items',
      icon: <AlertOctagon className="w-4 h-4 text-nexus-error" />,
      onSelect: () => {
        navigate('/error-notebook');
        close();
      },
    },
    {
      id: 'nav_notes',
      category: 'Navigation',
      title: 'Personal Notes & Quick Revision Library',
      description: 'Markdown notes and 13 curated CCEE reference sheets',
      icon: <NotebookPen className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/notes');
        close();
      },
    },
    {
      id: 'nav_syllabus',
      category: 'Navigation',
      title: 'Syllabus Tracker',
      description: 'Session-wise coverage and manual study checklists',
      icon: <ListChecks className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        navigate('/syllabus');
        close();
      },
    },
    {
      id: 'practice_ccee_sc',
      category: 'Actions',
      title: 'Subject: Security Concepts (CCEE)',
      description: 'ITISS06 · 400 practice MCQs',
      icon: <ShieldCheck className="w-4 h-4 text-teal-400" />,
      onSelect: () => {
        navigate('/ccee/sc/practice');
        close();
      },
    },
    {
      id: 'practice_ccee_ndc',
      category: 'Actions',
      title: 'Subject: Network Defense & Countermeasures (CCEE)',
      description: 'ITISS05 · 300 practice MCQs',
      icon: <ShieldAlert className="w-4 h-4 text-emerald-400" />,
      onSelect: () => {
        navigate('/ccee/ndc/practice');
        close();
      },
    },
    {
      id: 'practice_ccee_pki',
      category: 'Actions',
      title: 'Subject: Public Key Infrastructure (CCEE)',
      description: 'ITISS07 · 200 practice MCQs',
      icon: <Key className="w-4 h-4 text-cyan-400" />,
      onSelect: () => {
        navigate('/ccee/pki/practice');
        close();
      },
    },
    {
      id: 'practice_ccee_cf',
      category: 'Actions',
      title: 'Subject: Cyber Forensics (CCEE)',
      description: 'ITISS07 · 160 practice MCQs',
      icon: <Search className="w-4 h-4 text-rose-400" />,
      onSelect: () => {
        navigate('/ccee/cf/practice');
        close();
      },
    },
    {
      id: 'practice_ccee_ca',
      category: 'Actions',
      title: 'Subject: Compliance Audit (CCEE)',
      description: 'ITISS05 · 140 practice MCQs',
      icon: <ClipboardCheck className="w-4 h-4 text-amber-400" />,
      onSelect: () => {
        navigate('/ccee/ca/practice');
        close();
      },
    },
    {
      id: 'nav_topics',
      category: 'Navigation',
      title: 'Topic Explorer',
      description: 'Browse topics and subtopics across CCEE & CMCE',
      icon: <FolderTree className="w-4 h-4 text-nexus-text-secondary" />,
      onSelect: () => {
        navigate('/ccee/topics');
        close();
      },
    },
    {
      id: 'nav_analytics',
      category: 'Navigation',
      title: 'Study Analytics & Mock History',
      description: 'Mastery, heatmap, confidence matrix & retention',
      icon: <BarChart3 className="w-4 h-4 text-nexus-text-secondary" />,
      onSelect: () => {
        navigate('/analytics');
        close();
      },
    },
    {
      id: 'nav_qb',
      category: 'Navigation',
      title: 'Question Bank & Quality Diagnostics',
      description: 'Browse, export, import, validate, and inspect issues',
      icon: <Database className="w-4 h-4 text-nexus-text-secondary" />,
      onSelect: () => {
        navigate('/question-bank');
        close();
      },
    },
    {
      id: 'nav_settings',
      category: 'Preferences',
      title: 'Settings & Backups',
      description: 'Targets, theme, reminders, backup preview, sync status',
      icon: <Settings className="w-4 h-4 text-nexus-text-secondary" />,
      onSelect: () => {
        navigate('/settings');
        close();
      },
    },
    {
      id: 'toggle_theme',
      category: 'Preferences',
      title: `Switch to ${theme === 'dark' ? 'Light Editorial' : 'Dark Cinema'} Theme`,
      description: `Currently using ${theme} mode`,
      icon: theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-nexus-accent" />,
      onSelect: () => {
        toggleTheme();
        close();
      },
    },
  ];

  const qLower = query.trim().toLowerCase();
  const filteredActions = qLower
    ? baseActions.filter(
        (a) =>
          a.title.toLowerCase().includes(qLower) ||
          (a.description && a.description.toLowerCase().includes(qLower))
      )
    : baseActions;

  const topicItems: CommandItem[] = topicResults.map((t, i) => ({
    id: `topic_${i}_${t.topic}`,
    category: 'Topics',
    title: t.topic,
    description: t.subject.toUpperCase(),
    icon: <FolderTree className="w-4 h-4 text-nexus-accent" />,
    onSelect: () => {
      const stage = getSubjectStage(t.subject);
      navigate(stage ? `/${stage}/practice` : '/practice', { state: { subject: t.subject, topics: [t.topic] } });
      close();
    },
  }));

  const noteItems: CommandItem[] = noteResults.map((n) => ({
    id: `note_${n.id}`,
    category: 'Notes',
    title: n.title,
    description: n.subject ? `${n.subject.toUpperCase()} note` : 'Personal Markdown note',
    icon: <NotebookPen className="w-4 h-4 text-nexus-cyan" />,
    onSelect: () => {
      navigate('/notes?id=' + encodeURIComponent(n.id));
      close();
    },
  }));

  const questionItems: CommandItem[] = questionResults.map((q) => ({
    id: q.question_id,
    category: 'Questions',
    title: `${q.question_id}: ${(q.question_text || q.question || '').slice(0, 75)}`,
    description: `${q.subject.toUpperCase()} • ${q.topic} • ${q.difficulty}`,
    icon: <Bookmark className="w-4 h-4 text-nexus-accent" />,
    onSelect: () => {
      navigate(`/question-bank?id=${q.question_id}`);
      close();
    },
  }));

  const libraryItems: CommandItem[] = qLower ? QUICK_REVISION_SECTIONS.filter(sec => (sec.title + ' ' + sec.summary + ' ' + sec.items.map(i => i.label + ' ' + i.detail).join(' ')).toLowerCase().includes(qLower)).slice(0, 5).map(sec => ({
    id: 'reference_' + sec.id, category: 'Notes', title: sec.title, description: 'Quick revision sheet', icon: <FileText className="w-4 h-4 text-nexus-accent" />,
    onSelect: () => { navigate('/notes?reference=' + encodeURIComponent(sec.id)); close(); },
  })) : [];
  const rawItems = [...filteredActions, ...topicItems, ...noteItems, ...libraryItems, ...questionItems];
  const categories: CommandItem['category'][] = ['Actions', 'Navigation', 'Topics', 'Notes', 'Questions', 'Preferences'];
  const allItems = categories.flatMap(category => rawItems.filter(item => item.category === category));

  useEffect(() => {
    if (selectedIndex >= allItems.length) setSelectedIndex(0);
    resultRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedIndex, allItems.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (allItems.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + (allItems.length || 1)) % (allItems.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (allItems[selectedIndex]) allItems[selectedIndex].onSelect();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-20 p-4 bg-black/60 animate-fadeIn"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search and command palette"
        className="w-full max-w-2xl bg-nexus-surface border border-nexus-border-strong rounded-3xl shadow-modal overflow-hidden flex flex-col max-h-[78vh] glass-sheen"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center px-4 py-3.5 border-b border-nexus-border bg-nexus-elevated/40">
          <Search className="w-5 h-5 text-nexus-accent mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="command-results"
            aria-activedescendant={allItems[selectedIndex] ? `command-result-${selectedIndex}` : undefined}
            aria-label="Search pages, subjects, topics, notes, or practice questions"
            className="w-full bg-transparent border-none text-nexus-text text-sm placeholder:text-nexus-text-muted focus:outline-none"
            placeholder="Search pages, subjects, topics, notes, or practice MCQs..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
              setQuestionResults([]);
              setNoteResults([]);
              setTopicResults([]);
            }}
          />
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[11px] font-mono text-nexus-text-secondary bg-nexus-elevated border border-nexus-border rounded-md">
            ESC
          </kbd>
        </div>

        <div ref={resultRef} id="command-results" className="overflow-y-auto p-2 divide-y divide-nexus-border/30" role="listbox" aria-busy={isSearching}>
          {allItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-nexus-text-secondary">
              {isSearching ? 'Searching…' : searchFailed ? 'Search could not finish.' : `No matching results for "${query}"`}
            </div>
          ) : (
            allItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <React.Fragment key={item.id}>
                {(index === 0 || item.category !== allItems[index - 1].category) && <div role="presentation" className="px-3 pt-3 pb-1 text-xs font-semibold text-nexus-text-muted">{item.category}</div>}
                <div
                  role="option"
                  id={`command-result-${index}`}
                  aria-selected={isSelected}
                  onClick={() => item.onSelect()}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-nexus-accent/15 text-nexus-text border-l-2 border-nexus-accent'
                      : 'hover:bg-nexus-elevated text-nexus-text-secondary'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <span className="flex-shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-nexus-text truncate">{item.title}</div>
                      {item.description && (
                        <div className="text-xs text-nexus-text-muted truncate">{item.description}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-nexus-elevated text-nexus-text-muted border border-nexus-border/50">
                      {item.category}
                    </span>
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-nexus-surface border border-nexus-border rounded text-nexus-text-secondary">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        {searchFailed && <div role="alert" className="flex items-center justify-between p-3 text-sm text-nexus-text-secondary">Some search results could not load.<button type="button" className="text-nexus-accent underline" onClick={() => setRetryCount(value => value + 1)}>Retry</button></div>}
        <div className="px-4 py-2.5 border-t border-nexus-border bg-nexus-elevated/30 flex items-center justify-between text-[11px] text-nexus-text-muted font-mono">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>ESC Close</span>
          </div>
          <span>Reserved mocks excluded</span>
        </div>
      </div>
    </div>
  );
};
