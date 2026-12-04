import type {
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  QuizAnswerRecord,
  StudyMaterial,
  StudySession,
  Subject,
  TopicPerformanceInsight,
  TopicScoreBreakdown,
  WeaknessAnalysisResult,
  WeaknessClassification,
} from '../types/study';

export interface ScoredQuizResult {
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: QuizAnswerRecord[];
  topicBreakdown: TopicScoreBreakdown[];
}

export function calculateQuizScore(
  questions: QuizQuestion[],
  selectedIndices: Record<string, number>
): ScoredQuizResult {
  let score = 0;
  const answers: QuizAnswerRecord[] = [];
  const topicMap = new Map<string, { correct: number; total: number }>();

  for (const q of questions) {
    const selectedIndex =
      typeof selectedIndices[q.id] === 'number' ? selectedIndices[q.id] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) {
      score += 1;
    }

    answers.push({
      questionId: q.id,
      topic: q.topic,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
    });

    const current = topicMap.get(q.topic) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (isCorrect) {
      current.correct += 1;
    }
    topicMap.set(q.topic, current);
  }

  const totalQuestions = questions.length;
  const percentage =
    totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

  const topicBreakdown: TopicScoreBreakdown[] = Array.from(topicMap.entries()).map(
    ([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
      percentage: Math.round((stats.correct / stats.total) * 100),
    })
  );

  return {
    score,
    totalQuestions,
    percentage,
    answers,
    topicBreakdown,
  };
}

export function analyzeWeaknesses(
  quizAttempts: QuizAttempt[]
): WeaknessAnalysisResult {
  if (quizAttempts.length === 0) {
    return {
      topics: [],
      establishedGaps: [],
      needsAttention: [],
      limitedEvidence: [],
      strongTopics: [],
      summaryRecommendation:
        'Complete at least one practice quiz so StudyMate AI can identify your strengths and areas for targeted revision.',
    };
  }

  const sortedAttempts = [...quizAttempts].sort(
    (a, b) =>
      new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  interface Bucket {
    subjectName: string;
    topic: string;
    questionsAnswered: number;
    correctAnswers: number;
    attemptAccuracies: number[];
  }

  const buckets = new Map<string, Bucket>();

  for (const attempt of sortedAttempts) {
    if (attempt.topicBreakdown && attempt.topicBreakdown.length > 0) {
      for (const tb of attempt.topicBreakdown) {
        const key = `${attempt.subjectName}::${tb.topic}`;
        const existing = buckets.get(key) ?? {
          subjectName: attempt.subjectName,
          topic: tb.topic,
          questionsAnswered: 0,
          correctAnswers: 0,
          attemptAccuracies: [],
        };
        existing.questionsAnswered += tb.total;
        existing.correctAnswers += tb.correct;
        existing.attemptAccuracies.push(tb.percentage);
        buckets.set(key, existing);
      }
    } else {
      const key = `${attempt.subjectName}::${attempt.topic}`;
      const existing = buckets.get(key) ?? {
        subjectName: attempt.subjectName,
        topic: attempt.topic,
        questionsAnswered: 0,
        correctAnswers: 0,
        attemptAccuracies: [],
      };
      existing.questionsAnswered += attempt.totalQuestions;
      existing.correctAnswers += attempt.score;
      existing.attemptAccuracies.push(attempt.percentage);
      buckets.set(key, existing);
    }
  }

  const topics: TopicPerformanceInsight[] = [];

  for (const bucket of buckets.values()) {
    const accuracy =
      bucket.questionsAnswered > 0
        ? Math.round((bucket.correctAnswers / bucket.questionsAnswered) * 100)
        : 0;

    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (bucket.attemptAccuracies.length >= 2) {
      const first = bucket.attemptAccuracies[0];
      const last =
        bucket.attemptAccuracies[bucket.attemptAccuracies.length - 1];
      if (last - first >= 8) trend = 'improving';
      else if (first - last >= 8) trend = 'declining';
    }

    // Never classify a student as weak from fewer than 3 answered questions.
    let classification: WeaknessClassification;
    let recommendation: string;

    if (bucket.questionsAnswered < 3) {
      classification = 'limited_evidence';
      recommendation = `Limited evidence (${bucket.questionsAnswered} question${bucket.questionsAnswered === 1 ? '' : 's'} answered). Take a short follow-up quiz on ${bucket.topic} before drawing conclusions.`;
    } else if (accuracy < 65) {
      classification = 'established_gap';
      recommendation = `Consistent gap in ${bucket.topic} (${accuracy}% across ${bucket.questionsAnswered} questions). Review core definitions, ask the AI Tutor for a step-by-step breakdown, and practice flashcards before retesting.`;
    } else if (accuracy < 75) {
      classification = 'needs_attention';
      recommendation = `Moderate mastery in ${bucket.topic} (${accuracy}%). Focused revision and 5 targeted practice questions can move this above 85%.`;
    } else {
      classification = 'strong';
      recommendation = `Strong command of ${bucket.topic} (${accuracy}% across ${bucket.questionsAnswered} questions). Keep fresh with spaced-repetition flashcards.`;
    }

    topics.push({
      subjectName: bucket.subjectName,
      topic: bucket.topic,
      questionsAnswered: bucket.questionsAnswered,
      correctAnswers: bucket.correctAnswers,
      attemptsCount: bucket.attemptAccuracies.length,
      accuracy,
      trend,
      classification,
      recommendation,
    });
  }

  topics.sort((a, b) => a.accuracy - b.accuracy);

  const establishedGaps = topics.filter(
    (t) => t.classification === 'established_gap'
  );
  const needsAttention = topics.filter(
    (t) => t.classification === 'needs_attention'
  );
  const limitedEvidence = topics.filter(
    (t) => t.classification === 'limited_evidence'
  );
  const strongTopics = topics.filter((t) => t.classification === 'strong');

  let summaryRecommendation = '';
  if (establishedGaps.length > 0 && strongTopics.length > 0) {
    const strongest = strongTopics[strongTopics.length - 1];
    const weakest = establishedGaps[0];
    summaryRecommendation = `You have demonstrated strong understanding of ${strongest.topic} (${strongest.accuracy}%), but your recent results suggest that ${weakest.topic} (${weakest.accuracy}%) needs more attention. We recommend reviewing the fundamentals before attempting another quiz.`;
  } else if (establishedGaps.length > 0) {
    const weakest = establishedGaps[0];
    summaryRecommendation = `Your recent quiz performance shows ${weakest.topic} in ${weakest.subjectName} is currently at ${weakest.accuracy}% across ${weakest.questionsAnswered} questions. Prioritize a focused AI Tutor revision session on this topic.`;
  } else if (needsAttention.length > 0) {
    const target = needsAttention[0];
    summaryRecommendation = `You are building solid momentum. Polishing ${target.topic} (${target.accuracy}%) with active recall flashcards will solidify your mastery.`;
  } else if (strongTopics.length > 0) {
    summaryRecommendation = `Great consistency across your assessed topics (${strongTopics.length} mastered above 75%). Challenge yourself with Hard-difficulty mixed quizzes next.`;
  } else {
    summaryRecommendation = `You have early quiz data on ${limitedEvidence.length} topic(s), which is not yet enough to classify learning gaps. Answer a few more questions per topic for deeper diagnostics.`;
  }

  return {
    topics,
    establishedGaps,
    needsAttention,
    limitedEvidence,
    strongTopics,
    summaryRecommendation,
  };
}

export function computeSpacedRepetitionNext(
  card: Pick<Flashcard, 'repetitions' | 'intervalDays' | 'masteryStatus'>,
  outcome: 'known' | 'needs_revision',
  now: Date = new Date()
): {
  masteryStatus: 'known' | 'needs_revision';
  repetitions: number;
  intervalDays: number;
  nextReviewAt: string;
} {
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let masteryStatus: 'known' | 'needs_revision';

  if (outcome === 'needs_revision') {
    repetitions = 0;
    intervalDays = 1;
    masteryStatus = 'needs_revision';
  } else {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 3;
    else if (repetitions === 3) intervalDays = 7;
    else intervalDays = Math.min(90, Math.round(Math.max(7, intervalDays) * 2));
    masteryStatus = 'known';
  }

  const nextDate = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return {
    masteryStatus,
    repetitions,
    intervalDays,
    nextReviewAt: nextDate.toISOString(),
  };
}

export interface SubjectProgressMetric {
  subjectId: string;
  subjectName: string;
  materialsCount: number;
  quizzesCount: number;
  averageScore: number | null;
  completedMinutes: number;
  masteryProgress: number; // 0-100
}

export interface WeeklyActivityPoint {
  date: string;
  label: string;
  minutes: number;
  sessionsCompleted: number;
}

export interface DashboardMetrics {
  totalStudyHours: number;
  topicsStudied: number;
  quizzesCompleted: number;
  averageQuizScore: number;
  studyStreak: number;
  flashcardStats: {
    total: number;
    known: number;
    needsRevision: number;
    newCards: number;
  };
  subjectProgress: SubjectProgressMetric[];
  weeklyActivity: WeeklyActivityPoint[];
  quizTrend: Array<{
    attemptId: string;
    label: string;
    subjectName: string;
    percentage: number;
    completedAt: string;
  }>;
  scoreImprovementInsight: string | null;
}

export function computeDashboardMetrics(
  subjects: Subject[],
  materials: StudyMaterial[],
  quizAttempts: QuizAttempt[],
  flashcards: Flashcard[],
  studySessions: StudySession[],
  referenceDate: Date = new Date()
): DashboardMetrics {
  const completedSessions = studySessions.filter(
    (s) => s.status === 'completed'
  );
  const totalMinutes = completedSessions.reduce(
    (acc, s) => acc + (s.durationMinutes || 0),
    0
  );
  const totalStudyHours = Number((totalMinutes / 60).toFixed(1));

  const uniqueTopics = new Set<string>();
  for (const s of completedSessions) uniqueTopics.add(s.topic.toLowerCase());
  for (const q of quizAttempts) {
    uniqueTopics.add(q.topic.toLowerCase());
    for (const tb of q.topicBreakdown || []) {
      uniqueTopics.add(tb.topic.toLowerCase());
    }
  }
  for (const f of flashcards) uniqueTopics.add(f.topic.toLowerCase());

  const quizzesCompleted = quizAttempts.length;
  const averageQuizScore =
    quizzesCompleted > 0
      ? Math.round(
          quizAttempts.reduce((acc, a) => acc + a.percentage, 0) /
            quizzesCompleted
        )
      : 0;

  // Compute real consecutive-day streak ending today or yesterday
  const completedDates = new Set(
    completedSessions.map((s) => s.scheduledDate)
  );
  let studyStreak = 0;
  const checkDate = new Date(referenceDate);
  const todayStr = checkDate.toISOString().slice(0, 10);
  if (!completedDates.has(todayStr)) {
    checkDate.setUTCDate(checkDate.getUTCDate() - 1);
  }
  while (completedDates.has(checkDate.toISOString().slice(0, 10))) {
    studyStreak += 1;
    checkDate.setUTCDate(checkDate.getUTCDate() - 1);
  }

  const flashcardStats = {
    total: flashcards.length,
    known: flashcards.filter((f) => f.masteryStatus === 'known').length,
    needsRevision: flashcards.filter(
      (f) => f.masteryStatus === 'needs_revision'
    ).length,
    newCards: flashcards.filter((f) => f.masteryStatus === 'new').length,
  };

  const subjectProgress: SubjectProgressMetric[] = subjects.map((sub) => {
    const subMaterials = materials.filter((m) => m.subjectId === sub.id);
    const subAttempts = quizAttempts.filter((a) => a.subjectId === sub.id);
    const subCompletedMins = completedSessions
      .filter((s) => s.subjectId === sub.id)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    const subCards = flashcards.filter((f) => f.subjectId === sub.id);
    const subKnownRatio =
      subCards.length > 0
        ? (subCards.filter((f) => f.masteryStatus === 'known').length /
            subCards.length) *
          100
        : null;

    const avgScore =
      subAttempts.length > 0
        ? Math.round(
            subAttempts.reduce((acc, a) => acc + a.percentage, 0) /
              subAttempts.length
          )
        : null;

    let masteryProgress = 0;
    if (avgScore !== null && subKnownRatio !== null) {
      masteryProgress = Math.round(avgScore * 0.7 + subKnownRatio * 0.3);
    } else if (avgScore !== null) {
      masteryProgress = avgScore;
    } else if (subKnownRatio !== null) {
      masteryProgress = Math.round(subKnownRatio);
    } else if (subCompletedMins > 0 || subMaterials.length > 0) {
      masteryProgress = Math.min(40, subMaterials.length * 10 + Math.round(subCompletedMins / 15));
    }

    return {
      subjectId: sub.id,
      subjectName: sub.subjectName,
      materialsCount: subMaterials.length,
      quizzesCount: subAttempts.length,
      averageScore: avgScore,
      completedMinutes: subCompletedMins,
      masteryProgress,
    };
  });

  // 7-day activity window
  const weeklyActivity: WeeklyActivityPoint[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(referenceDate);
    d.setUTCDate(d.getUTCDate() - offset);
    const dateKey = d.toISOString().slice(0, 10);
    const daySessions = completedSessions.filter(
      (s) => s.scheduledDate === dateKey
    );
    weeklyActivity.push({
      date: dateKey,
      label: dayNames[d.getUTCDay()],
      minutes: daySessions.reduce((acc, s) => acc + s.durationMinutes, 0),
      sessionsCompleted: daySessions.length,
    });
  }

  const sortedAttempts = [...quizAttempts].sort(
    (a, b) =>
      new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  const quizTrend = sortedAttempts.slice(-10).map((a, idx) => ({
    attemptId: a.id,
    label: `#${idx + 1} ${a.topic.slice(0, 14)}`,
    subjectName: a.subjectName,
    percentage: a.percentage,
    completedAt: a.completedAt,
  }));

  // Compute real improvement insight if a subject has >= 2 attempts
  let scoreImprovementInsight: string | null = null;
  const bySubject = new Map<string, QuizAttempt[]>();
  for (const a of sortedAttempts) {
    const list = bySubject.get(a.subjectName) ?? [];
    list.push(a);
    bySubject.set(a.subjectName, list);
  }
  for (const [subjectName, list] of bySubject.entries()) {
    if (list.length >= 2) {
      const prev = list[list.length - 2].percentage;
      const latest = list[list.length - 1].percentage;
      const delta = latest - prev;
      if (delta > 0) {
        scoreImprovementInsight = `You improved your ${subjectName} quiz score by ${delta}% compared with your previous attempt.`;
        break;
      }
    }
  }

  return {
    totalStudyHours,
    topicsStudied: uniqueTopics.size,
    quizzesCompleted,
    averageQuizScore,
    studyStreak,
    flashcardStats,
    subjectProgress,
    weeklyActivity,
    quizTrend,
    scoreImprovementInsight,
  };
}
