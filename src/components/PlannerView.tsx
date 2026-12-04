import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { StudySession } from '../types/study';
import {
  analyzeWeaknesses,
  computeDashboardMetrics,
} from '../utils/studyAnalytics';
import { ConfirmDialog } from './ConfirmDialog';

export function PlannerView() {
  const {
    workspace,
    addSubject,
    updateSubject,
    addStudySessions,
    updateStudySession,
    deleteStudySession,
    notify,
  } = useWorkspace();

  const [viewTab, setViewTab] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planRationale, setPlanRationale] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  // Manual session modal/form
  const [subjectId, setSubjectId] = useState(
    workspace.subjects[0]?.id || ''
  );
  const [topic, setTopic] = useState('');
  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [scheduledTime, setScheduledTime] = useState('16:00');
  const [durationMinutes, setDurationMinutes] = useState(45);

  // Add subject inline
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectExam, setNewSubjectExam] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudySession | null>(null);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        workspace.subjects,
        workspace.materials,
        workspace.quizAttempts,
        workspace.flashcards,
        workspace.studySessions
      ),
    [
      workspace.subjects,
      workspace.materials,
      workspace.quizAttempts,
      workspace.flashcards,
      workspace.studySessions,
    ]
  );

  const weakness = useMemo(
    () => analyzeWeaknesses(workspace.quizAttempts),
    [workspace.quizAttempts]
  );

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    const sub = await addSubject(newSubjectName.trim(), '', newSubjectExam);
    setSubjectId(sub.id);
    setNewSubjectName('');
    setNewSubjectExam('');
    notify('success', `Added subject "${sub.subjectName}".`);
  };

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    const sub = workspace.subjects.find((s) => s.id === subjectId) ||
      workspace.subjects[0] || {
        id: 'sub-general',
        subjectName: 'General Study',
      };
    await addStudySessions([
      {
        subjectId: sub.id,
        subjectName: sub.subjectName,
        topic: topic.trim(),
        scheduledDate,
        scheduledTime,
        durationMinutes,
        status: 'planned',
        source: 'manual',
      },
    ]);
    setTopic('');
    notify('success', 'Study session added to your planner.');
  };

  const handleGenerateAISchedule = async () => {
    if (workspace.subjects.length === 0) {
      setPlanError('Add at least one subject first so AI can build your plan.');
      return;
    }
    setPlanError(null);
    setGeneratingPlan(true);
    try {
      const res = await fetch('/api/ai/study-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjects: workspace.subjects.map((s) => ({
            subjectName: s.subjectName,
            examDate: s.examDate || 'Not set',
          })),
          weakTopics: [
            ...weakness.establishedGaps,
            ...weakness.needsAttention,
          ].map((w) => ({
            subjectName: w.subjectName,
            topic: w.topic,
            accuracy: w.accuracy,
          })),
          dailyDurationMinutes:
            workspace.profile?.preferredStudyDuration || 60,
          startDate: new Date().toISOString().slice(0, 10),
          learningGoals: workspace.profile?.learningGoals,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate schedule.');

      const sessionsToAdd = (data.sessions || []).map(
        (s: {
          subjectName: string;
          topic: string;
          scheduledDate: string;
          scheduledTime: string;
          durationMinutes: number;
          notes?: string;
        }) => {
          const matchedSub =
            workspace.subjects.find(
              (sub) =>
                sub.subjectName.toLowerCase() ===
                String(s.subjectName || '').toLowerCase()
            ) || workspace.subjects[0];
          return {
            subjectId: matchedSub.id,
            subjectName: matchedSub.subjectName,
            topic: String(s.topic || 'Focused Review'),
            scheduledDate: String(
              s.scheduledDate || new Date().toISOString().slice(0, 10)
            ),
            scheduledTime: String(s.scheduledTime || '16:00'),
            durationMinutes: Math.max(
              15,
              Math.min(180, Number(s.durationMinutes) || 45)
            ),
            status: 'planned' as const,
            source: 'ai' as const,
            notes: s.notes ? String(s.notes) : '',
          };
        }
      );

      await addStudySessions(sessionsToAdd);
      setPlanRationale(data.rationale || 'Adaptive schedule generated.');
      notify(
        'success',
        `Added ${sessionsToAdd.length} adaptive AI study sessions.`
      );
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : 'Failed to generate AI plan.'
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  const sortedSessions = useMemo(() => {
    const base =
      viewTab === 'daily'
        ? workspace.studySessions.filter(
            (s) => s.scheduledDate === selectedDate
          )
        : workspace.studySessions;
    return [...base].sort((a, b) =>
      `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(
        `${b.scheduledDate} ${b.scheduledTime}`
      )
    );
  }, [workspace.studySessions, viewTab, selectedDate]);

  const upcomingSessions = sortedSessions.filter((s) => s.status === 'planned');
  const completedSessions = sortedSessions.filter(
    (s) => s.status === 'completed'
  );

  return (
    <div className="space-y-6">
      {/* Header & AI Schedule Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <p className="text-xs font-semibold text-[#4338CA] tabular-nums">
            Study Streak: {metrics.studyStreak} day
            {metrics.studyStreak === 1 ? '' : 's'} · Daily Target:{' '}
            {workspace.profile?.preferredStudyDuration || 60} min
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#0F172A]">
            Personalized Study Planner
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Prioritizes upcoming exam dates and weak topics identified from
            your quizzes.
          </p>
        </div>

        <button
          type="button"
          disabled={generatingPlan}
          onClick={() => void handleGenerateAISchedule()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {generatingPlan ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {generatingPlan ? 'Building Schedule...' : 'Generate AI Schedule'}
          </span>
        </button>
      </div>

      {planError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626]"
        >
          {planError}
        </div>
      )}

      {planRationale && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-[#0F172A]">
          <strong className="text-[#4338CA]">AI Schedule Rationale:</strong>{' '}
          {planRationale}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Subjects & Exam Dates + Manual Session Form */}
        <div className="space-y-6 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Subjects &amp; Exam Dates
            </h3>
            <ul className="mt-3 divide-y divide-slate-200">
              {workspace.subjects.map((sub) => (
                <li key={sub.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[#0F172A]">
                      {sub.subjectName}
                    </span>
                    <input
                      type="date"
                      aria-label={`Exam date for ${sub.subjectName}`}
                      value={sub.examDate || ''}
                      onChange={(e) =>
                        void updateSubject(sub.id, { examDate: e.target.value })
                      }
                      className="rounded border border-slate-200 px-2 py-1 font-mono text-xs text-[#64748B]"
                    />
                  </div>
                </li>
              ))}
            </ul>

            <form
              onSubmit={handleAddSubject}
              className="mt-4 space-y-2 border-t border-slate-200 pt-4"
            >
              <label
                htmlFor="pl-new-sub"
                className="block text-xs font-semibold text-[#64748B]"
              >
                Add subject &amp; exam date
              </label>
              <input
                id="pl-new-sub"
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="Subject name"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  aria-label="New subject exam date"
                  value={newSubjectExam}
                  onChange={(e) => setNewSubjectExam(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Add Study Session
            </h3>
            <form onSubmit={handleAddSession} className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="ses-sub"
                  className="block text-xs font-medium text-[#64748B]"
                >
                  Subject
                </label>
                <select
                  id="ses-sub"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  {workspace.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subjectName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="ses-topic"
                  className="block text-xs font-medium text-[#64748B]"
                >
                  Study Topic
                </label>
                <input
                  id="ses-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Zener Regulator Practice Set"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="ses-date"
                    className="block text-xs font-medium text-[#64748B]"
                  >
                    Date
                  </label>
                  <input
                    id="ses-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ses-time"
                    className="block text-xs font-medium text-[#64748B]"
                  >
                    Time
                  </label>
                  <input
                    id="ses-time"
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="ses-dur"
                  className="block text-xs font-medium text-[#64748B]"
                >
                  Duration (minutes)
                </label>
                <input
                  id="ses-dur"
                  type="number"
                  min={10}
                  max={360}
                  step={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Session</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right: Schedule Timeline */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewTab('weekly')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  viewTab === 'weekly'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                All / Weekly Schedule
              </button>
              <button
                type="button"
                onClick={() => setViewTab('daily')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  viewTab === 'daily'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B]'
                }`}
              >
                Daily View
              </button>
            </div>

            {viewTab === 'daily' && (
              <input
                type="date"
                aria-label="Filter planner by date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            )}
          </div>

          <div className="mt-5 space-y-6">
            <div>
              <h4 className="text-xs font-semibold text-[#64748B] tabular-nums">
                Upcoming Sessions ({upcomingSessions.length})
              </h4>
              {upcomingSessions.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center">
                  <CalendarDays
                    className="mx-auto h-6 w-6 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm text-[#64748B]">
                    No upcoming sessions scheduled for this view.
                  </p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200">
                  {upcomingSessions.map((ses) => (
                    <li
                      key={ses.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void updateStudySession(ses.id, {
                            status: 'completed',
                          })
                        }
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <Circle
                          className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 hover:text-[#16A34A]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F172A]">
                            {ses.topic}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                            {ses.subjectName} · {ses.scheduledDate} at{' '}
                            {ses.scheduledTime} · {ses.durationMinutes} min ·{' '}
                            {ses.source === 'ai' ? 'AI Recommended' : 'Manual'}
                          </p>
                          {ses.notes && (
                            <p className="mt-1 text-xs text-slate-500">
                              {ses.notes}
                            </p>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete session ${ses.topic}`}
                        onClick={() => setDeleteTarget(ses)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#64748B] tabular-nums">
                Completed Sessions ({completedSessions.length})
              </h4>
              {completedSessions.length === 0 ? (
                <p className="mt-2 text-xs text-[#64748B]">
                  Check off sessions above as you finish them to build your
                  study streak and hours.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200">
                  {completedSessions.map((ses) => (
                    <li
                      key={ses.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void updateStudySession(ses.id, { status: 'planned' })
                        }
                        className="flex min-w-0 flex-1 items-start gap-3 text-left"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#64748B] line-through">
                            {ses.topic}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                            {ses.subjectName} · {ses.scheduledDate} ·{' '}
                            {ses.durationMinutes} min · Completed
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete completed session ${ses.topic}`}
                        onClick={() => setDeleteTarget(ses)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove "${deleteTarget?.topic}"?`}
        description="This removes the study session from your planner."
        confirmLabel="Remove Session"
        onConfirm={() => {
          if (deleteTarget) void deleteStudySession(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
