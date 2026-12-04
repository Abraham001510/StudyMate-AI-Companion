import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { Flashcard } from '../types/study';
import { ConfirmDialog } from './ConfirmDialog';

export function FlashcardsView() {
  const { workspace, addFlashcards, reviewFlashcard, deleteFlashcard, notify } =
    useWorkspace();

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'new' | 'needs_revision' | 'known'
  >('all');
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // AI Generation / Manual form
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'ai' | 'manual'>('ai');
  const [genSource, setGenSource] = useState<'topic' | 'material' | 'note'>(
    'topic'
  );
  const [subjectId, setSubjectId] = useState(
    workspace.subjects[0]?.id || ''
  );
  const [materialId, setMaterialId] = useState(
    workspace.materials[0]?.id || ''
  );
  const [noteId, setNoteId] = useState(workspace.notes[0]?.id || '');
  const [topic, setTopic] = useState('');
  const [manualQ, setManualQ] = useState('');
  const [manualA, setManualA] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Flashcard | null>(null);

  const deck = useMemo(() => {
    const filtered = workspace.flashcards.filter((c) => {
      const subOk = subjectFilter === 'all' || c.subjectId === subjectFilter;
      const statusOk =
        statusFilter === 'all' || c.masteryStatus === statusFilter;
      return subOk && statusOk;
    });
    if (!shuffledIds) return filtered;
    const orderMap = new Map(shuffledIds.map((id, i) => [id, i]));
    return [...filtered].sort(
      (a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999)
    );
  }, [workspace.flashcards, subjectFilter, statusFilter, shuffledIds]);

  const safeIdx = deck.length > 0 ? Math.min(currentIdx, deck.length - 1) : 0;
  const activeCard = deck[safeIdx] || null;

  const stats = useMemo(() => {
    const total = workspace.flashcards.length;
    const known = workspace.flashcards.filter(
      (f) => f.masteryStatus === 'known'
    ).length;
    const needsRevision = workspace.flashcards.filter(
      (f) => f.masteryStatus === 'needs_revision'
    ).length;
    return { total, known, needsRevision };
  }, [workspace.flashcards]);

  const handleShuffle = () => {
    const ids = deck.map((d) => d.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
    setCurrentIdx(0);
    setFlipped(false);
  };

  const handleReview = async (outcome: 'known' | 'needs_revision') => {
    if (!activeCard) return;
    await reviewFlashcard(activeCard.id, outcome);
    setFlipped(false);
    if (safeIdx < deck.length - 1) {
      setCurrentIdx(safeIdx + 1);
    } else {
      setCurrentIdx(0);
    }
    notify(
      'info',
      outcome === 'known'
        ? 'Marked Known — scheduled spaced repetition review.'
        : 'Marked Needs Revision — scheduled for tomorrow.'
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const subject = workspace.subjects.find((s) => s.id === subjectId) ||
      workspace.subjects[0] || {
        id: 'sub-general',
        subjectName: 'General Study',
      };

    if (createMode === 'manual') {
      if (!manualQ.trim() || !manualA.trim()) {
        setError('Please enter both a front question and back answer.');
        return;
      }
      await addFlashcards([
        {
          subjectId: subject.id,
          subjectName: subject.subjectName,
          topic: topic.trim() || subject.subjectName,
          question: manualQ.trim(),
          answer: manualA.trim(),
        },
      ]);
      setManualQ('');
      setManualA('');
      setShowCreate(false);
      notify('success', 'Flashcard added to your deck.');
      return;
    }

    let sourceText = '';
    let topicTitle = topic.trim();
    if (genSource === 'material') {
      const mat = workspace.materials.find((m) => m.id === materialId);
      if (!mat) {
        setError('Please select an uploaded study material.');
        return;
      }
      sourceText = mat.extractedText;
      topicTitle = topicTitle || mat.title;
    } else if (genSource === 'note') {
      const note = workspace.notes.find((n) => n.id === noteId);
      if (!note) {
        setError('Please select a Smart Note.');
        return;
      }
      sourceText = `${note.title}\n${note.overview}\n${note.keyConcepts.join('\n')}\n${note.definitions.map((d) => `${d.term}: ${d.definition}`).join('\n')}\n${note.revisionSummary}`;
      topicTitle = topicTitle || note.title;
    } else if (!topicTitle) {
      setError('Please enter a topic to generate flashcards for.');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject.subjectName,
          topic: topicTitle,
          count: 8,
          sourceText,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed.');

      const created = await addFlashcards(
        (data.cards || []).map(
          (c: { topic?: string; question: string; answer: string }) => ({
            subjectId: subject.id,
            subjectName: subject.subjectName,
            topic: c.topic || topicTitle,
            question: c.question,
            answer: c.answer,
          })
        )
      );
      setShowCreate(false);
      setTopic('');
      setCurrentIdx(0);
      setFlipped(false);
      notify('success', `Generated ${created.length} flashcards!`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not generate flashcards.'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">AI Flashcards</h2>
          <p className="text-sm text-[#64748B]">
            Spaced-repetition active recall cards generated from your notes and
            materials.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Flashcards</span>
        </button>
      </div>

      {/* Mastery Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Total Flashcards</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Cards Mastered</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
            {stats.known}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">
            Needs Revision
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F59E0B] tabular-nums">
            {stats.needsRevision}
          </p>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#0F172A]">
              Add Flashcards
            </h3>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setCreateMode('ai')}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  createMode === 'ai'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                AI Generate Deck
              </button>
              <button
                type="button"
                onClick={() => setCreateMode('manual')}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  createMode === 'manual'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                Manual Card
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {error}
            </div>
          )}

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="fc-sub"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Subject
              </label>
              <select
                id="fc-sub"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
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

            {createMode === 'ai' && (
              <div>
                <label
                  htmlFor="fc-src"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Source
                </label>
                <select
                  id="fc-src"
                  value={genSource}
                  onChange={(e) =>
                    setGenSource(
                      e.target.value as 'topic' | 'material' | 'note'
                    )
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="topic">Specific Topic</option>
                  <option value="material">Uploaded Material</option>
                  <option value="note">Smart Note</option>
                </select>
              </div>
            )}

            {createMode === 'ai' && genSource === 'material' ? (
              <div>
                <label
                  htmlFor="fc-mat"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Material
                </label>
                <select
                  id="fc-mat"
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {workspace.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : createMode === 'ai' && genSource === 'note' ? (
              <div>
                <label
                  htmlFor="fc-note"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Smart Note
                </label>
                <select
                  id="fc-note"
                  value={noteId}
                  onChange={(e) => setNoteId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {workspace.notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="fc-topic"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Topic
                </label>
                <input
                  id="fc-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Zener Diode Regulation"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          {createMode === 'manual' && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fc-front"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Front (Question or Prompt)
                </label>
                <textarea
                  id="fc-front"
                  rows={3}
                  value={manualQ}
                  onChange={(e) => setManualQ(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="fc-back"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Back (Answer or Explanation)
                </label>
                <textarea
                  id="fc-back"
                  rows={3}
                  value={manualA}
                  onChange={(e) => setManualA(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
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
              <span>
                {createMode === 'manual'
                  ? 'Save Flashcard'
                  : generating
                    ? 'Generating...'
                    : 'Generate 8 Flashcards'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Filter & Shuffle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter flashcards by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setCurrentIdx(0);
              setFlipped(false);
            }}
            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">All Subjects</option>
            {workspace.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.subjectName}
              </option>
            ))}
          </select>

          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', 'All'],
                ['new', 'New'],
                ['needs_revision', 'Needs Revision'],
                ['known', 'Known'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setStatusFilter(val);
                  setCurrentIdx(0);
                  setFlipped(false);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  statusFilter === val
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          disabled={deck.length < 2}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-40"
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Shuffle Deck</span>
        </button>
      </div>

      {/* Interactive Flashcard Stage */}
      {!activeCard ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-[#0F172A]">
            No flashcards match this filter
          </p>
          <p className="mt-1 text-sm text-[#64748B]">
            Create flashcards from a topic, Smart Note, or uploaded document to
            start spaced-repetition practice.
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
            <span>
              Card {safeIdx + 1} of {deck.length} · {activeCard.subjectName} ·{' '}
              {activeCard.topic}
            </span>
            <span>
              Status:{' '}
              <strong className="text-[#0F172A]">
                {activeCard.masteryStatus === 'known'
                  ? `Known (next in ${activeCard.intervalDays}d)`
                  : activeCard.masteryStatus === 'needs_revision'
                    ? 'Needs Revision'
                    : 'New'}
              </strong>
            </span>
          </div>

          <div className="perspective-1000">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              aria-label={
                flipped
                  ? 'Show flashcard front question'
                  : 'Flip flashcard to reveal answer'
              }
              className="relative block h-72 w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <div
                className={`transform-style-3d relative h-full w-full transition-transform duration-300 ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
                  <span className="text-xs font-semibold text-[#4338CA]">
                    Prompt · Click card to flip
                  </span>
                  <p className="text-center text-lg font-semibold leading-relaxed text-[#0F172A]">
                    {activeCard.question}
                  </p>
                  <span className="text-center text-xs text-[#64748B]">
                    Tap anywhere on card to reveal answer
                  </span>
                </div>

                {/* Back */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border border-indigo-200 bg-indigo-50/40 p-8 shadow-xs">
                  <span className="text-xs font-semibold text-[#16A34A]">
                    Answer &amp; Explanation
                  </span>
                  <p className="text-center text-base leading-relaxed text-[#0F172A]">
                    {activeCard.answer}
                  </p>
                  <span className="text-center text-xs text-[#64748B]">
                    Rate your recall below
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCurrentIdx((i) => (i > 0 ? i - 1 : deck.length - 1));
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentIdx((i) => (i < deck.length - 1 ? i + 1 : 0));
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleReview('needs_revision')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Needs Revision</span>
              </button>
              <button
                type="button"
                onClick={() => void handleReview('known')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark as Known</span>
              </button>
              <button
                type="button"
                aria-label="Delete current flashcard"
                onClick={() => setDeleteTarget(activeCard)}
                className="rounded-lg border border-slate-200 bg-white p-2 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this flashcard?"
        description="This removes the flashcard and its spaced-repetition schedule."
        confirmLabel="Delete Card"
        onConfirm={() => {
          if (deleteTarget) void deleteFlashcard(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
