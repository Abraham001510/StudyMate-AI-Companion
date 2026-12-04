import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  Minus,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  analyzeWeaknesses,
  computeDashboardMetrics,
} from '../utils/studyAnalytics';
import type { NavSection } from './AppShell';

interface ProgressViewProps {
  onNavigate: (section: NavSection) => void;
}

export function ProgressView({ onNavigate }: ProgressViewProps) {
  const { workspace } = useWorkspace();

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

  const maxWeeklyMinutes = Math.max(
    60,
    ...metrics.weeklyActivity.map((d) => d.minutes)
  );

  return (
    <div className="space-y-8">
      {/* Top Encouraging Insight */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-bold text-[#0F172A]">
          Progress Analytics &amp; Weakness Detector
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
          {metrics.scoreImprovementInsight || weakness.summaryRecommendation}
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Total Study Time</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
              {metrics.totalStudyHours} hrs
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Study Streak</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#4338CA] tabular-nums">
              {metrics.studyStreak} days
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Topics Mastered (&ge;75%)</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#16A34A] tabular-nums">
              {weakness.strongTopics.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-xs text-[#64748B]">Flashcards Mastered</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#2563EB] tabular-nums">
              {metrics.flashcardStats.known} / {metrics.flashcardStats.total}
            </p>
          </div>
        </div>
      </section>

      {/* Charts Row: Weekly Activity + Quiz Score Trend */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0F172A]">
            Weekly Study Activity (Minutes)
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Calculated from completed sessions over the past 7 days
          </p>

          <div className="mt-6 flex h-44 items-end gap-3">
            {metrics.weeklyActivity.map((day) => {
              const heightPct = Math.round(
                (day.minutes / maxWeeklyMinutes) * 100
              );
              return (
                <div
                  key={day.date}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="font-mono text-[11px] font-medium text-[#64748B] tabular-nums">
                    {day.minutes}m
                  </span>
                  <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1">
                    {day.minutes > 0 ? (
                      <div
                        className="w-full rounded-md bg-[#4338CA] transition-all"
                        style={{ height: `${Math.max(8, heightPct)}%` }}
                      />
                    ) : (
                      <div className="h-1 w-full rounded-full bg-slate-200" />
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#0F172A]">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0F172A]">
            Quiz Score Trends
          </h3>
          <p className="mt-1 text-xs text-[#64748B]">
            Chronological accuracy across recorded quiz attempts
          </p>

          {metrics.quizTrend.length === 0 ? (
            <div className="mt-10 text-center text-sm text-[#64748B]">
              No quiz attempts recorded yet. Take a practice quiz to plot your
              progress curve.
            </div>
          ) : (
            <div className="mt-6 flex h-44 items-end gap-3">
              {metrics.quizTrend.map((pt) => (
                <div
                  key={pt.attemptId}
                  title={`${pt.label}: ${pt.percentage}%`}
                  className="flex min-w-0 flex-1 flex-col items-center gap-2"
                >
                  <span className="font-mono text-[11px] font-semibold text-[#0F172A] tabular-nums">
                    {pt.percentage}%
                  </span>
                  <div className="flex h-28 w-full items-end rounded-lg bg-slate-100 p-1">
                    {pt.percentage > 0 ? (
                      <div
                        className={`w-full rounded-md transition-all ${
                          pt.percentage >= 75
                            ? 'bg-[#16A34A]'
                            : pt.percentage >= 50
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#DC2626]'
                        }`}
                        style={{ height: `${Math.max(8, pt.percentage)}%` }}
                      />
                    ) : (
                      <div className="h-1 w-full rounded-full bg-red-300" />
                    )}
                  </div>
                  <span className="max-w-full truncate text-[11px] text-[#64748B]">
                    {pt.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Intelligent Weakness Detector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-center">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              Intelligent Weakness Detector
            </h3>
            <p className="mt-1 text-sm text-[#64748B]">
              Topics with fewer than 3 answered questions are marked as{' '}
              <strong>Limited Evidence</strong> rather than confirmed learning
              gaps.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800 whitespace-nowrap"
            >
              Revise Weak Topics with AI Tutor
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
            >
              Take Diagnostic Quiz
            </button>
          </div>
        </div>

        {weakness.topics.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#64748B]">
            Complete a practice quiz so StudyMate AI can map topic-level
            performance and detect learning gaps.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-[#64748B]">
                  <th className="py-3 pr-4">Topic</th>
                  <th className="py-3 pr-4">Subject</th>
                  <th className="py-3 pr-4 text-right">Accuracy</th>
                  <th className="py-3 pr-4 text-right">Questions</th>
                  <th className="py-3 pr-4">Trend</th>
                  <th className="py-3">Diagnostic Status &amp; Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {weakness.topics.map((item) => {
                  const statusMeta = {
                    established_gap: {
                      label: 'Established Gap',
                      color: 'text-[#DC2626]',
                      Icon: AlertTriangle,
                    },
                    needs_attention: {
                      label: 'Needs Attention',
                      color: 'text-[#F59E0B]',
                      Icon: AlertTriangle,
                    },
                    limited_evidence: {
                      label: 'Limited Evidence',
                      color: 'text-[#64748B]',
                      Icon: HelpCircle,
                    },
                    strong: {
                      label: 'Mastered',
                      color: 'text-[#16A34A]',
                      Icon: CheckCircle2,
                    },
                  }[item.classification];
                  const StatusIcon = statusMeta.Icon;

                  return (
                    <tr key={`${item.subjectName}-${item.topic}`}>
                      <td className="py-3.5 pr-4 font-semibold text-[#0F172A]">
                        {item.topic}
                      </td>
                      <td className="py-3.5 pr-4 text-[#64748B]">
                        {item.subjectName}
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                        {item.accuracy}%
                      </td>
                      <td className="py-3.5 pr-4 text-right font-mono text-[#64748B] tabular-nums">
                        {item.correctAnswers}/{item.questionsAnswered}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                          {item.trend === 'improving' ? (
                            <>
                              <ArrowUpRight className="h-3.5 w-3.5 text-[#16A34A]" />
                              <span>Improving</span>
                            </>
                          ) : item.trend === 'declining' ? (
                            <>
                              <ArrowDownRight className="h-3.5 w-3.5 text-[#DC2626]" />
                              <span>Declining</span>
                            </>
                          ) : (
                            <>
                              <Minus className="h-3.5 w-3.5 text-slate-400" />
                              <span>Stable</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <StatusIcon
                            className={`h-3.5 w-3.5 ${statusMeta.color}`}
                            aria-hidden="true"
                          />
                          <span className={statusMeta.color}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#64748B]">
                          {item.recommendation}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
