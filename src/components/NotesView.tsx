import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  FileText,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { SmartNote } from '../types/study';
import { ConfirmDialog } from './ConfirmDialog';

export function NotesView() {
  const { workspace, saveNote, deleteNote, notify } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(
    workspace.notes[0]?.id || ''
  );

  // Generator modal / form state
  const [showGenerator, setShowGenerator] = useState(false);
  const [genSourceType, setGenSourceType] = useState<
    'material' | 'topic' | 'chat'
  >('topic');
  const [genSubjectId, setGenSubjectId] = useState(
    workspace.subjects[0]?.id || ''
  );
  const [genMaterialId, setGenMaterialId] = useState(
    workspace.materials[0]?.id || ''
  );
  const [genTopic, setGenTopic] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftOverview, setDraftOverview] = useState('');
  const [draftConcepts, setDraftConcepts] = useState('');
  const [draftRevisionSummary, setDraftRevisionSummary] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SmartNote | null>(null);

  const filteredNotes = useMemo(() => {
    return workspace.notes.filter((n) => {
      const matchesSub =
        subjectFilter === 'all' || n.subjectId === subjectFilter;
      const matchesQuery =
        !searchQuery.trim() ||
        n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.overview.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.subjectName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSub && matchesQuery;
    });
  }, [workspace.notes, subjectFilter, searchQuery]);

  const activeNote =
    workspace.notes.find((n) => n.id === selectedNoteId) ||
    filteredNotes[0] ||
    null;

  const startEditing = (note: SmartNote) => {
    setDraftTitle(note.title);
    setDraftOverview(note.overview);
    setDraftConcepts(note.keyConcepts.join('\n'));
    setDraftRevisionSummary(note.revisionSummary);
    setEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNote || !draftTitle.trim()) return;
    await saveNote(
      {
        subjectId: activeNote.subjectId,
        subjectName: activeNote.subjectName,
        sourceMaterialId: activeNote.sourceMaterialId,
        title: draftTitle.trim(),
        overview: draftOverview.trim(),
        keyConcepts: draftConcepts
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        definitions: activeNote.definitions,
        formulas: activeNote.formulas,
        practicalExamples: activeNote.practicalExamples,
        importantPoints: activeNote.importantPoints,
        revisionSummary: draftRevisionSummary.trim(),
      },
      activeNote.id
    );
    setEditing(false);
    notify('success', 'Smart Note updated.');
  };

  const handleGenerateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    const subject = workspace.subjects.find((s) => s.id === genSubjectId) ||
      workspace.subjects[0] || {
        id: 'sub-general',
        subjectName: 'General Study',
      };

    let sourceText = '';
    let topicTitle = genTopic.trim();
    let sourceMaterialId: string | undefined;

    if (genSourceType === 'material') {
      const mat = workspace.materials.find((m) => m.id === genMaterialId);
      if (!mat) {
        setGenError('Please select an uploaded study material.');
        return;
      }
      sourceText = mat.extractedText;
      topicTitle = topicTitle || mat.title;
      sourceMaterialId = mat.id;
    } else if (genSourceType === 'chat') {
      if (workspace.chatMessages.length === 0) {
        setGenError(
          'Your AI Tutor chat is empty. Ask a question in the AI Study Tutor first.'
        );
        return;
      }
      sourceText = workspace.chatMessages
        .slice(-12)
        .map((m) => `${m.role}: ${m.content}`)
        .join('\n\n');
      topicTitle = topicTitle || 'AI Tutor Conversation Notes';
    } else if (!topicTitle) {
      setGenError('Please enter a topic to generate notes for.');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject.subjectName,
          topic: topicTitle,
          sourceText,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Note generation failed.');

      const created = await saveNote({
        subjectId: subject.id,
        subjectName: subject.subjectName,
        sourceMaterialId,
        title: data.title || topicTitle,
        overview: data.overview || '',
        keyConcepts: data.keyConcepts || [],
        definitions: data.definitions || [],
        formulas: data.formulas || [],
        practicalExamples: data.practicalExamples || [],
        importantPoints: data.importantPoints || [],
        revisionSummary: data.revisionSummary || '',
      });

      setSelectedNoteId(created.id);
      setShowGenerator(false);
      setGenTopic('');
      setEditing(false);
      notify('success', `Generated Smart Note "${created.title}".`);
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : 'Failed to generate note.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleExportMarkdown = (note: SmartNote) => {
    const md = [
      `# ${note.title}`,
      `Subject: ${note.subjectName}`,
      '',
      `## Overview`,
      note.overview,
      '',
      `## Key Concepts`,
      ...note.keyConcepts.map((c) => `- ${c}`),
      '',
      `## Important Definitions`,
      ...note.definitions.map((d) => `- **${d.term}**: ${d.definition}`),
      '',
      `## Formulas`,
      ...note.formulas.map(
        (f) => `- **${f.name}**: \`${f.expression}\` ${f.usage ? `— ${f.usage}` : ''}`
      ),
      '',
      `## Practical Examples`,
      ...note.practicalExamples.map((ex) => `- ${ex}`),
      '',
      `## Points to Remember`,
      ...note.importantPoints.map((pt) => `- ${pt}`),
      '',
      `## Short Revision Summary`,
      note.revisionSummary,
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">AI Smart Notes</h2>
          <p className="text-sm text-[#64748B]">
            Structured study guides with definitions, formulas, examples, and
            revision summaries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGenerator((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Generate Smart Note</span>
        </button>
      </div>

      {showGenerator && (
        <form
          onSubmit={handleGenerateNote}
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <h3 className="text-base font-bold text-[#0F172A]">
            Generate New Smart Note
          </h3>
          {genError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {genError}
            </div>
          )}

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="note-src"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Source
              </label>
              <select
                id="note-src"
                value={genSourceType}
                onChange={(e) =>
                  setGenSourceType(
                    e.target.value as 'material' | 'topic' | 'chat'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="topic">Specific Topic</option>
                <option value="material">Uploaded Material</option>
                <option value="chat">AI Tutor Conversation</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="note-sub"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Subject
              </label>
              <select
                id="note-sub"
                value={genSubjectId}
                onChange={(e) => setGenSubjectId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {workspace.subjects.length === 0 ? (
                  <option value="sub-general">General Study</option>
                ) : (
                  workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subjectName}
                    </option>
                  ))
                )}
              </select>
            </div>

            {genSourceType === 'material' ? (
              <div>
                <label
                  htmlFor="note-mat"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Select Material
                </label>
                <select
                  id="note-mat"
                  value={genMaterialId}
                  onChange={(e) => setGenMaterialId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {workspace.materials.length === 0 ? (
                    <option value="">No uploaded materials</option>
                  ) : (
                    workspace.materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="note-topic"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Topic title
                </label>
                <input
                  id="note-topic"
                  type="text"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  placeholder="e.g., Kirchhoff's Voltage & Current Laws"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{generating ? 'Generating...' : 'Generate Note'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Notes Sidebar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                aria-label="Search smart notes"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#4338CA] focus:bg-white"
              />
            </div>
            <select
              aria-label="Filter notes by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Subjects</option>
              {workspace.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectName}
                </option>
              ))}
            </select>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center">
              <FileText
                className="mx-auto h-6 w-6 text-slate-400"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[#0F172A]">
                No Smart Notes yet
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Generate structured notes from a topic, document, or AI Tutor
                chat.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {filteredNotes.map((note) => (
                <li key={note.id} className="py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNoteId(note.id);
                        setEditing(false);
                      }}
                      className={`min-w-0 flex-1 rounded-lg p-2 text-left transition-colors ${
                        activeNote?.id === note.id
                          ? 'bg-indigo-50 text-[#4338CA]'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <p className="truncate text-sm font-semibold">
                        {note.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                        {note.subjectName} ·{' '}
                        {new Date(note.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete note ${note.title}`}
                      onClick={() => setDeleteTarget(note)}
                      className="mt-2 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Note Viewer / Editor */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          {!activeNote ? (
            <div className="py-16 text-center">
              <p className="text-sm text-[#64748B]">
                Select a Smart Note on the left or generate a new one to review
                and edit it here.
              </p>
            </div>
          ) : editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label
                  htmlFor="edit-note-title"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Title
                </label>
                <input
                  id="edit-note-title"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-note-overview"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Overview
                </label>
                <textarea
                  id="edit-note-overview"
                  rows={3}
                  value={draftOverview}
                  onChange={(e) => setDraftOverview(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-note-concepts"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Key Concepts (one per line)
                </label>
                <textarea
                  id="edit-note-concepts"
                  rows={4}
                  value={draftConcepts}
                  onChange={(e) => setDraftConcepts(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-note-summary"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Short Revision Summary
                </label>
                <textarea
                  id="edit-note-summary"
                  rows={3}
                  value={draftRevisionSummary}
                  onChange={(e) => setDraftRevisionSummary(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#4338CA] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
                >
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-[#4338CA]">
                    {activeNote.subjectName} · Updated{' '}
                    {new Date(activeNote.updatedAt).toLocaleDateString()}
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-[#0F172A]">
                    {activeNote.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(activeNote)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportMarkdown(activeNote)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Export .MD</span>
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-[#0F172A]">
                  Overview
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {activeNote.overview}
                </p>
              </div>

              {activeNote.keyConcepts.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Key Concepts
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                    {activeNote.keyConcepts.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeNote.definitions.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Important Definitions
                  </h4>
                  <dl className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                    {activeNote.definitions.map((d, idx) => (
                      <div key={idx} className="p-3.5">
                        <dt className="text-sm font-semibold text-[#0F172A]">
                          {d.term}
                        </dt>
                        <dd className="mt-0.5 text-sm text-[#64748B]">
                          {d.definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {activeNote.formulas.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Formulas
                  </h4>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {activeNote.formulas.map((f, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5"
                      >
                        <p className="text-xs font-semibold text-[#4338CA]">
                          {f.name}
                        </p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#0F172A]">
                          {f.expression}
                        </p>
                        {f.usage && (
                          <p className="mt-1 text-xs text-[#64748B]">
                            {f.usage}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeNote.practicalExamples.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Practical Examples
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                    {activeNote.practicalExamples.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeNote.importantPoints.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    Important Points to Remember
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                    {activeNote.importantPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                <h4 className="text-sm font-semibold text-[#4338CA]">
                  Short Revision Summary
                </h4>
                <p className="mt-1 text-sm leading-relaxed text-[#0F172A]">
                  {activeNote.revisionSummary}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This note will be permanently deleted from your Smart Notes library."
        confirmLabel="Delete Note"
        onConfirm={() => {
          if (deleteTarget) {
            void deleteNote(deleteTarget.id);
            if (selectedNoteId === deleteTarget.id) setSelectedNoteId('');
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
