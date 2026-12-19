import React, { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Camera, Check, Edit3, Flame, Target, Trophy } from 'lucide-react';
import { StudentProfile, StudentWorkspaceData } from '../types';
import { formatDayLabel, getCurrentWeekDates } from '../utils/date';
import { AvatarImage } from '../components/AvatarImage';

interface ProfileProps {
  student: StudentProfile;
  data: StudentWorkspaceData;
  onUpdateProfile: (profile: StudentProfile) => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

export const Profile: React.FC<ProfileProps> = ({
  student,
  data,
  onUpdateProfile,
  notify,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(student.name);
  const [college, setCollege] = useState(student.college);
  const [branch, setBranch] = useState(student.branch);
  const [year, setYear] = useState(student.year);
  const [avatarUrl, setAvatarUrl] = useState(student.avatarUrl);
  const fileRef = useRef<HTMLInputElement>(null);

  const metrics = useMemo(() => {
    const totalHours = (
      data.sessions.reduce((sum, s) => sum + s.durationMinutes, 0) / 60
    ).toFixed(1);
    const completedTopics = data.subjects.reduce((sum, s) => sum + s.topicsCompleted, 0);
    const avgQuiz =
      data.quizAttempts.length > 0
        ? Math.round(
            data.quizAttempts.reduce((sum, q) => sum + q.percentage, 0) / data.quizAttempts.length
          )
        : 0;
    return { totalHours, completedTopics, avgQuiz };
  }, [data]);

  const weeklyData = useMemo(() => {
    return getCurrentWeekDates().map((iso) => ({
      day: formatDayLabel(iso),
      hours: Number(
        (
          data.sessions
            .filter((s) => s.date === iso)
            .reduce((sum, s) => sum + s.durationMinutes, 0) / 60
        ).toFixed(2)
      ),
    }));
  }, [data.sessions]);

  const badges = [
    {
      title: 'Consistent Learner',
      detail: `${data.streakDays}-day active streak`,
      earned: data.streakDays >= 5,
      icon: Flame,
    },
    {
      title: 'Deep Focus Hours',
      detail: `${metrics.totalHours} total hours logged`,
      earned: Number(metrics.totalHours) >= 10,
      icon: Target,
    },
    {
      title: 'Topic Finisher',
      detail: `${metrics.completedTopics} syllabus topics done`,
      earned: metrics.completedTopics >= 10,
      icon: Award,
    },
    {
      title: 'Quiz Achiever',
      detail: `${metrics.avgQuiz}% average quiz score`,
      earned: metrics.avgQuiz >= 75,
      icon: Trophy,
    },
  ];

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
      notify('Please pick an image file smaller than 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      notify('Please enter a valid student name.', 'error');
      return;
    }
    onUpdateProfile({
      ...student,
      name: name.trim(),
      college: college.trim() || 'Not added yet',
      branch: branch.trim() || 'General',
      year: year.trim() || '1st Year',
      avatarUrl,
    });
    setEditing(false);
    notify('Profile updated.');
  };

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? 'rgba(216,201,238,0.12)' : 'rgba(101,84,119,0.14)';
  const axisColor = isDark ? '#C6B9D8' : '#655477';
  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Profile Hero Card */}
      <div className="lavender-card p-6 sm:p-7">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            <div className="relative">
              <AvatarImage src={editing ? avatarUrl : student.avatarUrl} name={student.name} size="xl" />
              {editing && (
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Upload profile photo"
                    className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#5B447E] text-white shadow hover:bg-[#493568]"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                {student.name}
              </h1>
              <p className="mt-1 text-sm text-[#655477] dark:text-[#C6B9D8]">
                {student.branch} · {student.year}
              </p>
              <p className="mt-0.5 text-xs text-[#766588] dark:text-[#9E8EB5]">
                {student.college} · {student.email}
              </p>
            </div>
          </div>

          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D8C9EE] dark:bg-[#3A2D4F] px-4 py-2 text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9] hover:bg-[#CAB6E8] whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-4 w-4" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>

        {editing && (
          <form onSubmit={handleSave} className="mt-6 pt-6 border-t border-[#655477]/12 dark:border-[#D8C9EE]/12 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Student name
              </label>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                College name
              </label>
              <input
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Branch
              </label>
              <input
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Year
              </label>
              <input value={year} onChange={(e) => setYear(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setName(student.name);
                  setCollege(student.college);
                  setBranch(student.branch);
                  setYear(student.year);
                  setAvatarUrl(student.avatarUrl);
                }}
                className="rounded-xl border border-[#655477]/20 px-4 py-2 text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#5B447E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#493568]"
              >
                <Check className="h-4 w-4" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Learning Statistics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="lavender-card p-5">
          <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">Study Streak</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
            {data.streakDays} days
          </div>
        </div>
        <div className="lavender-card p-5">
          <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">Total Study Hours</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
            {metrics.totalHours}h
          </div>
        </div>
        <div className="lavender-card p-5">
          <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">Completed Topics</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
            {metrics.completedTopics}
          </div>
        </div>
        <div className="lavender-card p-5">
          <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">Quiz Average</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
            {data.quizAttempts.length > 0 ? `${metrics.avgQuiz}%` : '—'}
          </div>
        </div>
      </div>

      {/* Achievements + Weekly Learning Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="lavender-card p-6">
          <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            Achievements & Badges
          </h2>
          <div className="mt-4 divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
            {badges.map(({ title, detail, earned, icon: Icon }) => (
              <div key={title} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      earned
                        ? 'bg-[#D8C9EE] text-[#4A3768] dark:bg-[#3A2D4F] dark:text-[#EDE5F8]'
                        : 'bg-[#F0EBF5] text-[#9A8AAC] dark:bg-[#251E31] dark:text-[#665978]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                      {title}
                    </div>
                    <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">{detail}</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    earned
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-[#8E7EA0] dark:text-[#7E6F92]'
                  }`}
                >
                  {earned ? 'Unlocked' : 'In progress'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lavender-card p-6">
          <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            Weekly Learning Progress
          </h2>
          <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
            Hours studied across the current week
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="day"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip />
                <Bar
                  dataKey="hours"
                  name="Hours"
                  fill={isDark ? '#B9A5D6' : '#5B447E'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
