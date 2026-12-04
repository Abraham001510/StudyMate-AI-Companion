import React, { useState } from 'react';
import { CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { AppShell, type NavSection } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { LandingPage } from './components/LandingPage';
import { MaterialsView } from './components/MaterialsView';
import { NotesView } from './components/NotesView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PlannerView } from './components/PlannerView';
import { ProgressView } from './components/ProgressView';
import { QuizzesView } from './components/QuizzesView';
import { SettingsView } from './components/SettingsView';
import { TutorView } from './components/TutorView';
import {
  useWorkspace,
  WorkspaceProvider,
} from './context/WorkspaceContext';

function ToastStack() {
  const { toasts, dismissToast } = useWorkspace();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-30 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#0F172A] shadow-lg"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
          ) : toast.type === 'error' ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
          )}
          <span className="flex-1 text-xs leading-relaxed">{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(toast.id)}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function StudyMateRouter() {
  const { authMode, loadingAuth, workspace, enterDemoMode } = useWorkspace();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'signup' | 'login'>('signup');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex items-center gap-3 text-sm font-medium text-[#64748B]">
          <Loader2 className="h-5 w-5 animate-spin text-[#4338CA]" />
          <span>Loading StudyMate AI...</span>
        </div>
      </div>
    );
  }

  if (authMode === 'none') {
    return (
      <>
        <LandingPage
          onOpenAuth={(tab) => {
            setAuthTab(tab);
            setAuthModalOpen(true);
          }}
          onStartDemo={() => enterDemoMode()}
        />
        <AuthModal
          open={authModalOpen}
          initialTab={authTab}
          onClose={() => setAuthModalOpen(false)}
        />
      </>
    );
  }

  if (!workspace.profile?.onboardingCompleted) {
    return <OnboardingFlow />;
  }

  return (
    <AppShell activeSection={activeSection} onNavigate={setActiveSection}>
      {activeSection === 'dashboard' && (
        <DashboardView onNavigate={setActiveSection} />
      )}
      {activeSection === 'tutor' && <TutorView />}
      {activeSection === 'materials' && (
        <MaterialsView onNavigate={setActiveSection} />
      )}
      {activeSection === 'notes' && <NotesView />}
      {activeSection === 'quizzes' && (
        <QuizzesView onNavigate={setActiveSection} />
      )}
      {activeSection === 'flashcards' && <FlashcardsView />}
      {activeSection === 'planner' && <PlannerView />}
      {activeSection === 'progress' && (
        <ProgressView onNavigate={setActiveSection} />
      )}
      {activeSection === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <StudyMateRouter />
      <ToastStack />
    </WorkspaceProvider>
  );
}
