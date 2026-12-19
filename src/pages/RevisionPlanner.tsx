import React, { useMemo, useState } from 'react';
import { Bell, CalendarClock, CheckCircle2, Circle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { PriorityLevel, RetentionTopic, RevisionTask, Subject } from '../types';
import {
  addDays,
  formatDayLabel,
  formatShortDate,
  getCurrentWeekDates,
  toISODate,
} from '../utils/date';
import { predictAllTopics } from '../services/retentionService';
import { ConfirmModal } from '../components/ConfirmModal';

interface RevisionPlannerProps {
  subjects: Subject[];
  retentionTopics: RetentionTopic[];
  tasks: RevisionTask[];
  onAddTask: (task: Omit<RevisionTask, 'id'>) => void;
  onToggleTask: (id: string) => void;
  onUpdatePriority: (id: string, priority: PriorityLevel) => void;
  onDeleteTask: (id: string) => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

type PlannerTab = 'calendar' | 'history';

export const RevisionPlanner: React.FC<RevisionPlannerProps> = ({
  subjects,
  retentionTopics,
  tasks,
  onAddTask,
  onToggleTask,
  onUpdatePriority,
  onDeleteTask,
  notify,
}) => {
  const [tab, setTab] = useState<PlannerTab>('calendar');
  const [topic, setTopic] = useState('');
  const [subjectName, setSubjectName] = useState(subjects[0]?.name ?? 'General Studies');
  const [scheduledDate, setScheduledDate] = useState(toISODate());
  const [durationMinutes, setDurationMinutes] = useState('40');
  const [manualPriority, setManualPriority] = useState<PriorityLevel | 'auto'>('auto');
  const [notes, setNotes] = useState('');
  const [deleteId, setDeleteId] = useState<{ id: string; label: string } | null>(null);

  const weekDates = useMemo(() => getCurrentWeekDates(), []);
  const predictions = useMemo(() => predictAllTopics(retentionTopics), [retentionTopics]);

  const computeSuggestedPriority = (topicText: string): PriorityLevel => {
    const lower = topicText.trim().toLowerCase();
    const matchedTopic = retentionTopics.find((t) =>
      lower && (t.topic.toLowerCase().includes(lower) || lower.includes(t.topic.toLowerCase()))
    );
    if (matchedTopic) {
      const pred = predictions.find((p) => p.topicId === matchedTopic.id);
      if (pred) return pred.suggestedPriority;
    }
    const mins = Number(durationMinutes) || 40;
    if (mins >= 60) return 'High';
    if (scheduledDate <= toISODate()) return 'High';
    return 'Medium';
  };

  const suggestedPriority = computeSuggestedPriority(topic);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      notify('Please enter a topic for the revision task.', 'error');
      return;
    }
    const chosenPriority = manualPriority === 'auto' ? suggestedPriority : manualPriority;
    onAddTask({
      topic: topic.trim(),
      subjectName,
      scheduledDate,
      durationMinutes: Math.max(10, Math.min(240, Number(durationMinutes) || 40)),
      priority: chosenPriority,
      autoSuggestedPriority: suggestedPriority,
      completed: false,
      source: 'manual',
      notes: notes.trim() || undefined,
    });
    setTopic('');
    setNotes('');
    setManualPriority('auto');
    notify('Revision task scheduled.');
  };

  const handleGenerateAISchedule = () => {
    const today = new Date();
    const existingTopics = new Set(
      tasks.filter((t) => !t.completed).map((t) => t.topic.toLowerCase())
    );

    const candidates = retentionTopics
      .map((rt) => ({
        rt,
        pred: predictions.find((p) => p.topicId === rt.id),
      }))
      .filter((item) => item.pred && item.pred.retentionPercent < 78)
      .sort((a, b) => (a.pred?.retentionPercent ?? 100) - (b.pred?.retentionPercent ?? 100))
      .filter((item) => !existingTopics.has(item.rt.topic.toLowerCase()))
      .slice(0, 3);

    if (candidates.length === 0) {
      notify('All low-retention topics are already scheduled in your planner.');
      return;
    }

    candidates.forEach((item, idx) => {
      const targetDate = toISODate(addDays(today, idx));
      onAddTask({
        topic: item.rt.topic,
        subjectName: item.rt.subjectName,
        scheduledDate: targetDate,
        durationMinutes: item.pred!.retentionPercent < 55 ? 45 : 30,
        priority: item.pred!.suggestedPriority,
        autoSuggestedPriority: item.pred!.suggestedPriority,
        completed: false,
        source: 'ai_recommended',
        notes: `Demo recommendation: ${item.pred!.retentionPercent}% estimated retention.`,
      });
    });
    notify(`Added ${candidates.length} recommended revision session${candidates.length === 1 ? '' : 's'}.`);
  };

  const dueTodayOrHigh = useMemo(
    () =>
      tasks.filter(
        (t) => !t.completed && (t.scheduledDate <= toISODate() || t.priority === 'High')
      ),
    [tasks]
  );

  const completedHistory = useMemo(
    () =>
      tasks
        .filter((t) => t.completed)
        .sort((a, b) => (b.completedAt ?? b.scheduledDate).localeCompare(a.completedAt ?? a.scheduledDate)),
    [tasks]
  );

  const priorityClass = (priority: PriorityLevel) =>
    priority === 'High'
      ? 'text-rose-700 dark:text-rose-300'
      : priority === 'Medium'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-emerald-700 dark:text-emerald-300';

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none focus:ring-2 focus:ring-[#B9A5D6]/40';

  return (
    <div className="space-y-6">
      {/* In-app Reminder Banner */}
      {dueTodayOrHigh.length > 0 && (
        <div className="lavender-card-soft flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3 text-sm text-[#3E3050] dark:text-[#EDE5F8]">
            <Bell className="h-4 w-4 shrink-0 text-[#5B447E] dark:text-[#B9A5D6]" />
            <span>
              <span className="font-semibold">{dueTodayOrHigh.length} priority reminder{dueTodayOrHigh.length === 1 ? '' : 's'}:</span>{' '}
              {dueTodayOrHigh[0].topic}
              {dueTodayOrHigh.length > 1 ? ` and ${dueTodayOrHigh.length - 1} more` : ''}.
            </span>
          </div>
          <span className="text-xs text-[#766588] dark:text-[#9E8EB5]">In-app reminder</span>
        </div>
      )}

      {/* Header Actions + Create Form */}
      <div className="lavender-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#655477]/12 dark:border-[#D8C9EE]/12">
          <div>
            <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              Schedule Revision Task
            </h2>
            <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
              Add tasks manually or auto-schedule low-retention topics from the predictor.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateAISchedule}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D8C9EE] dark:bg-[#3A2D4F] px-4 py-2 text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9] hover:bg-[#CAB6E8] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            <span>Generate Recommended Plan</span>
          </button>
        </div>

        <form onSubmit={handleCreateTask} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Topic
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Virtual Memory & Paging"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Subject
            </label>
            <select
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className={inputClass}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
              {subjects.length === 0 && <option value="General Studies">General Studies</option>}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Date
            </label>
            <input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Priority ({suggestedPriority} auto)
            </label>
            <select
              value={manualPriority}
              onChange={(e) => setManualPriority(e.target.value as PriorityLevel | 'auto')}
              className={inputClass}
            >
              <option value="auto">Auto ({suggestedPriority})</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5B447E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Specific exercises or chapters to focus on"
              className={inputClass}
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
              Duration (minutes)
            </label>
            <input
              type="number"
              min={10}
              max={240}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className={inputClass}
            />
          </div>
        </form>
      </div>

      {/* View Switcher */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-xl bg-white/80 dark:bg-[#1F192A] p-1 border border-[#655477]/12 dark:border-[#D8C9EE]/12">
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'calendar'
                ? 'bg-[#D8C9EE] text-[#2E233B] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                : 'text-[#655477] dark:text-[#C6B9D8]'
            }`}
          >
            Weekly Calendar
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'history'
                ? 'bg-[#D8C9EE] text-[#2E233B] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                : 'text-[#655477] dark:text-[#C6B9D8]'
            }`}
          >
            Revision History ({completedHistory.length})
          </button>
        </div>
      </div>

      {tab === 'calendar' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-7">
          {weekDates.map((iso) => {
            const isToday = iso === toISODate();
            const dayTasks = tasks.filter((t) => t.scheduledDate === iso);
            return (
              <div
                key={iso}
                className={`lavender-card flex min-h-[210px] flex-col p-4 ${
                  isToday ? 'ring-2 ring-[#5B447E]/40 dark:ring-[#B9A5D6]/50' : ''
                }`}
              >
                <div className="pb-2.5 border-b border-[#655477]/12 dark:border-[#D8C9EE]/12 flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                    {formatDayLabel(iso)}
                  </span>
                  <span className="font-mono text-xs text-[#766588] dark:text-[#9E8EB5]">
                    {formatShortDate(iso)}
                  </span>
                </div>

                <div className="mt-3 space-y-3 flex-1">
                  {dayTasks.length === 0 ? (
                    <p className="text-xs text-[#8D7BA0] dark:text-[#7D6E92]">No tasks</p>
                  ) : (
                    dayTasks.map((task) => (
                      <div
                        key={task.id}
                        className={`rounded-xl p-2.5 text-xs ${
                          task.completed
                            ? 'bg-[#F3EEF8] dark:bg-[#251E31] opacity-70'
                            : 'bg-[#F7F4FB] dark:bg-[#292038]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleTask(task.id)}
                            aria-label={`Toggle ${task.topic}`}
                            className="mt-0.5 shrink-0 text-[#5B447E] dark:text-[#B9A5D6]"
                          >
                            {task.completed ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold text-[#2E233B] dark:text-[#F2ECF9] leading-snug ${
                                task.completed ? 'line-through' : ''
                              }`}
                            >
                              {task.topic}
                            </div>
                            <div className="mt-1 text-[11px] text-[#766588] dark:text-[#9E8EB5]">
                              {task.durationMinutes} min ·{' '}
                              <span className={`font-semibold ${priorityClass(task.priority)}`}>
                                {task.priority}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-1">
                              <select
                                aria-label={`Priority for ${task.topic}`}
                                value={task.priority}
                                onChange={(e) =>
                                  onUpdatePriority(task.id, e.target.value as PriorityLevel)
                                }
                                className="rounded bg-transparent text-[11px] text-[#655477] dark:text-[#C6B9D8] focus:outline-none"
                              >
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setDeleteId({ id: task.id, label: task.topic })}
                                aria-label={`Delete ${task.topic}`}
                                className="text-rose-600 hover:text-rose-700 dark:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="lavender-card p-6">
          <h3 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            Completed Revisions
          </h3>
          {completedHistory.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              <CalendarClock className="mx-auto mb-2 h-6 w-6 opacity-50" />
              Complete a revision task to build your history.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
              {completedHistory.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-[#2E233B] dark:text-[#F2ECF9]">
                      {task.topic}
                    </div>
                    <div className="mt-0.5 text-xs text-[#766588] dark:text-[#9E8EB5]">
                      {task.subjectName} · {formatShortDate(task.scheduledDate)} ·{' '}
                      {task.durationMinutes} min · {task.source.replace('_', ' ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="text-xs font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap"
                  >
                    Reopen
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteId)}
        title="Delete revision task?"
        description={`Remove "${deleteId?.label}" from your revision planner?`}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            onDeleteTask(deleteId.id);
            notify('Revision task deleted.');
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};
