import { useSearchParams } from 'react-router-dom';
import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bookmark, Download, Plus, Search, Trash2, Edit3, Check } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { SafeMarkdown } from '@/components/common/SafeMarkdown';
import { useApp } from '@/context/AppContext';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import { QUICK_REVISION_SECTIONS } from '@/data/revision-library';
import { CCEE_SUBJECT_IDS, CMCE_PRIMARY_SUBJECT_IDS, getSubjectShortTitle } from '@/data/subject-registry';
import { PersonalNoteRecord, Subject } from '@/types';
import { formatShortDate } from '@/utils/dates';

export const NotesLibraryPage: React.FC = () => {
  const { profileId, profile, addNotification } = useApp();
  const [params] = useSearchParams();
  const noteId = params.get("id");
  const referenceId = params.get("reference");

  const [tab, setTab] = useState<'notes' | 'library'>(referenceId ? "library" : "notes");
  const [notes, setNotes] = useState<PersonalNoteRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [subject, setSubject] = useState<Subject>('ndc');
  const [topic, setTopic] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    let active = true;
    questionRepository
      .getPersonalNotes(profileId)
      .then((rows) => {
        if (active) setNotes(rows);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [profileId]);

  useEffect(() => {
    if (referenceId) { setTab('library'); setSearchQuery(''); setSubjectFilter('all'); }
    else if (noteId) { setTab('notes'); setSearchQuery(''); setSubjectFilter('all'); setBookmarkedOnly(false); }
    const id = referenceId ? 'reference-' + referenceId : noteId ? 'note-' + noteId : null;
    if (!id) return;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView?.({ block: 'start' }), 80);
    return () => clearTimeout(timer);
  }, [referenceId, noteId, notes.length]);

  const startNew = () => {
    setEditingId('__new__');
    setTitle('');
    setContent('');
    setSubject('ndc');
    setTopic('');
    setTagsText('');
    setPreviewMode(false);
  };

  const startEdit = (n: PersonalNoteRecord) => {
    setEditingId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setSubject(n.subject || 'ndc');
    setTopic(n.topic || '');
    setTagsText((n.tags || []).join(', '));
    setPreviewMode(false);
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const existing = notes.find((n) => n.id === editingId);
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const record: PersonalNoteRecord = {
      id: existing?.id || `note_${profileId}_${Date.now()}`,
      profileId,
      title: title.trim(),
      content,
      subject,
      topic: topic.trim() || undefined,
      questionId: existing?.questionId,
      tags,
      isBookmarked: existing?.isBookmarked ?? false,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await questionRepository.savePersonalNote(profileId, record);
    setNotes((prev) => {
      const rest = prev.filter((p) => p.id !== record.id);
      return [record, ...rest];
    });
    setEditingId(null);
    addNotification({ type: 'success', title: 'Note Saved', message: `Saved strictly inside ${profile.displayName}'s library.` });
  };

  const handleDelete = async (id: string) => {
    await questionRepository.deletePersonalNote(profileId, id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const toggleNoteBookmark = async (n: PersonalNoteRecord) => {
    const updated: PersonalNoteRecord = { ...n, isBookmarked: !n.isBookmarked, updatedAt: new Date().toISOString() };
    await questionRepository.savePersonalNote(profileId, updated);
    setNotes((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
  };

  const handleExportNotes = () => {
    const payload = { profileId, exportedAt: new Date().toISOString(), notes };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ITISS_${profile.displayName}_Notes.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (subjectFilter !== 'all' && n.subject !== subjectFilter) return false;
      if (bookmarkedOnly && !n.isBookmarked) return false;
      if (q) {
        const hay = `${n.title} ${n.content} ${n.topic || ''} ${n.tags.join(' ')} ${n.questionId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, searchQuery, subjectFilter, bookmarkedOnly]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return QUICK_REVISION_SECTIONS.filter((sec) => {
      if (subjectFilter !== 'all' && sec.subject !== subjectFilter) return false;
      if (q) {
        const hay = `${sec.title} ${sec.category} ${sec.summary} ${sec.items.map((i) => `${i.label} ${i.detail} ${i.code || ''}`).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [searchQuery, subjectFilter]);

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="workspace-title">Notes & revision library</h1>
          <p className="workspace-description">
            Private Markdown notes for {profile.displayName} alongside verified CCEE quick-reference sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'notes' && (
            <>
              <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} disabled={notes.length === 0} onClick={handleExportNotes}>
                Export Notes
              </Button>
              <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={startNew}>
                New Note
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-full bg-nexus-surface border border-nexus-border w-fit">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold ${tab === 'notes' ? 'bg-nexus-accent text-white dark:text-[#101316]' : 'text-nexus-text-secondary'}`}
          >
            Personal Notes ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold ${tab === 'library' ? 'bg-nexus-accent text-white dark:text-[#101316]' : 'text-nexus-text-secondary'}`}
          >
            Quick Revision Library ({QUICK_REVISION_SECTIONS.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-nexus-text-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, commands, tags..."
              className="rounded-lg bg-nexus-surface border border-nexus-border pl-8 pr-3 py-1.5 text-xs text-nexus-text"
            />
          </div>
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as Subject | 'all')}
            className="rounded-lg bg-nexus-surface border border-nexus-border px-2.5 py-1.5 text-xs text-nexus-text"
          >
            <option value="all">All Subjects</option>
            {CCEE_SUBJECT_IDS.map((id) => (
              <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
            ))}
            {CMCE_PRIMARY_SUBJECT_IDS.map((id) => (
              <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
            ))}
          </select>
          {tab === 'notes' && (
            <button
              type="button"
              onClick={() => setBookmarkedOnly((p) => !p)}
              className={`px-3 py-1.5 rounded-lg border text-xs inline-flex items-center gap-1 ${
                bookmarkedOnly ? 'border-nexus-accent bg-nexus-accent/15 text-nexus-accent' : 'border-nexus-border bg-nexus-surface text-nexus-text-secondary'
              }`}
            >
              <Bookmark className="w-3 h-3" /> Starred
            </button>
          )}
        </div>
      </div>

      {tab === 'notes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {editingId && (
            <Card padding="md" className="lg:col-span-12 max-w-4xl w-full mx-auto space-y-3 border-t-2 border-t-nexus-accent h-fit">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-nexus-text">
                  {editingId === '__new__' ? 'Create Note' : 'Edit Note'}
                </h2>
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="text-xs text-nexus-accent font-medium hover:underline"
                >
                  {previewMode ? 'Edit Markdown' : 'Safe Preview'}
                </button>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title (e.g., IPsec AH vs ESP)"
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-2 text-xs text-nexus-text"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as Subject)}
                  className="rounded-lg bg-nexus-elevated border border-nexus-border px-2.5 py-1.5 text-xs text-nexus-text"
                >
                  {CCEE_SUBJECT_IDS.map((id) => (
                    <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
                  ))}
                  {CMCE_PRIMARY_SUBJECT_IDS.map((id) => (
                    <option key={id} value={id}>{getSubjectShortTitle(id)}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Topic (optional)"
                  className="rounded-lg bg-nexus-elevated border border-nexus-border px-2.5 py-1.5 text-xs text-nexus-text"
                />
              </div>
              {previewMode ? (
                <div className="min-h-[180px] p-3 rounded-lg bg-nexus-elevated/40 border border-nexus-border">
                  <SafeMarkdown content={content || '*Nothing to preview yet.*'} />
                </div>
              ) : (
                <textarea
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Supports **bold**, `inline code`, bullet lists, # headings, and ```code blocks```."
                  className="w-full rounded-lg bg-nexus-elevated border border-nexus-border p-3 font-mono text-xs text-nexus-text"
                />
              )}
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma-separated, e.g. ipsec, commands, exam)"
                className="w-full rounded-lg bg-nexus-elevated border border-nexus-border px-3 py-1.5 text-xs text-nexus-text"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                <Button variant="primary" size="sm" disabled={!title.trim()} icon={<Check className="w-3.5 h-3.5" />} onClick={() => void handleSave()}>
                  Save Note
                </Button>
              </div>
            </Card>
          )}

          <div className={`${editingId ? 'lg:col-span-6' : 'lg:col-span-12'} grid grid-cols-1 ${editingId ? '' : 'md:grid-cols-2'} gap-4`}>
            {filteredNotes.length === 0 ? (
              <Card padding="lg" className="col-span-full text-center space-y-2 border-dashed">
                <BookOpen className="w-8 h-8 text-nexus-accent/60 mx-auto" />
                <p className="text-sm font-semibold text-nexus-text">No notes saved yet</p>
                <p className="text-xs text-nexus-text-muted">Create your own cheat sheets or attach notes directly while solving MCQs.</p>
                <Button size="sm" variant="primary" onClick={startNew}>Create First Note</Button>
              </Card>
            ) : (
              filteredNotes.map((n) => (
                <Card key={n.id} id={"note-" + n.id} padding="md" className="scroll-mt-20 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-nexus-text truncate">{n.title}</h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {n.subject && <Badge variant="outline" size="sm">{getSubjectShortTitle(n.subject)}</Badge>}
                          {n.questionId && <Badge variant="cyan" size="sm">{n.questionId}</Badge>}
                          <span className="text-[10px] font-mono text-nexus-text-muted">{formatShortDate(n.updatedAt)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => void toggleNoteBookmark(n)} className={`p-1 rounded ${n.isBookmarked ? 'text-nexus-accent' : 'text-nexus-text-muted hover:text-nexus-text'}`} aria-label="Bookmark note">
                          <Bookmark className={`w-3.5 h-3.5 ${n.isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button type="button" onClick={() => startEdit(n)} className="p-1 rounded text-nexus-text-muted hover:text-nexus-text" aria-label="Edit note">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => void handleDelete(n.id)} className="p-1 rounded text-nexus-text-muted hover:text-nexus-error" aria-label="Delete note">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <SafeMarkdown content={n.content} />
                  </div>
                  {n.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-2 border-t border-nexus-border/50">
                      {n.tags.map((tg) => (
                        <span key={tg} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-nexus-elevated text-nexus-text-muted">#{tg}</span>
                      ))}
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLibrary.map((sec) => (
            <Card key={sec.id} id={"reference-" + sec.id} padding="md" className="scroll-mt-20 space-y-3 border-t-2 border-t-nexus-accent">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-nexus-text">{sec.title}</h2>
                  <p className="text-[11px] text-nexus-text-secondary mt-0.5">{sec.summary}</p>
                </div>
                <Badge variant="outline" size="sm">{sec.category}</Badge>
              </div>
              <div className="space-y-2 text-xs">
                {sec.items.map((item) => (
                  <div key={item.label} className="p-2.5 rounded-lg bg-nexus-elevated/40 border border-nexus-border/60 space-y-1">
                    <div className="font-semibold text-nexus-text">{item.label}</div>
                    <div className="text-nexus-text-secondary text-[11px] leading-relaxed">{item.detail}</div>
                    {item.code && (
                      <pre className="mt-1 p-2 rounded bg-nexus-bg border border-nexus-border font-mono text-[11px] text-nexus-accent overflow-x-auto">
                        {item.code}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
