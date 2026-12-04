import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeWeaknesses,
  calculateQuizScore,
  computeDashboardMetrics,
  computeSpacedRepetitionNext,
} from './studyAnalytics';
import type {
  Flashcard,
  QuizAttempt,
  QuizQuestion,
  StudyMaterial,
  StudySession,
  Subject,
} from '../types/study';

test('calculateQuizScore grades answers accurately and builds topic breakdown', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      type: 'multiple_choice',
      topic: 'Diode characteristics',
      question: 'What is the typical forward voltage drop of a silicon diode?',
      options: ['0.3V', '0.7V', '1.8V', '3.3V'],
      correctIndex: 1,
      explanation: 'Silicon PN junctions conduct around 0.7V.',
    },
    {
      id: 'q2',
      type: 'multiple_choice',
      topic: 'Voltage regulation',
      question: 'In a Zener shunt regulator, the Zener diode operates in:',
      options: [
        'Forward bias',
        'Reverse breakdown',
        'Cut-off region',
        'Saturation',
      ],
      correctIndex: 1,
      explanation: 'Zener regulators maintain constant voltage in reverse breakdown.',
    },
    {
      id: 'q3',
      type: 'true_false',
      topic: 'Voltage regulation',
      question: 'Line regulation measures output change per input voltage change.',
      options: ['True', 'False'],
      correctIndex: 0,
      explanation: 'Line regulation is ΔVout / ΔVin.',
    },
  ];

  const result = calculateQuizScore(questions, {
    q1: 1,
    q2: 0,
    q3: 1,
  });

  assert.equal(result.score, 1);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.percentage, 33);
  assert.equal(result.topicBreakdown.length, 2);
  const diode = result.topicBreakdown.find(
    (t) => t.topic === 'Diode characteristics'
  );
  const reg = result.topicBreakdown.find(
    (t) => t.topic === 'Voltage regulation'
  );
  assert.equal(diode?.percentage, 100);
  assert.equal(reg?.percentage, 0);
});

test('analyzeWeaknesses distinguishes limited evidence from established learning gaps', () => {
  const attempts: QuizAttempt[] = [
    {
      id: 'a1',
      userId: 'u1',
      quizId: 'qz1',
      quizTitle: 'Analog Circuits Check',
      subjectId: 's1',
      subjectName: 'Analog Electronic Circuits',
      topic: 'Mixed',
      score: 5,
      totalQuestions: 9,
      percentage: 56,
      answers: [],
      topicBreakdown: [
        { topic: 'Diode characteristics', correct: 4, total: 4, percentage: 100 },
        { topic: 'Voltage regulation', correct: 1, total: 4, percentage: 25 },
        { topic: 'Clipper circuits', correct: 0, total: 1, percentage: 0 },
      ],
      completedAt: '2026-12-01T10:00:00Z',
    },
  ];

  const analysis = analyzeWeaknesses(attempts);

  assert.equal(analysis.establishedGaps.length, 1);
  assert.equal(analysis.establishedGaps[0].topic, 'Voltage regulation');

  // 1 wrong question out of 1 must be classified as limited_evidence, NOT established_gap
  assert.equal(analysis.limitedEvidence.length, 1);
  assert.equal(analysis.limitedEvidence[0].topic, 'Clipper circuits');

  assert.equal(analysis.strongTopics.length, 1);
  assert.equal(analysis.strongTopics[0].topic, 'Diode characteristics');
  assert.match(analysis.summaryRecommendation, /Voltage regulation/);
});

test('computeSpacedRepetitionNext schedules increasing intervals and resets on needs_revision', () => {
  const now = new Date('2026-12-04T00:00:00Z');
  const firstKnown = computeSpacedRepetitionNext(
    { repetitions: 0, intervalDays: 0, masteryStatus: 'new' },
    'known',
    now
  );
  assert.equal(firstKnown.repetitions, 1);
  assert.equal(firstKnown.intervalDays, 1);
  assert.equal(firstKnown.masteryStatus, 'known');

  const secondKnown = computeSpacedRepetitionNext(firstKnown, 'known', now);
  assert.equal(secondKnown.repetitions, 2);
  assert.equal(secondKnown.intervalDays, 3);

  const reset = computeSpacedRepetitionNext(secondKnown, 'needs_revision', now);
  assert.equal(reset.repetitions, 0);
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.masteryStatus, 'needs_revision');
});

test('computeDashboardMetrics calculates study hours, streak, and improvement insight from real data', () => {
  const refDate = new Date('2026-12-04T12:00:00Z');
  const subjects: Subject[] = [
    {
      id: 'sub1',
      userId: 'u1',
      subjectName: 'Physics',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const materials: StudyMaterial[] = [];
  const attempts: QuizAttempt[] = [
    {
      id: 'a1',
      userId: 'u1',
      quizId: 'q1',
      quizTitle: 'Quiz 1',
      subjectId: 'sub1',
      subjectName: 'Physics',
      topic: 'Kinematics',
      score: 7,
      totalQuestions: 10,
      percentage: 70,
      answers: [],
      topicBreakdown: [],
      completedAt: '2026-12-02T10:00:00Z',
    },
    {
      id: 'a2',
      userId: 'u1',
      quizId: 'q2',
      quizTitle: 'Quiz 2',
      subjectId: 'sub1',
      subjectName: 'Physics',
      topic: 'Dynamics',
      score: 17,
      totalQuestions: 20,
      percentage: 85,
      answers: [],
      topicBreakdown: [],
      completedAt: '2026-12-04T10:00:00Z',
    },
  ];
  const flashcards: Flashcard[] = [];
  const sessions: StudySession[] = [
    {
      id: 'st1',
      userId: 'u1',
      subjectId: 'sub1',
      subjectName: 'Physics',
      topic: 'Kinematics',
      scheduledDate: '2026-12-03',
      scheduledTime: '09:00',
      durationMinutes: 60,
      status: 'completed',
      source: 'manual',
      createdAt: '2026-12-03T08:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
    },
    {
      id: 'st2',
      userId: 'u1',
      subjectId: 'sub1',
      subjectName: 'Physics',
      topic: 'Dynamics',
      scheduledDate: '2026-12-04',
      scheduledTime: '09:00',
      durationMinutes: 90,
      status: 'completed',
      source: 'ai',
      createdAt: '2026-12-04T08:00:00Z',
      updatedAt: '2026-12-04T10:30:00Z',
    },
  ];

  const metrics = computeDashboardMetrics(
    subjects,
    materials,
    attempts,
    flashcards,
    sessions,
    refDate
  );

  assert.equal(metrics.totalStudyHours, 2.5);
  assert.equal(metrics.studyStreak, 2);
  assert.equal(metrics.quizzesCompleted, 2);
  assert.equal(metrics.averageQuizScore, 78);
  assert.equal(
    metrics.scoreImprovementInsight,
    'You improved your Physics quiz score by 15% compared with your previous attempt.'
  );
});
