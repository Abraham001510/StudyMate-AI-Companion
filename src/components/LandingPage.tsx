import React from 'react';
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  FileText,
  GraduationCap,
  Layers,
  LineChart,
  Target,
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (tab: 'signup' | 'login') => void;
  onStartDemo: () => void;
}

export function LandingPage({ onOpenAuth, onStartDemo }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            <GraduationCap className="h-5 w-5 text-[#4338CA]" aria-hidden="true" />
            <span>StudyMate AI</span>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#64748B] md:flex"
          >
            <a
              href="#features"
              className="transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#benefits"
              className="transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              Benefits
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="rounded-lg bg-[#4338CA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-800 whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pt-14 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid items-stretch gap-12 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-[#4338CA]">
                Study smarter · Understand deeper · Achieve more
              </p>
              <h1
                className="mt-3 text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                Your Personal AI Study Companion.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#64748B] sm:text-lg">
                Turn lecture notes, textbooks, and past quizzes into clear
                step-by-step explanations, structured revision guides, adaptive
                practice exams, and targeted study schedules tailored to your
                academic goals.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <span>Explore Features</span>
                </a>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="text-sm font-medium text-[#2563EB] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  Try Live Demo Workspace
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_study_companion_1796387024458.jpg"
                  alt="University student studying physics equations and geometric diagrams on a clean desk"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Grounded Proof Bar */}
          <div className="mt-14 grid gap-6 border-y border-slate-200 py-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                9 Tools
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Document analysis actions from summary to formula extraction
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                PDF · DOCX · TXT
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Real text extraction grounded in your uploaded materials
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                Gap Detection
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Separates limited evidence from confirmed weak topics
              </p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                Spaced Recall
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Flashcards &amp; adaptive sessions scheduled around exam dates
              </p>
            </div>
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="features" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#4338CA]">
                Core Capabilities
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A]">
                Everything you need to move from reading to mastery
              </h2>
              <p className="mt-3 text-base text-[#64748B]">
                Each study tool shares your subject context, uploaded course
                packets, and quiz history so every explanation targets what you
                actually need next.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-7 lg:col-span-7">
                <div>
                  <BrainCircuit className="h-6 w-6 text-[#4338CA]" aria-hidden="true" />
                  <h3 className="mt-4 text-xl font-semibold text-[#0F172A]">
                    01. Patient AI Study Tutor
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                    Ask academic questions, attach any uploaded lecture note as
                    live context, switch between step-by-step derivations and
                    simpler analogies, and check your comprehension with
                    follow-up prompts instead of bare answers.
                  </p>
                </div>
                <div className="mt-6 grid gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2">
                  <div className="text-sm text-[#0F172A]">
                    <span className="font-semibold">Guided prompts:</span>{' '}
                    <span className="text-[#64748B]">
                      Explain simply, Step-by-step, Real-world examples
                    </span>
                  </div>
                  <div className="text-sm text-[#0F172A]">
                    <span className="font-semibold">Level-aware:</span>{' '}
                    <span className="text-[#64748B]">
                      Adapts depth to Secondary, Undergraduate, or Exam Prep
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
                <div className="aspect-[4/3] w-full bg-slate-100">
                  <img
                    src="/src/assets/images/feature_smart_materials_1796387024425.jpg"
                    alt="Annotated circuit theory textbooks, index cards, and study notes"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-semibold text-[#0F172A]">
                    02. Smart Document Analysis
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
                    Upload PDF, DOCX, or TXT files. Extract definitions,
                    formulas, summaries, and selected-section explanations
                    strictly from your real text.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
                <Target className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  03. Intelligent Weakness Detector
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Tracks accuracy per topic across attempts, distinguishes
                  limited evidence from established learning gaps, and
                  recommends exact revision steps.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
                <FileText className="h-5 w-5 text-[#4338CA]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  04. Practice Quizzes &amp; Smart Notes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Generate timed exams or practice quizzes with full answer
                  explanations, and turn conversations or chapters into editable
                  revision notes.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
                <Layers className="h-5 w-5 text-[#8B5CF6]" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">
                  05. Flashcards &amp; Adaptive Planner
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Review spaced-repetition cards and generate weekly study
                  schedules prioritized by exam dates and topic mastery.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-slate-200 bg-[#F8FAFC] py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#4338CA]">How It Works</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A]">
                Four steps from syllabus to exam readiness
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  title: 'Personalize your profile',
                  desc: 'Select your education level, subjects, academic goals, and daily study time.',
                  icon: BookOpen,
                },
                {
                  step: '02',
                  title: 'Upload study materials',
                  desc: 'Import PDFs, DOCX handouts, or notes and extract key formulas and definitions.',
                  icon: FileText,
                },
                {
                  step: '03',
                  title: 'Learn & test yourself',
                  desc: 'Work through tricky concepts with the AI Tutor and take adaptive quizzes.',
                  icon: BrainCircuit,
                },
                {
                  step: '04',
                  title: 'Close learning gaps',
                  desc: 'Follow weakness diagnostics, spaced flashcards, and daily study sessions.',
                  icon: LineChart,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-xl border border-slate-200 bg-white p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-[#4338CA] tabular-nums">
                        {item.step}
                      </span>
                      <Icon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Benefits & Final CTA */}
        <section id="benefits" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-[#4338CA]">
                  Built for Genuine Understanding
                </p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0F172A]">
                  Designed for secondary students, undergraduates, and exam
                  candidates
                </h2>
                <ul className="mt-6 space-y-3.5 text-sm text-slate-700">
                  {[
                    'Every summary, note, and quiz is anchored in your actual uploaded materials.',
                    'Progress analytics and streak counters calculate exclusively from your recorded study history.',
                    'Intelligent weakness detection waits for sufficient evidence before flagging a learning gap.',
                    'Seamless sync across devices with Google Sign-In or email authentication.',
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-8 lg:col-span-5">
                <CalendarClock
                  className="h-7 w-7 text-[#4338CA]"
                  aria-hidden="true"
                />
                <h3 className="mt-4 text-xl font-bold text-[#0F172A]">
                  Start studying smarter today
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Create your free student profile in under two minutes or
                  explore a pre-loaded engineering and physics workspace right
                  away.
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="w-full rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800"
                  >
                    Create Student Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
                  >
                    Sign In to Existing Account
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F8FAFC] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-bold text-[#0F172A]">StudyMate AI</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Study smarter. Understand deeper. Achieve more.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-[#64748B]">
            <a href="#features" className="hover:text-[#0F172A]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0F172A]">
              How It Works
            </a>
            <a href="#benefits" className="hover:text-[#0F172A]">
              Benefits
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#0F172A]"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
