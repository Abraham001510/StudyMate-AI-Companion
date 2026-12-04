import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Edit3,
  FileText,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { StudyMaterial } from '../types/study';
import { ConfirmDialog } from './ConfirmDialog';
import { MarkdownRenderer } from './MarkdownRenderer';
import type { NavSection } from './AppShell';

interface MaterialsViewProps {
  onNavigate: (section: NavSection) => void;
}

type AnalysisAction =
  | 'summarize'
  | 'explain_simple'
  | 'concepts'
  | 'definitions'
  | 'formulas'
  | 'revision_notes'
  | 'practice_questions'
  | 'explain_section';

export function MaterialsView({ onNavigate }: MaterialsViewProps) {
  const {
    workspace,
    addSubject,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    saveNote,
    addFlashcards,
    notify,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string>(
    workspace.materials[0]?.id || ''
  );

  // Upload state
  const [uploadSubjectId, setUploadSubjectId] = useState<string>(
    workspace.subjects[0]?.id || ''
  );
  const [newSubjectName, setNewSubjectName] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rename / Delete state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudyMaterial | null>(null);

  // Analysis state
  const [analyzingAction, setAnalyzingAction] = useState<string | null>(null);
  const [analysisOutput, setAnalysisOutput] = useState<string>('');
  const [analysisTitle, setAnalysisTitle] = useState<string>('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [selectedSectionText, setSelectedSectionText] = useState('');
  const [showRawText, setShowRawText] = useState(false);

  const filteredMaterials = useMemo(() => {
    return workspace.materials.filter((m) => {
      const matchesSubject =
        subjectFilter === 'all' || m.subjectId === subjectFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.subjectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.fileName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesSubject && matchesSearch;
    });
  }, [workspace.materials, subjectFilter, searchQuery]);

  const activeMaterial =
    workspace.materials.find((m) => m.id === selectedId) ||
    filteredMaterials[0] ||
    null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    let targetSubject = workspace.subjects.find(
      (s) => s.id === uploadSubjectId
    );
    if (!targetSubject && newSubjectName.trim()) {
      targetSubject = await addSubject(newSubjectName.trim());
      setUploadSubjectId(targetSubject.id);
      setNewSubjectName('');
    }
    if (!targetSubject) {
      setUploadError(
        'Please select or create a subject before uploading a document.'
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/materials/extract', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Document text extraction failed.');
      }

      const created = await addMaterial({
        subjectId: targetSubject.id,
        subjectName: targetSubject.subjectName,
        title:
          customTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        fileName: data.fileName,
        fileType: data.fileType,
        fileSize: data.fileSize,
        processingStatus: 'ready',
        extractedText: data.extractedText,
      });

      setSelectedId(created.id);
      setCustomTitle('');
      setAnalysisOutput('');
      notify(
        'success',
        `Extracted ${data.extractedText.length.toLocaleString()} characters from "${created.title}".`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to process document.';
      setUploadError(msg);
      notify('error', msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const runAnalysis = async (action: AnalysisAction, label: string) => {
    if (!activeMaterial) return;
    if (action === 'explain_section' && !selectedSectionText.trim()) {
      setAnalysisError(
        'Paste or highlight a specific passage below first so StudyMate AI can explain that section.'
      );
      return;
    }
    setAnalysisError(null);
    setAnalyzingAction(action);
    try {
      const res = await fetch('/api/ai/analyze-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeMaterial.title,
          subjectName: activeMaterial.subjectName,
          extractedText: activeMaterial.extractedText,
          action,
          selectedSection: selectedSectionText,
          educationLevel: workspace.profile?.educationLevel || 'Undergraduate',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');

      setAnalysisTitle(label);
      setAnalysisOutput(data.result);

      if (action === 'summarize') {
        await updateMaterial(activeMaterial.id, { summary: data.result });
      }
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Could not analyze document.'
      );
    } finally {
      setAnalyzingAction(null);
    }
  };

  const handleGenerateStructuredNote = async () => {
    if (!activeMaterial) return;
    setAnalysisError(null);
    setAnalyzingAction('save_note');
    try {
      const res = await fetch('/api/ai/generate-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: activeMaterial.subjectName,
          topic: activeMaterial.title,
          sourceText: activeMaterial.extractedText,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Note generation failed.');

      await saveNote({
        subjectId: activeMaterial.subjectId,
        subjectName: activeMaterial.subjectName,
        sourceMaterialId: activeMaterial.id,
        title: data.title || `${activeMaterial.title} — Revision Notes`,
        overview: data.overview || '',
        keyConcepts: data.keyConcepts || [],
        definitions: data.definitions || [],
        formulas: data.formulas || [],
        practicalExamples: data.practicalExamples || [],
        importantPoints: data.importantPoints || [],
        revisionSummary: data.revisionSummary || '',
      });
      notify('success', 'Generated and saved Smart Note! Open Smart Notes to edit or export.');
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Failed to generate note.'
      );
    } finally {
      setAnalyzingAction(null);
    }
  };

  const handleCreateFlashcardsFromMaterial = async () => {
    if (!activeMaterial) return;
    setAnalysisError(null);
    setAnalyzingAction('flashcards');
    try {
      const res = await fetch('/api/ai/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: activeMaterial.subjectName,
          topic: activeMaterial.title,
          count: 8,
          sourceText: activeMaterial.extractedText,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Flashcard generation failed.');

      const created = await addFlashcards(
        (data.cards || []).map(
          (c: { topic?: string; question: string; answer: string }) => ({
            subjectId: activeMaterial.subjectId,
            subjectName: activeMaterial.subjectName,
            topic: c.topic || activeMaterial.title,
            question: c.question,
            answer: c.answer,
          })
        )
      );
      notify(
        'success',
        `Created ${created.length} flashcards from "${activeMaterial.title}".`
      );
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Failed to create flashcards.'
      );
    } finally {
      setAnalyzingAction(null);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Upload Study Material
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Supports PDF, DOCX, TXT, and Markdown files (up to 15 MB). Text is
              extracted directly on the server for accurate AI analysis.
            </p>
          </div>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#DC2626]"
          >
            {uploadError}
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="mat-subject"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Subject
            </label>
            {workspace.subjects.length > 0 ? (
              <select
                id="mat-subject"
                value={uploadSubjectId}
                onChange={(e) => setUploadSubjectId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
              >
                {workspace.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.subjectName}
                  </option>
                ))}
                <option value="__new__">+ New subject...</option>
              </select>
            ) : null}

            {(workspace.subjects.length === 0 ||
              uploadSubjectId === '__new__') && (
              <input
                type="text"
                aria-label="New subject name"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Enter subject name"
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
              />
            )}
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="mat-title"
              className="block text-xs font-semibold text-[#0F172A]"
            >
              Document title (optional)
            </label>
            <input
              id="mat-title"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Defaults to filename"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
            />
          </div>

          <div className="flex items-end md:col-span-4">
            <input
              ref={fileInputRef}
              id="mat-file-upload"
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv"
              onChange={(e) => void handleFileUpload(e)}
              className="sr-only"
            />
            <label
              htmlFor="mat-file-upload"
              className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 ${
                uploading ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Extracting Text...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Choose PDF / DOCX / TXT</span>
                </>
              )}
            </label>
          </div>
        </div>
      </section>

      {/* Main Split: Document Library & Analysis Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left List */}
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
                placeholder="Search uploaded materials..."
                aria-label="Search uploaded materials"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:bg-white"
              />
            </div>

            <select
              aria-label="Filter materials by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] outline-none focus:border-[#4338CA]"
            >
              <option value="all">All Subjects</option>
              {workspace.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectName}
                </option>
              ))}
            </select>
          </div>

          {filteredMaterials.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center">
              <BookOpen
                className="mx-auto h-6 w-6 text-slate-400"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[#0F172A]">
                No study materials found
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Upload a PDF, DOCX, or TXT file above to start analyzing.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {filteredMaterials.map((mat) => {
                const isSelected = activeMaterial?.id === mat.id;
                return (
                  <li key={mat.id} className="py-3">
                    {renamingId === mat.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          aria-label="New document title"
                          className="flex-1 rounded border border-slate-300 px-2 py-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (renameValue.trim()) {
                              void updateMaterial(mat.id, {
                                title: renameValue.trim(),
                              });
                            }
                            setRenamingId(null);
                          }}
                          className="rounded bg-[#4338CA] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(mat.id);
                            setAnalysisOutput(mat.summary || '');
                            setAnalysisTitle(mat.summary ? 'Saved Summary' : '');
                          }}
                          className={`min-w-0 flex-1 rounded-lg p-2 text-left transition-colors ${
                            isSelected
                              ? 'bg-indigo-50 text-[#4338CA]'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <p className="truncate text-sm font-semibold">
                            {mat.title}
                          </p>
                          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                            {mat.subjectName} · {formatSize(mat.fileSize)} ·{' '}
                            {mat.processingStatus === 'ready'
                              ? 'Ready'
                              : mat.processingStatus}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                            Uploaded{' '}
                            {new Date(mat.createdAt).toLocaleDateString()}
                          </p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1 pt-2">
                          <button
                            type="button"
                            aria-label={`Rename ${mat.title}`}
                            onClick={() => {
                              setRenamingId(mat.id);
                              setRenameValue(mat.title);
                            }}
                            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${mat.title}`}
                            onClick={() => setDeleteTarget(mat)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right Analysis Studio */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          {!activeMaterial ? (
            <div className="py-16 text-center">
              <FileText
                className="mx-auto h-8 w-8 text-slate-300"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
                Select or upload a study document
              </h3>
              <p className="mt-1 text-sm text-[#64748B]">
                Once selected, you can summarize, extract definitions and
                formulas, generate revision notes, or create quizzes and
                flashcards.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-[#4338CA]">
                    {activeMaterial.subjectName} · {activeMaterial.fileName} ·{' '}
                    {formatSize(activeMaterial.fileSize)}
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-[#0F172A]">
                    {activeMaterial.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showRawText ? 'Hide Extracted Text' : 'View Extracted Text'}
                </button>
              </div>

              {showRawText && (
                <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
                  {activeMaterial.extractedText}
                </div>
              )}

              {/* 9 AI Document Actions */}
              <div>
                <p className="text-xs font-semibold text-[#64748B]">
                  AI Document Analysis Actions (strictly grounded in extracted
                  text)
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(
                    [
                      ['summarize', '1. Summarize document'],
                      ['explain_simple', '2. Explain simply'],
                      ['concepts', '3. Extract key concepts'],
                      ['definitions', '4. Identify definitions'],
                      ['formulas', '5. Extract formulas'],
                      ['revision_notes', '6. Generate revision notes'],
                      ['practice_questions', '7. Practice questions'],
                    ] as Array<[AnalysisAction, string]>
                  ).map(([actionKey, label]) => (
                    <button
                      key={actionKey}
                      type="button"
                      disabled={Boolean(analyzingAction)}
                      onClick={() => void runAnalysis(actionKey, label)}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-left text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#4338CA] hover:bg-indigo-50/50 disabled:opacity-50"
                    >
                      <span>{label}</span>
                      {analyzingAction === actionKey && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4338CA]" />
                      )}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={Boolean(analyzingAction)}
                    onClick={() => void handleCreateFlashcardsFromMaterial()}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-left text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#4338CA] hover:bg-indigo-50/50 disabled:opacity-50"
                  >
                    <span>8. Create flashcards</span>
                    {analyzingAction === 'flashcards' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4338CA]" />
                    ) : (
                      <Layers className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(analyzingAction)}
                    onClick={() => void handleGenerateStructuredNote()}
                    className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-left text-xs font-semibold text-[#4338CA] transition-colors hover:bg-indigo-100 disabled:opacity-50"
                  >
                    <span>Save to Smart Notes</span>
                    {analyzingAction === 'save_note' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* 9. Explain Selected Section */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <label
                  htmlFor="selected-section-input"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  9. Explain a selected section or formula from this document
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <textarea
                    id="selected-section-input"
                    rows={2}
                    value={selectedSectionText}
                    onChange={(e) => setSelectedSectionText(e.target.value)}
                    placeholder="Paste any paragraph, theorem, or equation from the document to get a detailed step-by-step explanation..."
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] outline-none focus:border-[#4338CA]"
                  />
                  <button
                    type="button"
                    disabled={Boolean(analyzingAction)}
                    onClick={() =>
                      void runAnalysis('explain_section', 'Section Explanation')
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Explain Section</span>
                  </button>
                </div>
              </div>

              {analysisError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
                >
                  {analysisError}
                </div>
              )}

              {analysisOutput && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      {analysisTitle || 'Document Analysis'}
                    </h4>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate('quizzes')}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        Generate Full Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('tutor')}
                        className="text-xs font-semibold text-[#4338CA] hover:underline"
                      >
                        Discuss with Tutor
                      </button>
                    </div>
                  </div>
                  <MarkdownRenderer content={analysisOutput} />
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This permanently removes the uploaded document and its extracted text from your library."
        confirmLabel="Delete Material"
        onConfirm={() => {
          if (deleteTarget) {
            void deleteMaterial(deleteTarget.id);
            if (selectedId === deleteTarget.id) setSelectedId('');
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
