import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, GraduationCap, Plus, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { EducationLevel, LearningStyle } from '../types/study';

const EDUCATION_LEVELS: EducationLevel[] = [
  'Secondary School',
  'Undergraduate',
  'Postgraduate',
  'Exam Prep',
  'Independent Learner',
];

const LEARNING_STYLES: LearningStyle[] = [
  'Step-by-Step Worked Examples',
  'Visual & Diagrams',
  'Practice & Active Recall',
  'Concise Summaries',
];

const SUGGESTED_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Computer Science',
  'Analog Electronic Circuits',
  'Biology',
  'Organic Chemistry',
  'Economics',
];

export function OnboardingFlow() {
  const { workspace, completeOnboarding, logout } = useWorkspace();
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(workspace.profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    workspace.profile?.educationLevel || 'Undergraduate'
  );
  const [institution, setInstitution] = useState(
    workspace.profile?.institution || ''
  );
  const [department, setDepartment] = useState(
    workspace.profile?.department || ''
  );
  const [subjects, setSubjects] = useState<string[]>(
    workspace.profile?.subjects.length ? workspace.profile.subjects : []
  );
  const [subjectInput, setSubjectInput] = useState('');
  const [learningGoals, setLearningGoals] = useState(
    workspace.profile?.learningGoals || ''
  );
  const [preferredStudyDuration, setPreferredStudyDuration] = useState(
    workspace.profile?.preferredStudyDuration || 60
  );
  const [preferredLearningStyle, setPreferredLearningStyle] =
    useState<LearningStyle>(
      workspace.profile?.preferredLearningStyle ||
        'Step-by-Step Worked Examples'
    );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!fullName && workspace.profile?.fullName) {
      setFullName(workspace.profile.fullName);
    }
  }, [fullName, workspace.profile?.fullName]);

  const addSubjectTag = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (
      subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
      subjects.length >= 15
    ) {
      return;
    }
    setSubjects((prev) => [...prev, trimmed]);
    setSubjectInput('');
  };

  const handleNext = () => {
    setError(null);
    if (step === 1 && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (step === 2 && subjects.length === 0) {
      setError('Please add at least one subject or course you are studying.');
      return;
    }
    setStep((s) => s + 1);
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!learningGoals.trim()) {
      setError('Please share a brief academic goal so we can tailor your plan.');
      return;
    }
    setSaving(true);
    try {
      await completeOnboarding({
        fullName,
        educationLevel,
        institution,
        department,
        subjects,
        learningGoals,
        preferredStudyDuration,
        preferredLearningStyle,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="h-6 w-6 text-[#4338CA]" aria-hidden="true" />
            <span className="text-lg font-bold text-[#0F172A]">
              StudyMate AI
            </span>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            Sign Out
          </button>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center justify-between border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-semibold text-[#4338CA] tabular-nums">
                Step {step} of 3
              </p>
              <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">
                {step === 1
                  ? 'Tell us about your academic background'
                  : step === 2
                    ? 'Which subjects are you studying?'
                    : 'Your goals & study preferences'}
              </h1>
            </div>
            <div className="flex gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-2 w-8 rounded-full transition-colors ${
                    idx <= step ? 'bg-[#4338CA]' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          <form onSubmit={handleFinish} className="mt-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#DC2626]"
              >
                {error}
              </div>
            )}

            {step === 1 && (
              <>
                <div>
                  <label
                    htmlFor="ob-name"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Full name
                  </label>
                  <input
                    id="ob-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Maya Lin"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-level"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Education level
                  </label>
                  <select
                    id="ob-level"
                    value={educationLevel}
                    onChange={(e) =>
                      setEducationLevel(e.target.value as EducationLevel)
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15"
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ob-institution"
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Institution (optional)
                    </label>
                    <input
                      id="ob-institution"
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="e.g., State University"
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ob-department"
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Department / Field of study
                    </label>
                    <input
                      id="ob-department"
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g., Electrical Engineering"
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
                    />
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <label
                    htmlFor="ob-subject-input"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Add a subject or course
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="ob-subject-input"
                      type="text"
                      value={subjectInput}
                      onChange={(e) => setSubjectInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addSubjectTag(subjectInput);
                        }
                      }}
                      placeholder="Type subject name and press Add"
                      className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
                    />
                    <button
                      type="button"
                      onClick={() => addSubjectTag(subjectInput)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Quick suggestions:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SUGGESTED_SUBJECTS.map((sub) => {
                      const selected = subjects.some(
                        (s) => s.toLowerCase() === sub.toLowerCase()
                      );
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() =>
                            selected
                              ? setSubjects((prev) =>
                                  prev.filter((s) => s !== sub)
                                )
                              : addSubjectTag(sub)
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            selected
                              ? 'border-[#4338CA] bg-indigo-50 text-[#4338CA]'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {selected ? `✓ ${sub}` : `+ ${sub}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Selected subjects ({subjects.length})
                  </p>
                  {subjects.length === 0 ? (
                    <p className="mt-2 text-sm text-[#64748B]">
                      No subjects added yet. Add at least one subject above.
                    </p>
                  ) : (
                    <ul className="mt-2.5 divide-y divide-slate-200">
                      {subjects.map((sub) => (
                        <li
                          key={sub}
                          className="flex items-center justify-between py-2 text-sm text-[#0F172A]"
                        >
                          <span>{sub}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSubjects((prev) =>
                                prev.filter((item) => item !== sub)
                              )
                            }
                            aria-label={`Remove ${sub}`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <label
                    htmlFor="ob-goals"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Academic goals
                  </label>
                  <textarea
                    id="ob-goals"
                    rows={3}
                    value={learningGoals}
                    onChange={(e) => setLearningGoals(e.target.value)}
                    placeholder="e.g., Prepare for final exams in Analog Circuits and achieve 85%+ across practice tests."
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#4338CA]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-duration"
                    className="block text-sm font-medium text-[#0F172A]"
                  >
                    Preferred daily study duration:{' '}
                    <span className="font-mono font-semibold text-[#4338CA] tabular-nums">
                      {preferredStudyDuration} min/day
                    </span>
                  </label>
                  <input
                    id="ob-duration"
                    type="range"
                    min={20}
                    max={240}
                    step={10}
                    value={preferredStudyDuration}
                    onChange={(e) =>
                      setPreferredStudyDuration(Number(e.target.value))
                    }
                    className="mt-2 w-full accent-[#4338CA]"
                  />
                  <div className="mt-1 flex justify-between text-xs text-[#64748B] tabular-nums">
                    <span>20 min</span>
                    <span>90 min</span>
                    <span>240 min</span>
                  </div>
                </div>

                <div>
                  <p className="block text-sm font-medium text-[#0F172A]">
                    Preferred learning style
                  </p>
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                    {LEARNING_STYLES.map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setPreferredLearningStyle(style)}
                        className={`rounded-lg border p-3 text-left text-sm font-medium transition-colors ${
                          preferredLearningStyle === style
                            ? 'border-[#4338CA] bg-indigo-50 text-[#4338CA]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-5">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
              ) : (
                <span />
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4338CA] px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Complete Setup'}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
