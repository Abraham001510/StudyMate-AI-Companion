import React, { useState } from 'react';
import { GraduationCap, Loader2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

interface AuthModalProps {
  open: boolean;
  initialTab: 'signup' | 'login' | 'forgot';
  onClose: () => void;
}

export function AuthModal({ open, initialTab, onClose }: AuthModalProps) {
  const { signInWithGoogle, registerLocal, loginLocal, enterDemoMode } =
    useWorkspace();
  const [tab, setTab] = useState<'signup' | 'login' | 'forgot'>(initialTab);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  React.useEffect(() => {
    setTab(initialTab);
    setError(null);
    setInfoMessage(null);
  }, [initialTab, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (tab === 'forgot') {
      if (!email.trim()) {
        setError('Please enter your account email address.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not process request.');
        setInfoMessage(data.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Request failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (tab === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'signup') {
        await registerLocal(fullName.trim(), email.trim(), password);
      } else {
        await loginLocal(email.trim(), password);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed. Try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#4338CA]" aria-hidden="true" />
            <span className="text-base font-bold text-[#0F172A]">
              StudyMate AI
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2
          id="auth-modal-title"
          className="mt-5 text-2xl font-bold text-[#0F172A]"
        >
          {tab === 'signup'
            ? 'Create your student account'
            : tab === 'login'
              ? 'Welcome back'
              : 'Reset your password'}
        </h2>
        <p className="mt-1.5 text-sm text-[#64748B]">
          {tab === 'signup'
            ? 'Start learning with personalized AI tutoring and smart notes.'
            : tab === 'login'
              ? 'Sign in to access your study materials, quizzes, and progress.'
              : 'Enter your email address to request password reset instructions.'}
        </p>

        {tab !== 'forgot' && (
          <>
            <button
              type="button"
              onClick={handleGoogle}
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {error}
            </div>
          )}
          {infoMessage && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-sm text-[#4338CA]">
              {infoMessage}
            </div>
          )}

          {tab === 'signup' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Maya Lin"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15"
            />
          </div>

          {tab !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Password
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('forgot');
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#4338CA] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {tab === 'signup'
                ? 'Create Account'
                : tab === 'login'
                  ? 'Sign In'
                  : 'Send Reset Instructions'}
            </span>
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-2 border-t border-slate-200 pt-4 text-center text-sm text-[#64748B]">
          {tab === 'signup' ? (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setError(null);
                }}
                className="font-semibold text-[#4338CA] hover:underline"
              >
                Sign in
              </button>
            </p>
          ) : (
            <p>
              New to StudyMate AI?{' '}
              <button
                type="button"
                onClick={() => {
                  setTab('signup');
                  setError(null);
                }}
                className="font-semibold text-[#4338CA] hover:underline"
              >
                Create account
              </button>
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              enterDemoMode();
              onClose();
            }}
            className="text-xs font-medium text-[#2563EB] hover:underline"
          >
            Or explore the interactive sample workspace immediately
          </button>
        </div>
      </div>
    </div>
  );
}
