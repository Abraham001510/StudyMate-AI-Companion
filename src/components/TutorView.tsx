import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  FileText,
  Loader2,
  Send,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ConfirmDialog } from './ConfirmDialog';
import { MarkdownRenderer } from './MarkdownRenderer';

const SUGGESTED_QUESTIONS = [
  'Explain this core concept in simple language with an analogy.',
  'Walk me through a step-by-step worked example.',
  'Give me a real-world application of this principle.',
  'Test my understanding with 2 quick check questions.',
];

type TutorMode =
  | 'standard'
  | 'explain_simple'
  | 'step_by_step'
  | 'real_world'
  | 'quiz_me';

export function TutorView() {
  const {
    workspace,
    appendChatMessages,
    clearChatHistory,
    saveNote,
    notify,
  } = useWorkspace();

  const [input, setInput] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    workspace.subjects[0]?.id || ''
  );
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    workspace.materials[0]?.id || ''
  );
  const [mode, setMode] = useState<TutorMode>('standard');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [workspace.chatMessages.length, sending]);

  const activeSubject = workspace.subjects.find(
    (s) => s.id === selectedSubjectId
  );
  const activeMaterial = workspace.materials.find(
    (m) => m.id === selectedMaterialId
  );

  const sendMessage = async (
    textOverride?: string,
    modeOverride?: TutorMode
  ) => {
    const promptText = (textOverride ?? input).trim();
    if (!promptText || sending) return;

    setError(null);
    if (!textOverride) setInput('');
    const activeMode = modeOverride ?? mode;

    setSending(true);
    try {
      const res = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptText,
          mode: activeMode,
          educationLevel: workspace.profile?.educationLevel || 'Undergraduate',
          learningStyle:
            workspace.profile?.preferredLearningStyle ||
            'Step-by-Step Worked Examples',
          subjectName: activeSubject?.subjectName || '',
          materialTitle: activeMaterial?.title || '',
          materialText: activeMaterial?.extractedText || '',
          history: workspace.chatMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach AI Study Tutor.');
      }

      await appendChatMessages([
        {
          role: 'user',
          content: promptText,
          subjectId: activeSubject?.id,
          subjectName: activeSubject?.subjectName,
          materialId: activeMaterial?.id,
          materialTitle: activeMaterial?.title,
        },
        {
          role: 'assistant',
          content: data.reply,
          subjectId: activeSubject?.id,
          subjectName: activeSubject?.subjectName,
          materialId: activeMaterial?.id,
          materialTitle: activeMaterial?.title,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to get AI response.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('success', 'Copied tutor explanation to clipboard.');
    } catch {
      notify('error', 'Could not copy text.');
    }
  };

  const handleSaveAsNote = async (msgId: string, content: string) => {
    const targetSub =
      activeSubject ||
      workspace.subjects[0] || {
        id: 'sub-general',
        subjectName: 'General Study',
      };
    setSavingNoteId(msgId);
    try {
      const res = await fetch('/api/ai/generate-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: targetSub.subjectName,
          topic: 'Tutor Session Summary',
          sourceText: content,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not structure note.');
      await saveNote({
        subjectId: targetSub.id,
        subjectName: targetSub.subjectName,
        title: data.title || 'Tutor Explanation Note',
        overview: data.overview || content.slice(0, 400),
        keyConcepts: Array.isArray(data.keyConcepts) ? data.keyConcepts : [],
        definitions: Array.isArray(data.definitions) ? data.definitions : [],
        formulas: Array.isArray(data.formulas) ? data.formulas : [],
        practicalExamples: Array.isArray(data.practicalExamples)
          ? data.practicalExamples
          : [],
        importantPoints: Array.isArray(data.importantPoints)
          ? data.importantPoints
          : [],
        revisionSummary: data.revisionSummary || '',
      });
      notify('success', 'Saved structured Smart Note from tutor explanation.');
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save note.'
      );
    } finally {
      setSavingNoteId(null);
    }
  };

  return (
    <div className="flex h-[calc(100vh-10rem)] min-h-[540px] flex-col rounded-2xl border border-slate-200 bg-white">
      {/* Tutor Context Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="tutor-subject" className="sr-only">
              Select Subject
            </label>
            <select
              id="tutor-subject"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#4338CA]"
            >
              <option value="">All Subjects (General)</option>
              {workspace.subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.subjectName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <label htmlFor="tutor-material" className="sr-only">
              Attach Study Material Context
            </label>
            <select
              id="tutor-material"
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="max-w-[240px] rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] outline-none focus:border-[#4338CA]"
            >
              <option value="">No material attached</option>
              {workspace.materials.map((mat) => (
                <option key={mat.id} value={mat.id}>
                  {mat.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          disabled={workspace.chatMessages.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Mode Selector Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-[#F8FAFC] px-5 py-2.5">
        <span className="mr-1 text-xs font-medium text-[#64748B]">
          Tutor style:
        </span>
        {(
          [
            { id: 'standard', label: 'Balanced Tutor' },
            { id: 'explain_simple', label: 'Simpler Language' },
            { id: 'step_by_step', label: 'Step-by-Step' },
            { id: 'real_world', label: 'Real-World Examples' },
            { id: 'quiz_me', label: 'Test Understanding' },
          ] as Array<{ id: TutorMode; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === item.id
                ? 'bg-[#4338CA] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:text-[#0F172A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {workspace.chatMessages.length === 0 ? (
          <div className="mx-auto max-w-xl py-8 text-center">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Ask StudyMate AI anything you&apos;re studying
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Attach an uploaded document above to ask targeted questions about
              your lecture notes, or pick a prompt below to begin.
            </p>
            <div className="mt-6 grid gap-2.5 text-left sm:grid-cols-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#4338CA] hover:bg-indigo-50/40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          workspace.chatMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3.5 sm:max-w-[78%] ${
                  msg.role === 'user'
                    ? 'bg-[#4338CA] text-white'
                    : 'border border-slate-200 bg-[#F8FAFC] text-[#0F172A]'
                }`}
              >
                {(msg.subjectName || msg.materialTitle) && (
                  <p
                    className={`mb-1.5 text-[11px] font-medium ${
                      msg.role === 'user' ? 'text-indigo-100' : 'text-[#64748B]'
                    }`}
                  >
                    {[msg.subjectName, msg.materialTitle]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}

                {msg.role === 'user' ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {msg.content}
                  </p>
                ) : (
                  <>
                    <MarkdownRenderer content={msg.content} />
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-2.5">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.content)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void sendMessage(
                            'Please explain that previous point in simpler language with a different example.',
                            'explain_simple'
                          )
                        }
                        className="text-xs font-medium text-[#4338CA] hover:underline"
                      >
                        Explain simpler
                      </button>
                      <button
                        type="button"
                        disabled={savingNoteId === msg.id}
                        onClick={() =>
                          void handleSaveAsNote(msg.id, msg.content)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline disabled:opacity-50"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {savingNoteId === msg.id
                            ? 'Saving note...'
                            : 'Save as Note'}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" />
              <span>StudyMate AI is thinking through your question...</span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
          >
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="border-t border-slate-200 p-4"
      >
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label htmlFor="tutor-input" className="sr-only">
              Ask a study question
            </label>
            <textarea
              id="tutor-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Ask a question, paste a problem to solve step-by-step, or ask about your uploaded document..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message to AI Study Tutor"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear tutor conversation?"
        description="This removes all saved messages from your AI Study Tutor history."
        confirmLabel="Clear Chat"
        onConfirm={() => {
          setConfirmClearOpen(false);
          void clearChatHistory();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
