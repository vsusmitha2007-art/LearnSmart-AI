import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pause, Pencil, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { StudySession, Subject } from '../types';
import {
  addDays,
  formatDayLabel,
  formatDuration,
  formatShortDate,
  formatTimerSeconds,
  getCurrentWeekDates,
  toISODate,
} from '../utils/date';
import { ConfirmModal } from '../components/ConfirmModal';

interface StudyTrackerProps {
  subjects: Subject[];
  sessions: StudySession[];
  onAddSession: (session: Omit<StudySession, 'id' | 'createdAt'>) => void;
  onDeleteSession: (id: string) => void;
  onAddSubject: (subject: Omit<Subject, 'id'>) => void;
  onUpdateSubject: (subject: Subject) => void;
  onDeleteSubject: (id: string) => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

type RangeView = 'daily' | 'weekly' | 'monthly';

const SUBJECT_SWATCHES = ['#6D4FA1', '#8E6FC0', '#4F6D9A', '#5A8A7B', '#B06E7B', '#8C6B4F'];

export const StudyTracker: React.FC<StudyTrackerProps> = ({
  subjects,
  sessions,
  onAddSession,
  onDeleteSession,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  notify,
}) => {
  const [rangeView, setRangeView] = useState<RangeView>('weekly');

  // Manual study entry state
  const [entrySubjectId, setEntrySubjectId] = useState(subjects[0]?.id ?? '');
  const [entryTopic, setEntryTopic] = useState('');
  const [entryDate, setEntryDate] = useState(toISODate());
  const [entryDuration, setEntryDuration] = useState('45');
  const [entryNotes, setEntryNotes] = useState('');

  // Live timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerSubjectId, setTimerSubjectId] = useState(subjects[0]?.id ?? '');
  const [timerTopic, setTimerTopic] = useState('');

  // Subject manager state
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [subjTargetHours, setSubjTargetHours] = useState('20');
  const [subjTopicsTotal, setSubjTopicsTotal] = useState('10');
  const [subjTopicsDone, setSubjTopicsDone] = useState('0');
  const [subjColor, setSubjColor] = useState(SUBJECT_SWATCHES[0]);

  // Confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'session' | 'subject';
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.id === entrySubjectId)) {
      setEntrySubjectId(subjects[0].id);
    }
    if (subjects.length > 0 && !subjects.some((s) => s.id === timerSubjectId)) {
      setTimerSubjectId(subjects[0].id);
    }
  }, [subjects, entrySubjectId, timerSubjectId]);

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = subjects.find((s) => s.id === entrySubjectId);
    if (!subject) {
      notify('Please add or select a subject first.', 'error');
      return;
    }
    const mins = Math.max(1, Math.min(720, Number(entryDuration) || 0));
    if (!entryTopic.trim()) {
      notify('Please enter the topic you studied.', 'error');
      return;
    }
    onAddSession({
      subjectId: subject.id,
      subjectName: subject.name,
      topic: entryTopic.trim(),
      date: entryDate,
      durationMinutes: mins,
      notes: entryNotes.trim() || undefined,
    });
    setEntryTopic('');
    setEntryNotes('');
    notify('Study session saved.');
  };

  const handleSaveTimerSession = () => {
    const subject = subjects.find((s) => s.id === timerSubjectId);
    if (!subject) {
      notify('Add a subject before saving timer sessions.', 'error');
      return;
    }
    const mins = Math.max(1, Math.round(timerSeconds / 60));
    const topicLabel = timerTopic.trim() || `${subject.name} focus session`;
    onAddSession({
      subjectId: subject.id,
      subjectName: subject.name,
      topic: topicLabel,
      date: toISODate(),
      durationMinutes: mins,
      notes: `Recorded with live timer (${formatTimerSeconds(timerSeconds)}).`,
    });
    setTimerRunning(false);
    setTimerSeconds(0);
    setTimerTopic('');
    notify(`Saved ${mins}-minute timer session.`);
  };

  const handleSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjName.trim()) {
      notify('Subject name is required.', 'error');
      return;
    }
    const total = Math.max(1, Number(subjTopicsTotal) || 1);
    const done = Math.min(total, Math.max(0, Number(subjTopicsDone) || 0));
    const targetHours = Math.max(1, Number(subjTargetHours) || 10);

    if (editingSubjectId) {
      onUpdateSubject({
        id: editingSubjectId,
        name: subjName.trim(),
        code: subjCode.trim() || 'GEN',
        targetHours,
        topicsTotal: total,
        topicsCompleted: done,
        color: subjColor,
      });
      notify('Subject updated.');
    } else {
      onAddSubject({
        name: subjName.trim(),
        code: subjCode.trim() || 'GEN',
        targetHours,
        topicsTotal: total,
        topicsCompleted: done,
        color: subjColor,
      });
      notify('Subject added.');
    }
    setEditingSubjectId(null);
    setSubjName('');
    setSubjCode('');
    setSubjTargetHours('20');
    setSubjTopicsTotal('10');
    setSubjTopicsDone('0');
  };

  const startEditSubject = (subject: Subject) => {
    setEditingSubjectId(subject.id);
    setSubjName(subject.name);
    setSubjCode(subject.code);
    setSubjTargetHours(String(subject.targetHours));
    setSubjTopicsTotal(String(subject.topicsTotal));
    setSubjTopicsDone(String(subject.topicsCompleted));
    setSubjColor(subject.color);
  };

  const progressSeries = useMemo(() => {
    const today = new Date();
    if (rangeView === 'daily') {
      const todayIso = toISODate(today);
      return subjects.map((subject) => {
        const mins = sessions
          .filter((s) => s.date === todayIso && s.subjectId === subject.id)
          .reduce((sum, s) => sum + s.durationMinutes, 0);
        return {
          label: subject.name.length > 12 ? `${subject.name.slice(0, 11)}…` : subject.name,
          minutes: mins,
        };
      });
    }
    if (rangeView === 'weekly') {
      return getCurrentWeekDates(today).map((iso) => ({
        label: formatDayLabel(iso),
        minutes: sessions
          .filter((s) => s.date === iso)
          .reduce((sum, s) => sum + s.durationMinutes, 0),
      }));
    }
    // monthly: last 14 buckets (every 2 days for clean readability)
    return Array.from({ length: 15 }, (_, idx) => {
      const start = toISODate(addDays(today, -(14 - idx) * 2));
      const end = toISODate(addDays(today, -(14 - idx) * 2 + 1));
      const mins = sessions
        .filter((s) => s.date >= start && s.date <= end)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      return { label: formatShortDate(end), minutes: mins };
    });
  }, [rangeView, sessions, subjects]);

  // 28-day calendar heatmap
  const heatmapDays = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 28 }, (_, i) => {
      const iso = toISODate(addDays(today, i - 27));
      const mins = sessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      return { iso, label: formatShortDate(iso), mins };
    });
  }, [sessions]);

  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      ),
    [sessions]
  );

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? 'rgba(216,201,238,0.12)' : 'rgba(101,84,119,0.14)';
  const axisColor = isDark ? '#C6B9D8' : '#655477';
  const strokeAccent = isDark ? '#B9A5D6' : '#5B447E';

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none focus:ring-2 focus:ring-[#B9A5D6]/40';

  const heatCellColor = (mins: number) => {
    if (mins === 0) return 'bg-[#ECE6F5] dark:bg-[#271F35]';
    if (mins < 45) return 'bg-[#D8C9EE] dark:bg-[#493765]';
    if (mins < 90) return 'bg-[#B9A5D6] dark:bg-[#6D5294]';
    return 'bg-[#5B447E] dark:bg-[#B9A5D6]';
  };

  return (
    <div className="space-y-6">
      {/* Top Row: Live Study Timer + Manual Entry */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lavender-card p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              Focus Study Timer
            </h2>
            <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
              Track a live session and save it straight to your timeline.
            </p>

            <div className="my-6 text-center">
              <div className="font-mono text-5xl font-semibold tracking-tight text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
                {formatTimerSeconds(timerSeconds)}
              </div>
              <p className="mt-1.5 text-xs text-[#766588] dark:text-[#9E8EB5]">
                {timerRunning ? 'Timer running' : timerSeconds > 0 ? 'Paused' : 'Ready to start'}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                  Subject
                </label>
                <select
                  value={timerSubjectId}
                  onChange={(e) => setTimerSubjectId(e.target.value)}
                  className={inputClass}
                >
                  {subjects.length === 0 && <option value="">No subjects yet</option>}
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                  Session topic
                </label>
                <input
                  type="text"
                  value={timerTopic}
                  onChange={(e) => setTimerTopic(e.target.value)}
                  placeholder="e.g. Neural Networks Backprop"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5B447E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap"
            >
              {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{timerRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              aria-label="Reset timer"
              className="rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 p-2.5 text-[#655477] dark:text-[#C6B9D8] hover:bg-[#EDE7F6] dark:hover:bg-[#2C223B] transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={timerSeconds === 0}
              onClick={handleSaveTimerSession}
              className="flex items-center gap-1.5 rounded-xl bg-[#D8C9EE] dark:bg-[#3A2D4F] px-4 py-2.5 text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9] hover:bg-[#CAB6E8] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>Save</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveManual} className="lavender-card p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            Log Manual Study Session
          </h2>
          <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
            Record completed study blocks to update your charts and streak.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Subject
              </label>
              <select
                value={entrySubjectId}
                onChange={(e) => setEntrySubjectId(e.target.value)}
                className={inputClass}
              >
                {subjects.length === 0 && <option value="">Add a subject below</option>}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Topic
              </label>
              <input
                type="text"
                required
                value={entryTopic}
                onChange={(e) => setEntryTopic(e.target.value)}
                placeholder="e.g. BCNF Decomposition"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Date
              </label>
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={720}
                required
                value={entryDuration}
                onChange={(e) => setEntryDuration(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Optional notes
            </label>
            <textarea
              rows={2}
              value={entryNotes}
              onChange={(e) => setEntryNotes(e.target.value)}
              placeholder="Key takeaways, formulas, or questions to revisit…"
              className={inputClass}
            />
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl bg-[#5B447E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Save Study Session</span>
            </button>
          </div>
        </form>
      </div>

      {/* Progress Chart + Calendar Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lavender-card p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Study Progress Chart
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                Minutes studied across your selected interval
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#EDE7F6] dark:bg-[#271F35] p-1">
              {(['daily', 'weekly', 'monthly'] as RangeView[]).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setRangeView(view)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                    rangeView === view
                      ? 'bg-white text-[#2E233B] shadow-sm dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                      : 'text-[#655477] dark:text-[#C6B9D8]'
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={progressSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="studyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeAccent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={strokeAccent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#271F35' : '#FFFFFF',
                    border: `1px solid ${gridStroke}`,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: isDark ? '#F2ECF9' : '#2E233B',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  name="Minutes"
                  stroke={strokeAccent}
                  strokeWidth={2.5}
                  fill="url(#studyAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lavender-card p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            28-Day Study Heatmap
          </h2>
          <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
            Daily consistency over the last four weeks
          </p>

          <div className="mt-5 grid grid-cols-7 gap-2">
            {heatmapDays.map((day) => (
              <div
                key={day.iso}
                title={`${day.label}: ${formatDuration(day.mins)}`}
                className={`aspect-square rounded-lg transition-transform hover:scale-105 ${heatCellColor(
                  day.mins
                )}`}
                aria-label={`${day.label}, ${day.mins} minutes`}
              />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-end gap-2 text-xs text-[#766588] dark:text-[#9E8EB5]">
            <span>Less</span>
            <span className="h-3 w-3 rounded bg-[#ECE6F5] dark:bg-[#271F35]" />
            <span className="h-3 w-3 rounded bg-[#D8C9EE] dark:bg-[#493765]" />
            <span className="h-3 w-3 rounded bg-[#B9A5D6] dark:bg-[#6D5294]" />
            <span className="h-3 w-3 rounded bg-[#5B447E] dark:bg-[#B9A5D6]" />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Subject Manager */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          Subjects & Topics
        </h2>
        <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
          Add, edit, or remove your courses and track syllabus completion.
        </p>

        <form
          onSubmit={handleSubjectSubmit}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end pb-5 border-b border-[#655477]/12 dark:border-[#D8C9EE]/12"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Subject name
            </label>
            <input
              type="text"
              required
              value={subjName}
              onChange={(e) => setSubjName(e.target.value)}
              placeholder="e.g. Computer Networks"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Code
            </label>
            <input
              type="text"
              value={subjCode}
              onChange={(e) => setSubjCode(e.target.value)}
              placeholder="CS308"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Topics done / total
            </label>
            <div className="mt-1 flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                value={subjTopicsDone}
                onChange={(e) => setSubjTopicsDone(e.target.value)}
                aria-label="Topics completed"
                className="w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-2.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9]"
              />
              <span className="text-xs text-[#766588]">/</span>
              <input
                type="number"
                min={1}
                value={subjTopicsTotal}
                onChange={(e) => setSubjTopicsTotal(e.target.value)}
                aria-label="Total topics"
                className="w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-2.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Target hours
            </label>
            <input
              type="number"
              min={1}
              value={subjTargetHours}
              onChange={(e) => setSubjTargetHours(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#5B447E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap"
            >
              {editingSubjectId ? 'Update' : 'Add Subject'}
            </button>
            {editingSubjectId && (
              <button
                type="button"
                onClick={() => {
                  setEditingSubjectId(null);
                  setSubjName('');
                  setSubjCode('');
                }}
                className="rounded-xl border border-[#655477]/20 px-3 py-2 text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="mt-4 divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
          {subjects.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              No subjects added yet.
            </p>
          ) : (
            subjects.map((subject) => {
              const pct =
                subject.topicsTotal > 0
                  ? Math.round((subject.topicsCompleted / subject.topicsTotal) * 100)
                  : 0;
              return (
                <div
                  key={subject.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#2E233B] dark:text-[#F2ECF9]">
                        {subject.name}
                      </span>
                      <span className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                        {subject.code}
                      </span>
                    </div>
                    <div className="mt-2 h-2 max-w-sm rounded-full bg-[#ECE6F5] dark:bg-[#2E243F] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: subject.color }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-xs text-[#655477] dark:text-[#C6B9D8] tabular-nums">
                      {subject.topicsCompleted}/{subject.topicsTotal} topics ({pct}%)
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditSubject(subject)}
                        aria-label={`Edit ${subject.name}`}
                        className="rounded-lg p-2 text-[#655477] hover:bg-[#EDE7F6] dark:text-[#C6B9D8] dark:hover:bg-[#2F2540]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'subject',
                            id: subject.id,
                            label: subject.name,
                          })
                        }
                        aria-label={`Delete ${subject.name}`}
                        className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Study Timeline */}
      <div className="lavender-card p-6">
        <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
          Study Timeline
        </h2>
        <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
          Chronological history of your recorded study sessions
        </p>

        {sortedSessions.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
            Your study timeline is empty. Log a session above to begin tracking.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#655477]/14 dark:border-[#D8C9EE]/14 text-xs text-[#766588] dark:text-[#9E8EB5]">
                  <th className="pb-2.5 font-semibold">Date</th>
                  <th className="pb-2.5 font-semibold">Subject</th>
                  <th className="pb-2.5 font-semibold">Topic & Notes</th>
                  <th className="pb-2.5 font-semibold text-right">Duration</th>
                  <th className="pb-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#655477]/10 dark:divide-[#D8C9EE]/10">
                {sortedSessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-[#F9F7FC] dark:hover:bg-[#261E34]/60 transition-colors"
                  >
                    <td className="py-3 pr-3 text-xs text-[#655477] dark:text-[#C6B9D8] whitespace-nowrap">
                      {formatShortDate(session.date)}
                    </td>
                    <td className="py-3 pr-3 text-xs font-medium text-[#4A3768] dark:text-[#D8C9EE] whitespace-nowrap">
                      {session.subjectName}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-[#2E233B] dark:text-[#F2ECF9]">
                        {session.topic}
                      </div>
                      {session.notes && (
                        <div className="mt-0.5 text-xs text-[#766588] dark:text-[#9E8EB5] line-clamp-1">
                          {session.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-xs font-semibold text-[#5B447E] dark:text-[#B9A5D6] tabular-nums whitespace-nowrap">
                      {formatDuration(session.durationMinutes)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            type: 'session',
                            id: session.id,
                            label: session.topic,
                          })
                        }
                        aria-label={`Delete session ${session.topic}`}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'subject' ? 'subject' : 'study session'}?`}
        description={`Are you sure you want to remove "${deleteTarget?.label}"? This action cannot be undone.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.type === 'subject') {
            onDeleteSubject(deleteTarget.id);
            notify('Subject removed.');
          } else {
            onDeleteSession(deleteTarget.id);
            notify('Study session deleted.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
