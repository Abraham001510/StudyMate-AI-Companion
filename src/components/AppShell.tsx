import React, { useState } from 'react';
import {
  BookOpen,
  BrainCircuit,
  CalendarDays,
  CheckSquare,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LineChart,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export type NavSection =
  | 'dashboard'
  | 'tutor'
  | 'materials'
  | 'notes'
  | 'quizzes'
  | 'flashcards'
  | 'planner'
  | 'progress'
  | 'settings';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tutor', label: 'AI Study Tutor', icon: BrainCircuit },
  { id: 'materials', label: 'My Study Materials', icon: BookOpen },
  { id: 'notes', label: 'Smart Notes', icon: FileText },
  { id: 'quizzes', label: 'Practice Quizzes', icon: CheckSquare },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'planner', label: 'Study Planner', icon: CalendarDays },
  { id: 'progress', label: 'My Progress', icon: LineChart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  activeSection,
  onNavigate,
  children,
}: AppShellProps) {
  const { workspace, authMode, aiConfigured, logout } = useWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const profile = workspace.profile;
  const activeItem = NAV_ITEMS.find((i) => i.id === activeSection) || NAV_ITEMS[0];

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="h-5 w-5 text-[#4338CA]" aria-hidden="true" />
            <span className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
              StudyMate AI
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Workspace Navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-[#4338CA]'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#4338CA]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/avatar_student_default_1796387024634.jpg"
            alt={profile?.fullName || 'Student profile'}
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-full border border-slate-200 object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#0F172A]">
              {profile?.fullName || 'Student'}
            </p>
            <p className="truncate text-xs text-[#64748B]">
              {profile?.educationLevel || 'Learner'}
              {authMode === 'demo' ? ' · Demo' : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur-xs sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-[#0F172A] sm:text-lg">
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#64748B] sm:inline">
              {workspace.subjects.length} subject
              {workspace.subjects.length === 1 ? '' : 's'} ·{' '}
              {workspace.materials.length} material
              {workspace.materials.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap shrink-0"
            >
              Ask AI Tutor
            </button>
          </div>
        </header>

        {aiConfigured === false && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-8">
            <strong>AI setup notice:</strong> No Gemini API key is configured on
            the server yet. Add <code>GEMINI_API_KEY</code> in Settings &gt;
            Secrets to activate live AI tutoring, note generation, and quiz
            creation.
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
