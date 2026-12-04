import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ChatMessage,
  Flashcard,
  Quiz,
  QuizAttempt,
  SmartNote,
  StudyMaterial,
  StudySession,
  Subject,
  UserProfile,
  WorkspaceData,
} from '../types/study';

function toIso(value: unknown, fallback = new Date().toISOString()): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

export async function loadFirestoreWorkspace(
  uid: string
): Promise<WorkspaceData> {
  const userPath = `users/${uid}`;
  let profile: UserProfile | null = null;

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      const data = profileSnap.data();
      profile = {
        uid: data.uid,
        fullName: data.fullName,
        email: data.email,
        educationLevel: data.educationLevel,
        institution: data.institution || '',
        department: data.department || '',
        subjects: Array.isArray(data.subjects) ? data.subjects : [],
        learningGoals: data.learningGoals || '',
        preferredStudyDuration: Number(data.preferredStudyDuration ?? 60),
        preferredLearningStyle:
          data.preferredLearningStyle || 'Step-by-Step Worked Examples',
        onboardingCompleted: Boolean(data.onboardingCompleted),
        studyStreak: Number(data.studyStreak ?? 0),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!profile) {
    return {
      profile: null,
      subjects: [],
      materials: [],
      notes: [],
      quizzes: [],
      quizAttempts: [],
      flashcards: [],
      studySessions: [],
      chatMessages: [],
    };
  }

  const fetchCollection = async <T>(
    sub: string,
    orderField = 'createdAt'
  ): Promise<T[]> => {
    const colPath = `users/${uid}/${sub}`;
    try {
      const q = query(
        collection(db, 'users', uid, sub),
        where('userId', '==', uid),
        orderBy(orderField, 'asc')
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as T[];
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  };

  const [
    rawSubjects,
    rawMaterials,
    rawNotes,
    rawQuizzes,
    rawAttempts,
    rawFlashcards,
    rawSessions,
    rawMessages,
  ] = await Promise.all([
    fetchCollection<Subject & { createdAt: unknown }>('subjects'),
    fetchCollection<StudyMaterial & { createdAt: unknown; updatedAt: unknown }>(
      'materials'
    ),
    fetchCollection<SmartNote & { createdAt: unknown; updatedAt: unknown }>(
      'notes'
    ),
    fetchCollection<Quiz & { createdAt: unknown }>('quizzes'),
    fetchCollection<QuizAttempt & { completedAt: unknown }>(
      'quizAttempts',
      'completedAt'
    ),
    fetchCollection<Flashcard & { createdAt: unknown; updatedAt: unknown }>(
      'flashcards'
    ),
    fetchCollection<StudySession & { createdAt: unknown; updatedAt: unknown }>(
      'studySessions'
    ),
    fetchCollection<ChatMessage & { createdAt: unknown }>('chatMessages'),
  ]);

  return {
    profile,
    subjects: rawSubjects.map((s) => ({
      ...s,
      createdAt: toIso(s.createdAt),
    })),
    materials: rawMaterials.map((m) => ({
      ...m,
      createdAt: toIso(m.createdAt),
      updatedAt: toIso(m.updatedAt),
    })),
    notes: rawNotes.map((n) => ({
      ...n,
      createdAt: toIso(n.createdAt),
      updatedAt: toIso(n.updatedAt),
    })),
    quizzes: rawQuizzes.map((q) => ({
      ...q,
      createdAt: toIso(q.createdAt),
    })),
    quizAttempts: rawAttempts.map((a) => ({
      ...a,
      completedAt: toIso(a.completedAt),
    })),
    flashcards: rawFlashcards.map((f) => ({
      ...f,
      createdAt: toIso(f.createdAt),
      updatedAt: toIso(f.updatedAt),
    })),
    studySessions: rawSessions.map((s) => ({
      ...s,
      createdAt: toIso(s.createdAt),
      updatedAt: toIso(s.updatedAt),
    })),
    chatMessages: rawMessages.map((m) => ({
      ...m,
      createdAt: toIso(m.createdAt),
    })),
  };
}

export async function saveFirestoreProfile(
  uid: string,
  profile: UserProfile,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload = {
      uid,
      fullName: profile.fullName.slice(0, 120),
      email: profile.email.slice(0, 254),
      educationLevel: profile.educationLevel,
      institution: (profile.institution || '').slice(0, 160),
      department: (profile.department || '').slice(0, 160),
      subjects: (profile.subjects || []).slice(0, 25),
      learningGoals: (profile.learningGoals || '').slice(0, 1000),
      preferredStudyDuration: Math.max(
        10,
        Math.min(720, Number(profile.preferredStudyDuration || 60))
      ),
      preferredLearningStyle: profile.preferredLearningStyle,
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      studyStreak: Math.max(0, Number(profile.studyStreak || 0)),
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    };
    if (isNew) {
      await setDoc(doc(db, 'users', uid), payload);
    } else {
      await updateDoc(doc(db, 'users', uid), payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function saveFirestoreSubject(
  uid: string,
  subject: Subject,
  isNew = true
): Promise<void> {
  const path = `users/${uid}/subjects/${subject.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'subjects', subject.id), {
        userId: uid,
        subjectName: subject.subjectName.slice(0, 120),
        description: (subject.description || '').slice(0, 500),
        examDate: (subject.examDate || '').slice(0, 32),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'subjects', subject.id), {
        subjectName: subject.subjectName.slice(0, 120),
        description: (subject.description || '').slice(0, 500),
        examDate: (subject.examDate || '').slice(0, 32),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteFirestoreDoc(
  uid: string,
  subcollection: string,
  id: string
): Promise<void> {
  const path = `users/${uid}/${subcollection}/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, subcollection, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFirestoreMaterial(
  uid: string,
  material: StudyMaterial,
  isNew = true
): Promise<void> {
  const path = `users/${uid}/materials/${material.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'materials', material.id), {
        userId: uid,
        subjectId: material.subjectId,
        subjectName: material.subjectName.slice(0, 120),
        title: material.title.slice(0, 200),
        fileName: material.fileName.slice(0, 255),
        fileType: material.fileType.slice(0, 32),
        fileSize: material.fileSize,
        processingStatus: material.processingStatus,
        extractedText: material.extractedText.slice(0, 250000),
        summary: (material.summary || '').slice(0, 25000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'materials', material.id), {
        title: material.title.slice(0, 200),
        subjectId: material.subjectId,
        subjectName: material.subjectName.slice(0, 120),
        processingStatus: material.processingStatus,
        extractedText: material.extractedText.slice(0, 250000),
        summary: (material.summary || '').slice(0, 25000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function saveFirestoreNote(
  uid: string,
  note: SmartNote,
  isNew = true
): Promise<void> {
  const path = `users/${uid}/notes/${note.id}`;
  try {
    const payload = {
      userId: uid,
      subjectId: note.subjectId,
      subjectName: note.subjectName.slice(0, 120),
      ...(note.sourceMaterialId
        ? { sourceMaterialId: note.sourceMaterialId.slice(0, 128) }
        : {}),
      title: note.title.slice(0, 200),
      overview: note.overview.slice(0, 10000),
      keyConcepts: (note.keyConcepts || []).slice(0, 50),
      definitions: (note.definitions || []).slice(0, 50),
      formulas: (note.formulas || []).slice(0, 50),
      practicalExamples: (note.practicalExamples || []).slice(0, 30),
      importantPoints: (note.importantPoints || []).slice(0, 40),
      revisionSummary: note.revisionSummary.slice(0, 10000),
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    };
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'notes', note.id), payload);
    } else {
      const { userId: _u, sourceMaterialId: _s, ...updatePayload } = payload;
      await updateDoc(doc(db, 'users', uid, 'notes', note.id), updatePayload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function saveFirestoreQuiz(uid: string, quiz: Quiz): Promise<void> {
  const path = `users/${uid}/quizzes/${quiz.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'quizzes', quiz.id), {
      userId: uid,
      subjectId: quiz.subjectId,
      subjectName: quiz.subjectName.slice(0, 120),
      title: quiz.title.slice(0, 200),
      topic: quiz.topic.slice(0, 200),
      difficulty: quiz.difficulty,
      mode: quiz.mode,
      timeLimitMinutes: quiz.timeLimitMinutes,
      questions: quiz.questions.slice(0, 30),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveFirestoreQuizAttempt(
  uid: string,
  attempt: QuizAttempt
): Promise<void> {
  const path = `users/${uid}/quizAttempts/${attempt.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'quizAttempts', attempt.id), {
      userId: uid,
      quizId: attempt.quizId,
      quizTitle: attempt.quizTitle.slice(0, 200),
      subjectId: attempt.subjectId,
      subjectName: attempt.subjectName.slice(0, 120),
      topic: attempt.topic.slice(0, 200),
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      percentage: attempt.percentage,
      answers: attempt.answers.slice(0, 30),
      topicBreakdown: (attempt.topicBreakdown || []).slice(0, 30),
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveFirestoreFlashcard(
  uid: string,
  card: Flashcard,
  isNew = true
): Promise<void> {
  const path = `users/${uid}/flashcards/${card.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'flashcards', card.id), {
        userId: uid,
        subjectId: card.subjectId,
        subjectName: card.subjectName.slice(0, 120),
        topic: card.topic.slice(0, 200),
        question: card.question.slice(0, 2000),
        answer: card.answer.slice(0, 4000),
        masteryStatus: card.masteryStatus,
        repetitions: card.repetitions,
        intervalDays: card.intervalDays,
        nextReviewAt: card.nextReviewAt.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'flashcards', card.id), {
        question: card.question.slice(0, 2000),
        answer: card.answer.slice(0, 4000),
        masteryStatus: card.masteryStatus,
        repetitions: card.repetitions,
        intervalDays: card.intervalDays,
        nextReviewAt: card.nextReviewAt.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function saveFirestoreStudySession(
  uid: string,
  session: StudySession,
  isNew = true
): Promise<void> {
  const path = `users/${uid}/studySessions/${session.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'studySessions', session.id), {
        userId: uid,
        subjectId: session.subjectId,
        subjectName: session.subjectName.slice(0, 120),
        topic: session.topic.slice(0, 200),
        scheduledDate: session.scheduledDate.slice(0, 32),
        scheduledTime: session.scheduledTime.slice(0, 16),
        durationMinutes: session.durationMinutes,
        status: session.status,
        source: session.source,
        notes: (session.notes || '').slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'studySessions', session.id), {
        subjectId: session.subjectId,
        subjectName: session.subjectName.slice(0, 120),
        topic: session.topic.slice(0, 200),
        scheduledDate: session.scheduledDate.slice(0, 32),
        scheduledTime: session.scheduledTime.slice(0, 16),
        durationMinutes: session.durationMinutes,
        status: session.status,
        notes: (session.notes || '').slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function saveFirestoreChatMessage(
  uid: string,
  msg: ChatMessage
): Promise<void> {
  const path = `users/${uid}/chatMessages/${msg.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'chatMessages', msg.id), {
      userId: uid,
      role: msg.role,
      content: msg.content.slice(0, 40000),
      ...(msg.subjectId ? { subjectId: msg.subjectId.slice(0, 128) } : {}),
      ...(msg.subjectName
        ? { subjectName: msg.subjectName.slice(0, 120) }
        : {}),
      ...(msg.materialId ? { materialId: msg.materialId.slice(0, 128) } : {}),
      ...(msg.materialTitle
        ? { materialTitle: msg.materialTitle.slice(0, 200) }
        : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
