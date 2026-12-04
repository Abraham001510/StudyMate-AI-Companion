export type EducationLevel =
  | 'Secondary School'
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Exam Prep'
  | 'Independent Learner';

export type LearningStyle =
  | 'Visual & Diagrams'
  | 'Step-by-Step Worked Examples'
  | 'Practice & Active Recall'
  | 'Concise Summaries';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  educationLevel: EducationLevel;
  institution?: string;
  department?: string;
  subjects: string[];
  learningGoals: string;
  preferredStudyDuration: number; // minutes per day
  preferredLearningStyle: LearningStyle;
  onboardingCompleted: boolean;
  studyStreak: number;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  subjectName: string;
  description?: string;
  examDate?: string;
  createdAt: string;
}

export interface StudyMaterial {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  title: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  processingStatus: 'processing' | 'ready' | 'error';
  extractedText: string;
  summary?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteDefinition {
  term: string;
  definition: string;
}

export interface NoteFormula {
  name: string;
  expression: string;
  usage?: string;
}

export interface SmartNote {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  sourceMaterialId?: string;
  title: string;
  overview: string;
  keyConcepts: string[];
  definitions: NoteDefinition[];
  formulas: NoteFormula[];
  practicalExamples: string[];
  importantPoints: string[];
  revisionSummary: string;
  createdAt: string;
  updatedAt: string;
}

export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Mixed';
export type QuizQuestionType = 'multiple_choice' | 'true_false';
export type QuizMode = 'exam' | 'practice';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  title: string;
  topic: string;
  difficulty: QuizDifficulty;
  mode: QuizMode;
  timeLimitMinutes: number;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAnswerRecord {
  questionId: string;
  topic: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
}

export interface TopicScoreBreakdown {
  topic: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  answers: QuizAnswerRecord[];
  topicBreakdown: TopicScoreBreakdown[];
  completedAt: string;
}

export type FlashcardMastery = 'new' | 'needs_revision' | 'known';

export interface Flashcard {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  question: string;
  answer: string;
  masteryStatus: FlashcardMastery;
  repetitions: number;
  intervalDays: number;
  nextReviewAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:MM
  durationMinutes: number;
  status: 'planned' | 'completed';
  source: 'manual' | 'ai';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  subjectId?: string;
  subjectName?: string;
  materialId?: string;
  materialTitle?: string;
  createdAt: string;
}

export interface WorkspaceData {
  profile: UserProfile | null;
  subjects: Subject[];
  materials: StudyMaterial[];
  notes: SmartNote[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  flashcards: Flashcard[];
  studySessions: StudySession[];
  chatMessages: ChatMessage[];
}

export type WeaknessClassification =
  | 'established_gap'
  | 'needs_attention'
  | 'strong'
  | 'limited_evidence';

export interface TopicPerformanceInsight {
  subjectName: string;
  topic: string;
  questionsAnswered: number;
  correctAnswers: number;
  attemptsCount: number;
  accuracy: number;
  trend: 'improving' | 'declining' | 'stable';
  classification: WeaknessClassification;
  recommendation: string;
}

export interface WeaknessAnalysisResult {
  topics: TopicPerformanceInsight[];
  establishedGaps: TopicPerformanceInsight[];
  needsAttention: TopicPerformanceInsight[];
  limitedEvidence: TopicPerformanceInsight[];
  strongTopics: TopicPerformanceInsight[];
  summaryRecommendation: string;
}
