import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { EducationLevel, LearningStyle } from '../types/study';

export function SettingsView() {
  const { workspace, updateProfile, authMode, notify } = useWorkspace();
  const profile = workspace.profile;

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    profile?.educationLevel || 'Undergraduate'
  );
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [learningGoals, setLearningGoals] = useState(
    profile?.learningGoals || ''
  );
  const [preferredStudyDuration, setPreferredStudyDuration] = useState(
    profile?.preferredStudyDuration || 60
  );
  const [preferredLearningStyle, setPreferredLearningStyle] =
    useState<LearningStyle>(
      profile?.preferredLearningStyle || 'Step-by-Step Worked Examples'
    );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      notify('error', 'Full name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        educationLevel,
        institution: institution.trim(),
        department: department.trim(),
        learningGoals: learningGoals.trim(),
        preferredStudyDuration,
        preferredLearningStyle,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#0F172A]">Profile &amp; Study Settings</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          StudyMate AI uses these preferences to tailor explanations, quizzes,
          and daily study plans.
        </p>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="set-name"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Full name
            </label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-level"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Education level
              </label>
              <select
                id="set-level"
                value={educationLevel}
                onChange={(e) =>
                  setEducationLevel(e.target.value as EducationLevel)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                {[
                  'Secondary School',
                  'Undergraduate',
                  'Postgraduate',
                  'Exam Prep',
                  'Independent Learner',
                ].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="set-style"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Preferred learning style
              </label>
              <select
                id="set-style"
                value={preferredLearningStyle}
                onChange={(e) =>
                  setPreferredLearningStyle(e.target.value as LearningStyle)
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                {[
                  'Step-by-Step Worked Examples',
                  'Visual & Diagrams',
                  'Practice & Active Recall',
                  'Concise Summaries',
                ].map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-inst"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Institution
              </label>
              <input
                id="set-inst"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="set-dept"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Department / Field of study
              </label>
              <input
                id="set-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="set-dur"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Daily study duration goal:{' '}
              <span className="font-mono font-semibold text-[#4338CA] tabular-nums">
                {preferredStudyDuration} minutes
              </span>
            </label>
            <input
              id="set-dur"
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
          </div>

          <div>
            <label
              htmlFor="set-goals"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Academic goals
            </label>
            <textarea
              id="set-goals"
              rows={3}
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-5">
            <span className="text-xs text-[#64748B]">
              Account mode:{' '}
              {authMode === 'firebase'
                ? 'Google Cloud Sync'
                : authMode === 'local'
                  ? 'Email Account'
                  : 'Demo Workspace'}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4338CA] px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
