import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type {
  Quiz,
  QuizAttempt,
  QuizDifficulty,
  QuizMode,
} from '../types/study';
import { calculateQuizScore } from '../utils/studyAnalytics';
import { ConfirmDialog } from './ConfirmDialog';
import type { NavSection } from './AppShell';

interface QuizzesViewProps {
  onNavigate: (section: NavSection) => void;
}

export function QuizzesView({ onNavigate }: QuizzesViewProps) {
  const { workspace, saveQuiz, saveQuizAttempt, deleteQuiz, notify } =
    useWorkspace();

  // Generator config
  const [sourceType, setSourceType] = useState<'topic' | 'material'>('topic');
  const [subjectId, setSubjectId] = useState(
    workspace.subjects[0]?.id || ''
  );
  const [materialId, setMaterialId] = useState(
    workspace.materials[0]?.id || ''
  );
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState<5 | 10 | 15 | 20>(5);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Medium');
  const [questionTypes, setQuestionTypes] = useState<
    'mixed' | 'multiple_choice' | 'true_false'
  >('mixed');
  const [mode, setMode] = useState<QuizMode>('exam');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(10);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Active Quiz Taking state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [latestResult, setLatestResult] = useState<{
    quiz: Quiz;
    attempt: QuizAttempt;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Quiz | null>(null);

  // Countdown Timer
  useEffect(() => {
    if (!activeQuiz || activeQuiz.timeLimitMinutes <= 0 || secondsLeft === null)
      return;
    if (secondsLeft <= 0) {
      void handleSubmitQuiz();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, secondsLeft]);

  const startQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setLatestResult(null);
    setCurrentIdx(0);
    setSelectedAnswers({});
    setSecondsLeft(
      quiz.timeLimitMinutes > 0 ? quiz.timeLimitMinutes * 60 : null
    );
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);

    const subject = workspace.subjects.find((s) => s.id === subjectId) ||
      workspace.subjects[0] || {
        id: 'sub-general',
        subjectName: 'General Study',
      };

    let sourceText = '';
    let quizTopic = topic.trim();

    if (sourceType === 'material') {
      const mat = workspace.materials.find((m) => m.id === materialId);
      if (!mat) {
        setGenError('Please select an uploaded study material.');
        return;
      }
      sourceText = mat.extractedText;
      quizTopic = quizTopic || mat.title;
    } else if (!quizTopic) {
      setGenError('Please enter a topic for your quiz.');
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject.subjectName,
          topic: quizTopic,
          difficulty,
          questionCount,
          questionTypes,
          sourceText,
          educationLevel: workspace.profile?.educationLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Quiz generation failed.');

      const created = await saveQuiz({
        subjectId: subject.id,
        subjectName: subject.subjectName,
        title: data.title,
        topic: quizTopic,
        difficulty,
        mode,
        timeLimitMinutes,
        questions: data.questions,
      });

      notify('success', `Generated ${created.questions.length}-question quiz!`);
      startQuiz(created);
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : 'Could not generate quiz.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const scored = calculateQuizScore(activeQuiz.questions, selectedAnswers);
    const savedAttempt = await saveQuizAttempt({
      quizId: activeQuiz.id,
      quizTitle: activeQuiz.title,
      subjectId: activeQuiz.subjectId,
      subjectName: activeQuiz.subjectName,
      topic: activeQuiz.topic,
      score: scored.score,
      totalQuestions: scored.totalQuestions,
      percentage: scored.percentage,
      answers: scored.answers,
      topicBreakdown: scored.topicBreakdown,
    });
    setLatestResult({ quiz: activeQuiz, attempt: savedAttempt });
    setActiveQuiz(null);
    setSecondsLeft(null);
    notify('success', `Quiz submitted! Score: ${scored.percentage}%`);
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const answeredCount = useMemo(() => {
    if (!activeQuiz) return 0;
    return activeQuiz.questions.filter(
      (q) => typeof selectedAnswers[q.id] === 'number'
    ).length;
  }, [activeQuiz, selectedAnswers]);

  // --- Screen 1: Interactive Quiz Runner ---
  if (activeQuiz) {
    const q = activeQuiz.questions[currentIdx];
    const selectedOpt = selectedAnswers[q.id];
    const showImmediateFeedback =
      activeQuiz.mode === 'practice' && typeof selectedOpt === 'number';

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-medium text-[#4338CA]">
              {activeQuiz.subjectName} · {activeQuiz.difficulty} ·{' '}
              {activeQuiz.mode === 'practice' ? 'Practice Mode' : 'Exam Mode'}
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#0F172A]">
              {activeQuiz.title}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {secondsLeft !== null && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                <Clock className="h-4 w-4 text-[#4338CA]" aria-hidden="true" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setSecondsLeft(null);
              }}
              className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              Exit Quiz
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] tabular-nums">
            <span>
              Question {currentIdx + 1} of {activeQuiz.questions.length} · Topic:{' '}
              {q.topic}
            </span>
            <span>
              {answeredCount} of {activeQuiz.questions.length} answered
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#4338CA] transition-all"
              style={{
                width: `${((currentIdx + 1) / activeQuiz.questions.length) * 100}%`,
              }}
            />
          </div>

          <h3 className="mt-6 text-lg font-semibold leading-snug text-[#0F172A]">
            {q.question}
          </h3>

          <div className="mt-5 space-y-3">
            {q.options.map((option, optIdx) => {
              const isSelected = selectedOpt === optIdx;
              const isCorrectOption = optIdx === q.correctIndex;
              let borderClass =
                'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50';
              if (showImmediateFeedback) {
                if (isCorrectOption) {
                  borderClass = 'border-[#16A34A] bg-emerald-50 text-[#0F172A]';
                } else if (isSelected && !isCorrectOption) {
                  borderClass = 'border-[#DC2626] bg-red-50 text-[#0F172A]';
                }
              } else if (isSelected) {
                borderClass = 'border-[#4338CA] bg-indigo-50 text-[#0F172A]';
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() =>
                    setSelectedAnswers((prev) => ({
                      ...prev,
                      [q.id]: optIdx,
                    }))
                  }
                  className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors ${borderClass}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${
                      isSelected
                        ? 'border-[#4338CA] bg-[#4338CA] text-white'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span className="flex-1">{option}</span>
                </button>
              );
            })}
          </div>

          {showImmediateFeedback && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm">
              <p
                className={`font-semibold ${
                  selectedOpt === q.correctIndex
                    ? 'text-[#16A34A]'
                    : 'text-[#DC2626]'
                }`}
              >
                {selectedOpt === q.correctIndex
                  ? 'Correct answer'
                  : `Incorrect — Correct option: ${String.fromCharCode(65 + q.correctIndex)}`}
              </p>
              <p className="mt-1 text-slate-700">{q.explanation}</p>
            </div>
          )}

          {/* Question Navigator Dots */}
          <div className="mt-6 flex flex-wrap gap-1.5 border-t border-slate-200 pt-5">
            {activeQuiz.questions.map((item, idx) => {
              const answered = typeof selectedAnswers[item.id] === 'number';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Jump to question ${idx + 1}`}
                  className={`h-8 w-8 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors ${
                    idx === currentIdx
                      ? 'bg-[#4338CA] text-white'
                      : answered
                        ? 'bg-indigo-50 text-[#4338CA] border border-indigo-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => i - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            {currentIdx < activeQuiz.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSubmitQuiz()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Submit Quiz</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Screen 2: Detailed Results Screen ---
  if (latestResult) {
    const { quiz, attempt } = latestResult;
    const incorrectCount = attempt.totalQuestions - attempt.score;
    const weakTopics = attempt.topicBreakdown.filter((t) => t.percentage < 70);

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#4338CA]">
                Quiz Results · {quiz.subjectName}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#0F172A]">
                {quiz.title}
              </h2>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => startQuiz(quiz)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                Retake Quiz
              </button>
              <button
                type="button"
                onClick={() => setLatestResult(null)}
                className="rounded-lg bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                Back to Quizzes
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Percentage Score</p>
              <p className="mt-1 font-mono text-3xl font-bold text-[#4338CA] tabular-nums">
                {attempt.percentage}%
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Correct Answers</p>
              <p className="mt-1 font-mono text-3xl font-bold text-[#16A34A] tabular-nums">
                {attempt.score} / {attempt.totalQuestions}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Incorrect / Unanswered</p>
              <p className="mt-1 font-mono text-3xl font-bold text-[#DC2626] tabular-nums">
                {incorrectCount}
              </p>
            </div>
          </div>

          {/* Topic Breakdown & Next Steps */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Topic Performance &amp; Recommended Next Steps
            </h3>
            <div className="mt-3 space-y-2.5">
              {attempt.topicBreakdown.map((tb) => (
                <div
                  key={tb.topic}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <span className="font-medium text-[#0F172A]">{tb.topic}</span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      tb.percentage >= 75
                        ? 'text-[#16A34A]'
                        : tb.percentage >= 50
                          ? 'text-[#F59E0B]'
                          : 'text-[#DC2626]'
                    }`}
                  >
                    {tb.correct}/{tb.total} ({tb.percentage}%)
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#64748B]">
              {weakTopics.length > 0
                ? `Next step: Review ${weakTopics.map((w) => w.topic).join(', ')} with the AI Study Tutor or check My Progress once you have answered 3+ questions per topic.`
                : 'Strong performance across all tested topics! Continue to My Progress or generate a Hard difficulty mixed quiz.'}
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => onNavigate('tutor')}
                className="text-xs font-semibold text-[#4338CA] hover:underline"
              >
                Discuss mistakes with AI Tutor
              </button>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                View Weakness Detector
              </button>
            </div>
          </div>
        </section>

        {/* Detailed Question Explanations */}
        <section className="space-y-4">
          <h3 className="text-base font-bold text-[#0F172A]">
            Question-by-Question Review
          </h3>
          {quiz.questions.map((q, idx) => {
            const rec = attempt.answers.find((a) => a.questionId === q.id);
            const isCorrect = rec?.isCorrect ?? false;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold text-[#64748B] tabular-nums">
                    Question {idx + 1} · {q.topic}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      isCorrect ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{isCorrect ? 'Correct' : 'Incorrect'}</span>
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                  {q.question}
                </p>
                <p className="mt-2 text-xs text-[#64748B]">
                  Your answer:{' '}
                  <strong className="text-[#0F172A]">
                    {rec && rec.selectedIndex >= 0
                      ? q.options[rec.selectedIndex]
                      : 'No answer selected'}
                  </strong>{' '}
                  · Correct answer:{' '}
                  <strong className="text-[#16A34A]">
                    {q.options[q.correctIndex]}
                  </strong>
                </p>
                <p className="mt-2 rounded-lg bg-[#F8FAFC] p-3 text-xs leading-relaxed text-slate-700">
                  <strong>Explanation:</strong> {q.explanation}
                </p>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // --- Screen 3: Quiz Generator + Saved Quizzes ---
  return (
    <div className="space-y-8">
      {/* Generator Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">
          AI Practice Quiz Generator
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Create targeted multiple-choice and true/false assessments from any
          subject, topic, or uploaded study document.
        </p>

        {genError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#DC2626]"
          >
            {genError}
          </div>
        )}

        <form onSubmit={handleGenerateQuiz} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="qz-source"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Quiz Source
              </label>
              <select
                id="qz-source"
                value={sourceType}
                onChange={(e) =>
                  setSourceType(e.target.value as 'topic' | 'material')
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="topic">Subject &amp; Topic</option>
                <option value="material">Uploaded Study Material</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="qz-subject"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Subject
              </label>
              <select
                id="qz-subject"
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

            {sourceType === 'material' ? (
              <div>
                <label
                  htmlFor="qz-material"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Study Material
                </label>
                <select
                  id="qz-material"
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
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
                  htmlFor="qz-topic"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Topic
                </label>
                <input
                  id="qz-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Zener Diode Voltage Regulation"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="qz-count"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Number of Questions
              </label>
              <select
                id="qz-count"
                value={questionCount}
                onChange={(e) =>
                  setQuestionCount(Number(e.target.value) as 5 | 10 | 15 | 20)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums"
              >
                {[5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} Questions
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="qz-difficulty"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Difficulty
              </label>
              <select
                id="qz-difficulty"
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as QuizDifficulty)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {(['Easy', 'Medium', 'Hard', 'Mixed'] as QuizDifficulty[]).map(
                  (d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="qz-types"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Question Format
              </label>
              <select
                id="qz-types"
                value={questionTypes}
                onChange={(e) =>
                  setQuestionTypes(
                    e.target.value as
                      | 'mixed'
                      | 'multiple_choice'
                      | 'true_false'
                  )
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="mixed">Mixed (MCQ &amp; True/False)</option>
                <option value="multiple_choice">Multiple Choice Only</option>
                <option value="true_false">True / False Only</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Quiz Mode</p>
              <div className="mt-1.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('exam')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                    mode === 'exam'
                      ? 'border-[#4338CA] bg-indigo-50 text-[#4338CA]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Exam Mode (answers after submit)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('practice')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
                    mode === 'practice'
                      ? 'border-[#4338CA] bg-indigo-50 text-[#4338CA]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  Practice Mode (instant feedback)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="qz-timer"
                className="block text-xs font-semibold text-[#0F172A]"
              >
                Time Limit (0 for untimed)
              </label>
              <select
                id="qz-timer"
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums"
              >
                <option value={0}>No time limit</option>
                <option value={5}>5 minutes</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{generating ? 'Generating Quiz...' : 'Generate & Start Quiz'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Saved Quizzes & Recent Attempts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0F172A]">Saved Quizzes</h3>
          {workspace.quizzes.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748B]">
              No quizzes generated yet. Use the generator above to create your
              first practice test.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {workspace.quizzes.map((qz) => (
                <li
                  key={qz.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {qz.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                      {qz.subjectName} · {qz.questions.length} Qs ·{' '}
                      {qz.difficulty}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startQuiz(qz)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Start</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete quiz ${qz.title}`}
                      onClick={() => setDeleteTarget(qz)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0F172A]">
            Recent Quiz Attempts
          </h3>
          {workspace.quizAttempts.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748B]">
              Completed quiz scores and topic diagnostics will appear here after
              you submit a quiz.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {[...workspace.quizAttempts]
                .reverse()
                .slice(0, 8)
                .map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">
                        {att.quizTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                        {att.subjectName} ·{' '}
                        {new Date(att.completedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        att.percentage >= 75
                          ? 'text-[#16A34A]'
                          : att.percentage >= 50
                            ? 'text-[#F59E0B]'
                            : 'text-[#DC2626]'
                      }`}
                    >
                      {att.score}/{att.totalQuestions} ({att.percentage}%)
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete quiz "${deleteTarget?.title}"?`}
        description="Your saved past quiz attempt scores will remain in your progress history."
        confirmLabel="Delete Quiz"
        onConfirm={() => {
          if (deleteTarget) void deleteQuiz(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
