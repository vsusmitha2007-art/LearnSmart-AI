import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarPlus, Info, Plus } from 'lucide-react';
import { DifficultyLevel, RetentionTopic, RevisionTask, Subject } from '../types';
import { predictAllTopics, predictTopicRetention } from '../services/retentionService';
import { RetentionGauge } from '../components/RetentionGauge';
import { toISODate } from '../utils/date';

interface RetentionPredictorProps {
  subjects: Subject[];
  topics: RetentionTopic[];
  onUpdateTopic: (topic: RetentionTopic) => void;
  onAddTopic: (topic: Omit<RetentionTopic, 'id'>) => void;
  onScheduleRevision: (task: Omit<RevisionTask, 'id'>) => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

export const RetentionPredictor: React.FC<RetentionPredictorProps> = ({
  subjects,
  topics,
  onUpdateTopic,
  onAddTopic,
  onScheduleRevision,
  notify,
}) => {
  const [selectedId, setSelectedId] = useState(topics[0]?.id ?? '');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add new topic state
  const [newSubjectId, setNewSubjectId] = useState(subjects[0]?.id ?? '');
  const [newTopicName, setNewTopicName] = useState('');
  const [newLastStudied, setNewLastStudied] = useState(toISODate());
  const [newRevisions, setNewRevisions] = useState('1');
  const [newQuizScore, setNewQuizScore] = useState('70');
  const [newDifficulty, setNewDifficulty] = useState<DifficultyLevel>('Medium');
  const [newDuration, setNewDuration] = useState('45');

  const activeTopic = topics.find((t) => t.id === selectedId) ?? topics[0];

  const allPredictions = useMemo(() => predictAllTopics(topics), [topics]);

  const activePrediction = useMemo(
    () => (activeTopic ? predictTopicRetention(activeTopic) : null),
    [activeTopic]
  );

  const comparisonData = useMemo(
    () =>
      topics.map((topic) => {
        const pred = allPredictions.find((p) => p.topicId === topic.id);
        return {
          name: topic.topic.length > 18 ? `${topic.topic.slice(0, 17)}…` : topic.topic,
          retention: pred?.retentionPercent ?? 0,
        };
      }),
    [topics, allPredictions]
  );

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = subjects.find((s) => s.id === newSubjectId);
    if (!subject || !newTopicName.trim()) {
      notify('Select a subject and enter a topic name.', 'error');
      return;
    }
    onAddTopic({
      subjectId: subject.id,
      subjectName: subject.name,
      topic: newTopicName.trim(),
      lastStudiedDate: newLastStudied,
      revisionsCount: Math.max(0, Number(newRevisions) || 0),
      previousQuizScore: Math.max(0, Math.min(100, Number(newQuizScore) || 0)),
      difficulty: newDifficulty,
      studyDurationMinutes: Math.max(5, Number(newDuration) || 45),
    });
    setNewTopicName('');
    setShowAddForm(false);
    notify('Topic added to retention tracker.');
  };

  const handleAddToPlanner = () => {
    if (!activeTopic || !activePrediction) return;
    onScheduleRevision({
      topic: activeTopic.topic,
      subjectName: activeTopic.subjectName,
      scheduledDate: toISODate(),
      durationMinutes: activePrediction.retentionPercent < 55 ? 45 : 30,
      priority: activePrediction.suggestedPriority,
      autoSuggestedPriority: activePrediction.suggestedPriority,
      completed: false,
      source: 'retention_alert',
      notes: `Added from Retention Predictor (${activePrediction.retentionPercent}% demo estimate).`,
    });
    notify(`Added "${activeTopic.topic}" to Revision Planner.`);
  };

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? 'rgba(216,201,238,0.12)' : 'rgba(101,84,119,0.14)';
  const axisColor = isDark ? '#C6B9D8' : '#655477';
  const strokeAccent = isDark ? '#B9A5D6' : '#5B447E';

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none focus:ring-2 focus:ring-[#B9A5D6]/40';

  return (
    <div className="space-y-6">
      {/* Honest Demo Model Notice */}
      <div className="lavender-card-soft flex items-start gap-3 px-5 py-3.5 text-xs text-[#4A3768] dark:text-[#DDD2EE]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5B447E] dark:text-[#B9A5D6]" />
        <div>
          <span className="font-semibold">Demo Predictions Active.</span> Displayed values use a
          deterministic spaced-repetition baseline inside{' '}
          <span className="font-mono">retentionService.ts</span> (no random guesses). Plug in your
          team&apos;s trained ML model endpoint there to serve live model predictions.
        </div>
      </div>

      {/* Topic Selector Header */}
      <div className="lavender-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[220px]">
          <label className="text-xs font-semibold text-[#655477] dark:text-[#C6B9D8] whitespace-nowrap">
            Analyze topic
          </label>
          <select
            value={activeTopic?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-w-[220px] flex-1 max-w-md rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9]"
          >
            {topics.length === 0 && <option value="">No topics added yet</option>}
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.topic} — {t.subjectName}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="flex items-center gap-1.5 rounded-xl bg-[#5B447E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Topic</span>
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddTopic} className="lavender-card p-6 space-y-4">
          <h3 className="text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            New Retention Topic
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Subject
              </label>
              <select
                value={newSubjectId}
                onChange={(e) => setNewSubjectId(e.target.value)}
                className={inputClass}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Topic name
              </label>
              <input
                type="text"
                required
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                placeholder="e.g. Transformer Attention"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Last studied date
              </label>
              <input
                type="date"
                required
                value={newLastStudied}
                onChange={(e) => setNewLastStudied(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Number of revisions
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={newRevisions}
                onChange={(e) => setNewRevisions(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Previous quiz score (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={newQuizScore}
                onChange={(e) => setNewQuizScore(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                Difficulty & duration (min)
              </label>
              <div className="mt-1 flex gap-2">
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as DifficultyLevel)}
                  className="w-1/2 rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-2.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9]"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <input
                  type="number"
                  min={5}
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-1/2 rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-2.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9]"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-[#655477]/20 px-4 py-2 text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#5B447E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#493568]"
            >
              Save Topic
            </button>
          </div>
        </form>
      )}

      {!activeTopic || !activePrediction ? (
        <div className="lavender-card p-12 text-center">
          <p className="text-sm text-[#655477] dark:text-[#C6B9D8]">
            Add a topic above to view its retention gauge, forgetting curve, and revision guidance.
          </p>
        </div>
      ) : (
        <>
          {/* Two-Column Split: Factor Inputs + Gauge & Insights */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
            <div className="lavender-card p-6 lg:col-span-5">
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Prediction Factors
              </h2>
              <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
                Adjust any factor below to preview how recall changes.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Last studied date
                  </label>
                  <input
                    type="date"
                    value={activeTopic.lastStudiedDate}
                    onChange={(e) =>
                      onUpdateTopic({ ...activeTopic, lastStudiedDate: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    <span>Number of revisions</span>
                    <span className="font-mono tabular-nums">{activeTopic.revisionsCount}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    value={activeTopic.revisionsCount}
                    onChange={(e) =>
                      onUpdateTopic({ ...activeTopic, revisionsCount: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[#5B447E] dark:accent-[#B9A5D6]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    <span>Previous quiz score</span>
                    <span className="font-mono tabular-nums">{activeTopic.previousQuizScore}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeTopic.previousQuizScore}
                    onChange={(e) =>
                      onUpdateTopic({ ...activeTopic, previousQuizScore: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[#5B447E] dark:accent-[#B9A5D6]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                      Topic difficulty
                    </label>
                    <select
                      value={activeTopic.difficulty}
                      onChange={(e) =>
                        onUpdateTopic({
                          ...activeTopic,
                          difficulty: e.target.value as DifficultyLevel,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                      Study duration (min)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={480}
                      value={activeTopic.studyDurationMinutes}
                      onChange={(e) =>
                        onUpdateTopic({
                          ...activeTopic,
                          studyDurationMinutes: Math.max(10, Number(e.target.value) || 10),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#655477]/12 dark:border-[#D8C9EE]/12 flex items-center justify-between text-xs">
                  <span className="text-[#766588] dark:text-[#9E8EB5]">
                    Time since last revision
                  </span>
                  <span className="font-mono font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
                    {activePrediction.daysSinceLastStudy} day
                    {activePrediction.daysSinceLastStudy === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            </div>

            <div className="lavender-card p-6 lg:col-span-7 flex flex-col justify-between">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex justify-center shrink-0">
                  <RetentionGauge
                    percent={activePrediction.retentionPercent}
                    label={activePrediction.statusLabel}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#766588] dark:text-[#9E8EB5]">
                    {activeTopic.subjectName}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    Demo Prediction
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                    {activeTopic.topic}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#655477] dark:text-[#C6B9D8]">
                    {activePrediction.explanation}
                  </p>

                  {activePrediction.retentionPercent < 75 && (
                    <button
                      type="button"
                      onClick={handleAddToPlanner}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#5B447E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#493568] transition-colors whitespace-nowrap"
                    >
                      <CalendarPlus className="h-4 w-4" />
                      <span>
                        Add to Revision Planner ({activePrediction.suggestedPriority} priority)
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[#655477]/12 dark:border-[#D8C9EE]/12">
                <h3 className="text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                  Improvement Suggestions
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-[#655477] dark:text-[#C6B9D8]">
                  {activePrediction.suggestions.map((tip, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true" className="text-[#5B447E] dark:text-[#B9A5D6]">
                        •
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Graphs Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="lavender-card p-6">
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Projected Retention Over Time
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                30-day forgetting curve without additional revision
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={activePrediction.curve}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: axisColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      unit="%"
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
                    <Line
                      type="monotone"
                      dataKey="retention"
                      name="Demo retention"
                      stroke={strokeAccent}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: strokeAccent }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lavender-card p-6">
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Topic-wise Retention Comparison
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                Compare recall estimates across all tracked topics
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparisonData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={132}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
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
                    <Bar
                      dataKey="retention"
                      name="Demo retention"
                      fill={isDark ? '#8E6FC0' : '#9B84C2'}
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
