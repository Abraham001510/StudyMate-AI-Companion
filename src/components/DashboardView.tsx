import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Layers,
  Plus,
  Target,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  analyzeWeaknesses,
  computeDashboardMetrics,
} from '../utils/studyAnalytics';
import type { NavSection } from './AppShell';

const MOTIVATIONAL_QUOTES = [
  'Consistent 45-minute focus blocks beat last-minute cramming every time.',
  'Struggling on a topic means you just found the exact lever that raises your grade.',
  'Explain an idea in your own words to lock it into long-term memory.',
  'Small daily quiz check-ins turn weak areas into reliable exam points.',
];

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { workspace, updateStudySession } = useWorkspace();
  const profile = workspace.profile;
  const firstName = profile?.fullName.split(' ')[0] || 'Student';

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const quote = useMemo(() => {
    const dayIndex = new Date().getDate() % MOTIVATIONAL_QUOTES.length;
    return MOTIVATIONAL_QUOTES[dayIndex];
  }, []);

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

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysSessions = workspace.studySessions.filter(
    (s) => s.scheduledDate === todayStr
  );

  const recentSubjects = metrics.subjectProgress.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Quick Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold text-[#4338CA]">
              {profile?.educationLevel || 'Student'} Workspace ·{' '}
              <span className="tabular-nums">{metrics.studyStreak}-day streak</span>
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {greeting}, {firstName}!
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[#64748B]">{quote}</p>
          </div>

          <div className="grid shrink-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate('materials')}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#4338CA]" aria-hidden="true" />
              <span>Upload Study Material</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap"
            >
              <BrainCircuit className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask AI Tutor</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Target className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Generate Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-[#8B5CF6]" aria-hidden="true" />
              <span>Create Flashcards</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Total study hours</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {metrics.totalStudyHours} hrs
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            From completed planner sessions
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Topics studied</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {metrics.topicsStudied}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Across quizzes, sessions &amp; cards
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Quizzes completed</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {metrics.quizzesCompleted}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Recorded practice &amp; exam attempts
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Average quiz score</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {metrics.quizzesCompleted > 0 ? `${metrics.averageQuizScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {metrics.quizzesCompleted > 0
              ? 'Weighted by attempt history'
              : 'Complete a quiz to measure'}
          </p>
        </div>
      </section>

      {/* AI Recommendation + Areas to Improve */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0F172A]">
              AI Recommendations
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-[#4338CA] hover:underline"
            >
              View Diagnostics
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {weakness.summaryRecommendation}
          </p>
          {metrics.scoreImprovementInsight && (
            <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-[#16A34A]">
              {metrics.scoreImprovementInsight}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
            >
              <span>Review with AI Tutor</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <span>Take Targeted Quiz</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Areas to Improve
          </h3>
          {weakness.establishedGaps.length === 0 &&
          weakness.needsAttention.length === 0 ? (
            <div className="mt-4 text-sm text-[#64748B]">
              {workspace.quizAttempts.length === 0 ? (
                <p>
                  No learning gaps flagged yet. Take a practice quiz so StudyMate
                  AI can analyze topic-level mastery.
                </p>
              ) : (
                <p>
                  No established learning gaps detected yet. Keep building
                  evidence across topics with additional quizzes.
                </p>
              )}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {[...weakness.establishedGaps, ...weakness.needsAttention]
                .slice(0, 4)
                .map((item) => (
                  <li
                    key={`${item.subjectName}-${item.topic}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">
                        {item.topic}
                      </p>
                      <p className="truncate text-xs text-[#64748B]">
                        {item.subjectName} · {item.questionsAnswered} questions
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <AlertCircle
                        className={`h-4 w-4 ${
                          item.classification === 'established_gap'
                            ? 'text-[#DC2626]'
                            : 'text-[#F59E0B]'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          item.classification === 'established_gap'
                            ? 'text-[#DC2626]'
                            : 'text-[#F59E0B]'
                        }`}
                      >
                        {item.accuracy}%
                      </span>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>

      {/* Today's Study Plan & Continue Learning + Subject Progress */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Today's Study Plan */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarCheck
                className="h-4 w-4 text-[#4338CA]"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Today&apos;s Study Plan
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#4338CA] hover:underline"
            >
              Open Planner
            </button>
          </div>

          {todaysSessions.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-[#F8FAFC] p-5 text-center">
              <p className="text-sm text-[#64748B]">
                No sessions scheduled for today yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Schedule Study Session</span>
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {todaysSessions.map((session) => {
                const done = session.status === 'completed';
                return (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void updateStudySession(session.id, {
                          status: done ? 'planned' : 'completed',
                        })
                      }
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      {done ? (
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-5 w-5 shrink-0 text-slate-300"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            done
                              ? 'text-[#64748B] line-through'
                              : 'text-[#0F172A]'
                          }`}
                        >
                          {session.topic}
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                          {session.subjectName} · {session.scheduledTime} ·{' '}
                          {session.durationMinutes} min ·{' '}
                          {done ? 'Completed' : 'Planned'}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Continue Learning / Subject Progress */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#0F172A]">
                Continue Learning &amp; Subject Progress
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('materials')}
              className="text-xs font-semibold text-[#4338CA] hover:underline"
            >
              Materials
            </button>
          </div>

          {recentSubjects.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-[#F8FAFC] p-5 text-center">
              <p className="text-sm text-[#64748B]">
                Add a subject or upload your first study guide to start tracking
                mastery.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('materials')}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Material</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {recentSubjects.map((sub) => (
                <div
                  key={sub.subjectId}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {sub.subjectName}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('tutor')}
                      className="text-xs font-semibold text-[#4338CA] hover:underline whitespace-nowrap shrink-0"
                    >
                      Resume
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                    {sub.materialsCount} material
                    {sub.materialsCount === 1 ? '' : 's'} · {sub.quizzesCount}{' '}
                    quiz{sub.quizzesCount === 1 ? '' : 'zes'} ·{' '}
                    {sub.averageScore !== null
                      ? `Avg ${sub.averageScore}%`
                      : 'No quizzes yet'}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[#4338CA] transition-all"
                        style={{ width: `${sub.masteryProgress}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                      {sub.masteryProgress}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
