import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  deleteFirestoreDoc,
  loadFirestoreWorkspace,
  saveFirestoreChatMessage,
  saveFirestoreFlashcard,
  saveFirestoreMaterial,
  saveFirestoreNote,
  saveFirestoreProfile,
  saveFirestoreQuiz,
  saveFirestoreQuizAttempt,
  saveFirestoreStudySession,
  saveFirestoreSubject,
} from '../lib/firestoreStore';
import { createDemoWorkspace } from '../data/demoWorkspace';
import type {
  ChatMessage,
  EducationLevel,
  Flashcard,
  LearningStyle,
  Quiz,
  QuizAttempt,
  SmartNote,
  StudyMaterial,
  StudySession,
  Subject,
  UserProfile,
  WorkspaceData,
} from '../types/study';
import { computeSpacedRepetitionNext } from '../utils/studyAnalytics';

export type AuthMode = 'none' | 'firebase' | 'local' | 'demo';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface OnboardingPayload {
  fullName: string;
  educationLevel: EducationLevel;
  institution: string;
  department: string;
  subjects: string[];
  learningGoals: string;
  preferredStudyDuration: number;
  preferredLearningStyle: LearningStyle;
}

interface WorkspaceContextValue {
  authMode: AuthMode;
  loadingAuth: boolean;
  aiConfigured: boolean | null;
  workspace: WorkspaceData;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], text: string) => void;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  registerLocal: (fullName: string, email: string, password: string) => Promise<void>;
  loginLocal: (email: string, password: string) => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;

  // Onboarding & Profile
  completeOnboarding: (data: OnboardingPayload) => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;

  // Subjects
  addSubject: (subjectName: string, description?: string, examDate?: string) => Promise<Subject>;
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;

  // Study Materials
  addMaterial: (material: Omit<StudyMaterial, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<StudyMaterial>;
  updateMaterial: (id: string, updates: Partial<StudyMaterial>) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;

  // Smart Notes
  saveNote: (note: Omit<SmartNote, 'id' | 'userId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<SmartNote>;
  deleteNote: (id: string) => Promise<void>;

  // Quizzes & Attempts
  saveQuiz: (quiz: Omit<Quiz, 'id' | 'userId' | 'createdAt'>) => Promise<Quiz>;
  saveQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'userId' | 'completedAt'>) => Promise<QuizAttempt>;
  deleteQuiz: (id: string) => Promise<void>;

  // Flashcards
  addFlashcards: (cards: Array<Omit<Flashcard, 'id' | 'userId' | 'masteryStatus' | 'repetitions' | 'intervalDays' | 'nextReviewAt' | 'createdAt' | 'updatedAt'>>) => Promise<Flashcard[]>;
  reviewFlashcard: (id: string, outcome: 'known' | 'needs_revision') => Promise<void>;
  deleteFlashcard: (id: string) => Promise<void>;

  // Study Sessions
  addStudySessions: (sessions: Array<Omit<StudySession, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>) => Promise<StudySession[]>;
  updateStudySession: (id: string, updates: Partial<StudySession>) => Promise<void>;
  deleteStudySession: (id: string) => Promise<void>;

  // AI Tutor Chat
  appendChatMessages: (messages: Array<Omit<ChatMessage, 'id' | 'userId' | 'createdAt'>>) => Promise<void>;
  clearChatHistory: () => Promise<void>;
}

const emptyWorkspace: WorkspaceData = {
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

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${rand}`;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [authMode, setAuthMode] = useState<AuthMode>('none');
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [localToken, setLocalToken] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData>(emptyWorkspace);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-1), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Check server AI configuration on mount
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => setAiConfigured(Boolean(data.aiConfigured)))
      .catch(() => setAiConfigured(false));
  }, []);

  // Check ?autostart=1 or Firebase Auth state
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setWorkspace(createDemoWorkspace());
      setAuthMode('demo');
      setLoadingAuth(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setFirebaseUser(user);
        setAuthMode('firebase');
        try {
          const data = await loadFirestoreWorkspace(user.uid);
          if (!data.profile) {
            const now = new Date().toISOString();
            const initialProfile: UserProfile = {
              uid: user.uid,
              fullName: user.displayName || user.email?.split('@')[0] || 'Student',
              email: user.email || '',
              educationLevel: 'Undergraduate',
              institution: '',
              department: '',
              subjects: [],
              learningGoals: '',
              preferredStudyDuration: 60,
              preferredLearningStyle: 'Step-by-Step Worked Examples',
              onboardingCompleted: false,
              studyStreak: 0,
              createdAt: now,
              updatedAt: now,
            };
            await saveFirestoreProfile(user.uid, initialProfile, true);
            setWorkspace({ ...data, profile: initialProfile });
          } else {
            setWorkspace(data);
          }
        } catch (err) {
          console.error('Failed to load Firestore workspace:', err);
          notify(
            'error',
            'Could not load your synced cloud workspace. Please refresh.'
          );
        }
      } else {
        setFirebaseUser(null);
      }
      setLoadingAuth(false);
    });

    return () => unsubscribe();
  }, [notify]);

  const syncLocalWorkspace = useCallback(
    async (next: WorkspaceData) => {
      if (authMode !== 'local' || !localToken) return;
      try {
        await fetch('/api/workspace', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localToken}`,
          },
          body: JSON.stringify(next),
        });
      } catch (err) {
        console.error('Failed to persist local workspace:', err);
      }
    },
    [authMode, localToken]
  );

  const commitWorkspace = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        void syncLocalWorkspace(next);
        return next;
      });
    },
    [syncLocalWorkspace]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      notify('success', 'Signed in with Google.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      notify('error', message);
      throw err;
    }
  }, [notify]);

  const registerLocal = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }
      const wsRes = await fetch('/api/workspace', {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      if (wsRes.ok) {
        setWorkspace(await wsRes.json());
      }
      setLocalToken(data.token);
      setAuthMode('local');
      notify('success', 'Account created! Let’s personalize your study setup.');
    },
    [notify]
  );

  const loginLocal = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed.');
      }
      const wsRes = await fetch('/api/workspace', {
        headers: { Authorization: `Bearer ${data.token}` },
      });
      if (wsRes.ok) {
        setWorkspace(await wsRes.json());
      }
      setLocalToken(data.token);
      setAuthMode('local');
      notify('success', `Welcome back, ${data.user.fullName}!`);
    },
    [notify]
  );

  const enterDemoMode = useCallback(() => {
    setWorkspace(createDemoWorkspace());
    setAuthMode('demo');
    notify('info', 'Loaded interactive sample student workspace.');
  }, [notify]);

  const logout = useCallback(async () => {
    if (authMode === 'firebase') {
      await signOut(auth);
    }
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('autostart')
    ) {
      const url = new URL(window.location.href);
      url.searchParams.delete('autostart');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
    setLocalToken(null);
    setAuthMode('none');
    setWorkspace(emptyWorkspace);
    notify('info', 'Signed out.');
  }, [authMode, notify]);

  const uid = workspace.profile?.uid || firebaseUser?.uid || 'demo-student';

  const completeOnboarding = useCallback(
    async (data: OnboardingPayload) => {
      const now = new Date().toISOString();
      const baseProfile = workspace.profile || {
        uid,
        fullName: data.fullName,
        email: firebaseUser?.email || '',
        educationLevel: data.educationLevel,
        institution: '',
        department: '',
        subjects: [],
        learningGoals: '',
        preferredStudyDuration: 60,
        preferredLearningStyle: 'Step-by-Step Worked Examples' as LearningStyle,
        onboardingCompleted: false,
        studyStreak: 0,
        createdAt: now,
        updatedAt: now,
      };

      const updatedProfile: UserProfile = {
        ...baseProfile,
        fullName: data.fullName.trim(),
        educationLevel: data.educationLevel,
        institution: data.institution.trim(),
        department: data.department.trim(),
        subjects: data.subjects,
        learningGoals: data.learningGoals.trim(),
        preferredStudyDuration: data.preferredStudyDuration,
        preferredLearningStyle: data.preferredLearningStyle,
        onboardingCompleted: true,
        updatedAt: now,
      };

      const existingNames = new Set(
        workspace.subjects.map((s) => s.subjectName.toLowerCase())
      );
      const newSubjects: Subject[] = data.subjects
        .filter((name) => name.trim() && !existingNames.has(name.toLowerCase()))
        .map((name) => ({
          id: makeId('sub'),
          userId: uid,
          subjectName: name.trim(),
          description: '',
          examDate: '',
          createdAt: now,
        }));

      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreProfile(firebaseUser.uid, updatedProfile, false);
        for (const sub of newSubjects) {
          await saveFirestoreSubject(firebaseUser.uid, sub, true);
        }
      }

      commitWorkspace((prev) => ({
        ...prev,
        profile: updatedProfile,
        subjects: [...prev.subjects, ...newSubjects],
      }));
      notify('success', 'Your StudyMate AI workspace is ready.');
    },
    [authMode, commitWorkspace, firebaseUser, notify, uid, workspace.profile, workspace.subjects]
  );

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!workspace.profile) return;
      const updated: UserProfile = {
        ...workspace.profile,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreProfile(firebaseUser.uid, updated, false);
      }
      commitWorkspace((prev) => ({ ...prev, profile: updated }));
      notify('success', 'Profile settings saved.');
    },
    [authMode, commitWorkspace, firebaseUser, notify, workspace.profile]
  );

  const addSubject = useCallback(
    async (subjectName: string, description = '', examDate = '') => {
      const sub: Subject = {
        id: makeId('sub'),
        userId: uid,
        subjectName: subjectName.trim(),
        description: description.trim(),
        examDate,
        createdAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreSubject(firebaseUser.uid, sub, true);
      }
      commitWorkspace((prev) => ({
        ...prev,
        subjects: [...prev.subjects, sub],
      }));
      return sub;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const updateSubject = useCallback(
    async (id: string, updates: Partial<Subject>) => {
      const existing = workspace.subjects.find((s) => s.id === id);
      if (!existing) return;
      const updated = { ...existing, ...updates };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreSubject(firebaseUser.uid, updated, false);
      }
      commitWorkspace((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) => (s.id === id ? updated : s)),
      }));
    },
    [authMode, commitWorkspace, firebaseUser, workspace.subjects]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'subjects', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const addMaterial = useCallback(
    async (
      material: Omit<StudyMaterial, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
    ) => {
      const now = new Date().toISOString();
      const created: StudyMaterial = {
        ...material,
        id: makeId('mat'),
        userId: uid,
        createdAt: now,
        updatedAt: now,
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreMaterial(firebaseUser.uid, created, true);
      }
      commitWorkspace((prev) => ({
        ...prev,
        materials: [created, ...prev.materials],
      }));
      return created;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const updateMaterial = useCallback(
    async (id: string, updates: Partial<StudyMaterial>) => {
      const existing = workspace.materials.find((m) => m.id === id);
      if (!existing) return;
      const updated: StudyMaterial = {
        ...existing,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreMaterial(firebaseUser.uid, updated, false);
      }
      commitWorkspace((prev) => ({
        ...prev,
        materials: prev.materials.map((m) => (m.id === id ? updated : m)),
      }));
    },
    [authMode, commitWorkspace, firebaseUser, workspace.materials]
  );

  const deleteMaterial = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'materials', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        materials: prev.materials.filter((m) => m.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const saveNote = useCallback(
    async (
      note: Omit<SmartNote, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      const now = new Date().toISOString();
      const existing = existingId
        ? workspace.notes.find((n) => n.id === existingId)
        : undefined;
      const nextNote: SmartNote = existing
        ? { ...existing, ...note, updatedAt: now }
        : {
            ...note,
            id: makeId('note'),
            userId: uid,
            createdAt: now,
            updatedAt: now,
          };

      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreNote(firebaseUser.uid, nextNote, !existing);
      }
      commitWorkspace((prev) => ({
        ...prev,
        notes: existing
          ? prev.notes.map((n) => (n.id === existing.id ? nextNote : n))
          : [nextNote, ...prev.notes],
      }));
      return nextNote;
    },
    [authMode, commitWorkspace, firebaseUser, uid, workspace.notes]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'notes', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const saveQuiz = useCallback(
    async (quiz: Omit<Quiz, 'id' | 'userId' | 'createdAt'>) => {
      const created: Quiz = {
        ...quiz,
        id: makeId('quiz'),
        userId: uid,
        createdAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreQuiz(firebaseUser.uid, created);
      }
      commitWorkspace((prev) => ({
        ...prev,
        quizzes: [created, ...prev.quizzes],
      }));
      return created;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const saveQuizAttempt = useCallback(
    async (attempt: Omit<QuizAttempt, 'id' | 'userId' | 'completedAt'>) => {
      const created: QuizAttempt = {
        ...attempt,
        id: makeId('att'),
        userId: uid,
        completedAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreQuizAttempt(firebaseUser.uid, created);
      }
      commitWorkspace((prev) => ({
        ...prev,
        quizAttempts: [...prev.quizAttempts, created],
      }));
      return created;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const deleteQuiz = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'quizzes', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        quizzes: prev.quizzes.filter((q) => q.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const addFlashcards = useCallback(
    async (
      cards: Array<
        Omit<
          Flashcard,
          | 'id'
          | 'userId'
          | 'masteryStatus'
          | 'repetitions'
          | 'intervalDays'
          | 'nextReviewAt'
          | 'createdAt'
          | 'updatedAt'
        >
      >
    ) => {
      const now = new Date().toISOString();
      const createdCards: Flashcard[] = cards.map((c) => ({
        ...c,
        id: makeId('fc'),
        userId: uid,
        masteryStatus: 'new',
        repetitions: 0,
        intervalDays: 0,
        nextReviewAt: now,
        createdAt: now,
        updatedAt: now,
      }));
      if (authMode === 'firebase' && firebaseUser) {
        for (const card of createdCards) {
          await saveFirestoreFlashcard(firebaseUser.uid, card, true);
        }
      }
      commitWorkspace((prev) => ({
        ...prev,
        flashcards: [...createdCards, ...prev.flashcards],
      }));
      return createdCards;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const reviewFlashcard = useCallback(
    async (id: string, outcome: 'known' | 'needs_revision') => {
      const existing = workspace.flashcards.find((f) => f.id === id);
      if (!existing) return;
      const next = computeSpacedRepetitionNext(existing, outcome);
      const updated: Flashcard = {
        ...existing,
        ...next,
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreFlashcard(firebaseUser.uid, updated, false);
      }
      commitWorkspace((prev) => ({
        ...prev,
        flashcards: prev.flashcards.map((f) => (f.id === id ? updated : f)),
      }));
    },
    [authMode, commitWorkspace, firebaseUser, workspace.flashcards]
  );

  const deleteFlashcard = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'flashcards', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        flashcards: prev.flashcards.filter((f) => f.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const addStudySessions = useCallback(
    async (
      sessions: Array<
        Omit<StudySession, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
      >
    ) => {
      const now = new Date().toISOString();
      const created: StudySession[] = sessions.map((s) => ({
        ...s,
        id: makeId('ses'),
        userId: uid,
        createdAt: now,
        updatedAt: now,
      }));
      if (authMode === 'firebase' && firebaseUser) {
        for (const ses of created) {
          await saveFirestoreStudySession(firebaseUser.uid, ses, true);
        }
      }
      commitWorkspace((prev) => ({
        ...prev,
        studySessions: [...prev.studySessions, ...created],
      }));
      return created;
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const updateStudySession = useCallback(
    async (id: string, updates: Partial<StudySession>) => {
      const existing = workspace.studySessions.find((s) => s.id === id);
      if (!existing) return;
      const updated: StudySession = {
        ...existing,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      if (authMode === 'firebase' && firebaseUser) {
        await saveFirestoreStudySession(firebaseUser.uid, updated, false);
      }
      commitWorkspace((prev) => ({
        ...prev,
        studySessions: prev.studySessions.map((s) =>
          s.id === id ? updated : s
        ),
      }));
    },
    [authMode, commitWorkspace, firebaseUser, workspace.studySessions]
  );

  const deleteStudySession = useCallback(
    async (id: string) => {
      if (authMode === 'firebase' && firebaseUser) {
        await deleteFirestoreDoc(firebaseUser.uid, 'studySessions', id);
      }
      commitWorkspace((prev) => ({
        ...prev,
        studySessions: prev.studySessions.filter((s) => s.id !== id),
      }));
    },
    [authMode, commitWorkspace, firebaseUser]
  );

  const appendChatMessages = useCallback(
    async (
      messages: Array<Omit<ChatMessage, 'id' | 'userId' | 'createdAt'>>
    ) => {
      const now = new Date().toISOString();
      const created: ChatMessage[] = messages.map((m, idx) => ({
        ...m,
        id: makeId(`msg${idx}`),
        userId: uid,
        createdAt: now,
      }));
      if (authMode === 'firebase' && firebaseUser) {
        for (const msg of created) {
          await saveFirestoreChatMessage(firebaseUser.uid, msg);
        }
      }
      commitWorkspace((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, ...created],
      }));
    },
    [authMode, commitWorkspace, firebaseUser, uid]
  );

  const clearChatHistory = useCallback(async () => {
    if (authMode === 'firebase' && firebaseUser) {
      for (const msg of workspace.chatMessages) {
        await deleteFirestoreDoc(firebaseUser.uid, 'chatMessages', msg.id);
      }
    }
    commitWorkspace((prev) => ({ ...prev, chatMessages: [] }));
    notify('info', 'Tutor conversation cleared.');
  }, [authMode, commitWorkspace, firebaseUser, notify, workspace.chatMessages]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      authMode,
      loadingAuth,
      aiConfigured,
      workspace,
      toasts,
      dismissToast,
      notify,
      signInWithGoogle,
      registerLocal,
      loginLocal,
      enterDemoMode,
      logout,
      completeOnboarding,
      updateProfile,
      addSubject,
      updateSubject,
      deleteSubject,
      addMaterial,
      updateMaterial,
      deleteMaterial,
      saveNote,
      deleteNote,
      saveQuiz,
      saveQuizAttempt,
      deleteQuiz,
      addFlashcards,
      reviewFlashcard,
      deleteFlashcard,
      addStudySessions,
      updateStudySession,
      deleteStudySession,
      appendChatMessages,
      clearChatHistory,
    }),
    [
      authMode,
      loadingAuth,
      aiConfigured,
      workspace,
      toasts,
      dismissToast,
      notify,
      signInWithGoogle,
      registerLocal,
      loginLocal,
      enterDemoMode,
      logout,
      completeOnboarding,
      updateProfile,
      addSubject,
      updateSubject,
      deleteSubject,
      addMaterial,
      updateMaterial,
      deleteMaterial,
      saveNote,
      deleteNote,
      saveQuiz,
      saveQuizAttempt,
      deleteQuiz,
      addFlashcards,
      reviewFlashcard,
      deleteFlashcard,
      addStudySessions,
      updateStudySession,
      deleteStudySession,
      appendChatMessages,
      clearChatHistory,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
