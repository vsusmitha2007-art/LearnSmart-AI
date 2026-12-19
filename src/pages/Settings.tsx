import React, { useState } from 'react';
import { Monitor, Moon, RotateCcw, Save, Sun } from 'lucide-react';
import { AIResponseStyle, AppearanceMode, DifficultyLevel, UserSettings } from '../types';
import { ConfirmModal } from '../components/ConfirmModal';

interface SettingsProps {
  settings: UserSettings;
  onSaveSettings: (settings: UserSettings) => void;
  onResetDemoData: () => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

export const Settings: React.FC<SettingsProps> = ({
  settings,
  onSaveSettings,
  onResetDemoData,
  notify,
}) => {
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleAppearanceClick = (appearance: AppearanceMode) => {
    const next = { ...draft, appearance };
    setDraft(next);
    // Apply theme immediately for instant feedback
    onSaveSettings(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    notify('Settings saved.');
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none';

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {/* Appearance */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          Appearance
        </h2>
        <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
          Choose how Lavender Dream renders on this device.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              { id: 'light', label: 'Light Mode', icon: Sun },
              { id: 'dark', label: 'Dark Mode', icon: Moon },
              { id: 'system', label: 'System Default', icon: Monitor },
            ] as Array<{ id: AppearanceMode; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map(({ id, label, icon: Icon }) => {
            const active = draft.appearance === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleAppearanceClick(id)}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-[#5B447E] bg-[#D8C9EE] text-[#2E233B] dark:border-[#B9A5D6] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                    : 'border-[#655477]/16 text-[#655477] hover:bg-[#F7F4FB] dark:border-[#D8C9EE]/16 dark:text-[#C6B9D8] dark:hover:bg-[#271F35]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Study Preferences */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          Study Preferences
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Daily study goal (hours)
            </label>
            <input
              type="number"
              min={1}
              max={16}
              value={draft.dailyStudyGoalHours}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  dailyStudyGoalHours: Math.max(1, Math.min(16, Number(e.target.value) || 3)),
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Preferred session duration (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={180}
              step={5}
              value={draft.preferredSessionMinutes}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  preferredSessionMinutes: Math.max(
                    15,
                    Math.min(180, Number(e.target.value) || 45)
                  ),
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Preferred revision frequency
            </label>
            <select
              value={draft.preferredRevisionFrequency}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  preferredRevisionFrequency: e.target
                    .value as UserSettings['preferredRevisionFrequency'],
                })
              }
              className={inputClass}
            >
              <option value="Daily">Daily</option>
              <option value="Every 2 Days">Every 2 Days</option>
              <option value="Every 3 Days">Every 3 Days</option>
              <option value="Weekly">Weekly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Preferred quiz difficulty
            </label>
            <select
              value={draft.preferredDifficulty}
              onChange={(e) =>
                setDraft({ ...draft, preferredDifficulty: e.target.value as DifficultyLevel })
              }
              className={inputClass}
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
        </div>
      </div>

      {/* AI Preferences */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          AI Explanation Style
        </h2>
        <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
          Used as the default style in the AI Quiz Generator and Quiz Assistant.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(['Simple', 'Detailed', 'Exam-oriented'] as AIResponseStyle[]).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setDraft({ ...draft, aiResponseStyle: style })}
              className={`rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                draft.aiResponseStyle === style
                  ? 'border-[#5B447E] bg-[#D8C9EE] text-[#2E233B] dark:border-[#B9A5D6] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                  : 'border-[#655477]/16 text-[#655477] hover:bg-[#F7F4FB] dark:border-[#D8C9EE]/16 dark:text-[#C6B9D8] dark:hover:bg-[#271F35]'
              }`}
            >
              {style}
            </button>
          ))}
        </div>
      </div>

      {/* Notifications */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          Notifications
        </h2>
        <div className="mt-4 divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
          {(
            [
              {
                key: 'revisionReminders',
                label: 'Revision reminders',
                desc: 'Highlight upcoming High-priority review sessions in the planner.',
              },
              {
                key: 'studyGoalReminders',
                label: 'Study goal reminders',
                desc: 'Track daily progress against your target hours.',
              },
              {
                key: 'quizCompletionNotifications',
                label: 'Quiz completion notifications',
                desc: 'Show instant feedback when a quiz attempt is saved.',
              },
              {
                key: 'weeklyProgressSummaries',
                label: 'Weekly progress summaries',
                desc: 'Keep weekly chart highlights enabled on the Dashboard.',
              },
            ] as Array<{
              key: keyof UserSettings['notifications'];
              label: string;
              desc: string;
            }>
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-4 py-3.5"
            >
              <div>
                <div className="text-sm font-medium text-[#2E233B] dark:text-[#F2ECF9]">
                  {item.label}
                </div>
                <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={draft.notifications[item.key]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: {
                      ...draft.notifications,
                      [item.key]: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#5B447E] dark:accent-[#B9A5D6]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 px-4 py-2.5 text-xs font-semibold text-[#655477] dark:text-[#C6B9D8] hover:bg-white dark:hover:bg-[#271F35]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Load Sample Demo Data</span>
        </button>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-[#5B447E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#493568] transition-colors"
        >
          <Save className="h-4 w-4" />
          <span>Save Settings</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Replace workspace with sample data?"
        description="This loads curated sample subjects, study logs, retention topics, and revision tasks for presentation demos."
        confirmLabel="Load Sample Data"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetDemoData();
          setConfirmReset(false);
          notify('Sample demo data loaded.');
        }}
      />
    </form>
  );
};
