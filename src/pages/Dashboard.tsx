import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpen,
  Brain,
  CalendarClock,
  CheckCircle2,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { NavSection, StudentProfile, StudentWorkspaceData } from '../types';
import {
  formatDayLabel,
  formatDuration,
  formatShortDate,
  getCurrentWeekDates,
  getDailyQuote,
  getGreeting,
} from '../utils/date';
import { predictAllTopics } from '../services/retentionService';
import { StatCard } from '../components/StatCard';

interface DashboardProps {
  student: StudentProfile;
  data: StudentWorkspaceData;
  onNavigate: (section: NavSection) => void;
  onToggleTask: (taskId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  student,
  data,
  onNavigate,
  onToggleTask,
}) => {
  const quote = getDailyQuote();
  const greeting = getGreeting();
  const firstName = student.name.split(' ')[0] || student.name;

  const stats = useMemo(() => {
    const totalMinutes = data.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const totalHours = (totalMinutes / 60).toFixed(1);

    const topicsCompleted = data.subjects.reduce((sum, s) => sum + s.topicsCompleted, 0);
    const topicsTotal = data.subjects.reduce((sum, s) => sum + s.topicsTotal, 0);
    const learningProgress = topicsTotal > 0 ? Math.round((topicsCompleted / topicsTotal) * 100) : 0;

    const predictions = predictAllTopics(data.retentionTopics);
    const avgRetention =
      predictions.length > 0
        ? Math.round(predictions.reduce((sum, p) => sum + p.retentionPercent, 0) / predictions.length)
        : 0;

    const upcomingRevisions = data.revisionTasks.filter((t) => !t.completed).length;

    const avgQuiz =
      data.quizAttempts.length > 0
        ? Math.round(
            data.quizAttempts.reduce((sum, q) => sum + q.percentage, 0) / data.quizAttempts.length
          )
        : 0;

    return {
      totalHours,
      topicsCompleted,
      topicsTotal,
      learningProgress,
      avgRetention,
      upcomingRevisions,
      avgQuiz,
    };
  }, [data]);

  const weeklyChartData = useMemo(() => {
    const weekDates = getCurrentWeekDates();
    return weekDates.map((iso) => {
      const mins = data.sessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + s.durationMinutes, 0);
      return {
        day: formatDayLabel(iso),
        hours: Number((mins / 60).toFixed(2)),
        date: formatShortDate(iso),
      };
    });
  }, [data.sessions]);

  const subjectChartData = useMemo(() => {
    return data.subjects.map((subject) => {
      const progress =
        subject.topicsTotal > 0
          ? Math.round((subject.topicsCompleted / subject.topicsTotal) * 100)
          : 0;
      return {
        name: subject.name.length > 16 ? `${subject.name.slice(0, 15)}…` : subject.name,
        progress,
      };
    });
  }, [data.subjects]);

  const upcomingList = useMemo(
    () =>
      data.revisionTasks
        .filter((t) => !t.completed)
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
        .slice(0, 5),
    [data.revisionTasks]
  );

  const recentActivity = useMemo(
    () =>
      [...data.sessions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [data.sessions]
  );

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? 'rgba(216,201,238,0.12)' : 'rgba(101,84,119,0.14)';
  const axisColor = isDark ? '#C6B9D8' : '#655477';
  const barPrimary = isDark ? '#B9A5D6' : '#5B447E';
  const barSecondary = isDark ? '#8B70B8' : '#9B84C2';

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="lavender-card p-6 sm:p-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-[#766588] dark:text-[#9E8EB5]">
            {todayFormatted}
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            {data.streakDays}-day study streak
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#2E233B] dark:text-[#F2ECF9] headline-balance">
            {greeting}, {firstName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#655477] dark:text-[#C6B9D8]">
            You have{' '}
            <span className="font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              {stats.upcomingRevisions} upcoming revision{stats.upcomingRevisions === 1 ? '' : 's'}
            </span>{' '}
            and a daily goal of{' '}
            <span className="font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              {data.settings.dailyStudyGoalHours}h
            </span>
            .
          </p>
        </div>

        <div className="max-w-sm rounded-2xl bg-[#F4EFFB] dark:bg-[#271F35] px-5 py-4 border border-[#655477]/12 dark:border-[#D8C9EE]/12">
          <p className="text-sm leading-relaxed text-[#4A3768] dark:text-[#E7DEF5]">
            “{quote.quote}”
          </p>
          <p className="mt-1.5 text-xs text-[#766588] dark:text-[#9E8EB5]">{quote.author}</p>
        </div>
      </div>

      {/* Six Statistic Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Study Hours"
          value={`${stats.totalHours}h`}
          helper="All logged sessions"
          icon={Clock}
          onClick={() => onNavigate('tracker')}
        />
        <StatCard
          label="Topics Completed"
          value={`${stats.topicsCompleted}/${stats.topicsTotal}`}
          helper="Across active subjects"
          icon={BookOpen}
          onClick={() => onNavigate('tracker')}
        />
        <StatCard
          label="Learning Progress"
          value={`${stats.learningProgress}%`}
          helper="Syllabus completion rate"
          icon={TrendingUp}
          onClick={() => onNavigate('tracker')}
        />
        <StatCard
          label="Knowledge Retention"
          value={data.retentionTopics.length > 0 ? `${stats.avgRetention}%` : '—'}
          helper="Demo prediction baseline"
          icon={Brain}
          onClick={() => onNavigate('retention')}
        />
        <StatCard
          label="Upcoming Revisions"
          value={stats.upcomingRevisions}
          helper="Pending planner tasks"
          icon={CalendarClock}
          onClick={() => onNavigate('planner')}
        />
        <StatCard
          label="Quiz Performance"
          value={data.quizAttempts.length > 0 ? `${stats.avgQuiz}%` : '—'}
          helper={`${data.quizAttempts.length} quiz attempt${data.quizAttempts.length === 1 ? '' : 's'}`}
          icon={Award}
          onClick={() => onNavigate('quiz')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="lavender-card p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Weekly Study Progress
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                Hours logged per day this week
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap shrink-0"
            >
              Open tracker
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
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
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(185,165,214,0.08)' : 'rgba(216,201,238,0.3)' }}
                  contentStyle={{
                    backgroundColor: isDark ? '#271F35' : '#FFFFFF',
                    border: `1px solid ${gridStroke}`,
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: isDark ? '#F2ECF9' : '#2E233B',
                  }}
                />
                <Bar dataKey="hours" name="Study hours" fill={barPrimary} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lavender-card p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Subject-wise Progress
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                Completed topics percentage by subject
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap shrink-0"
            >
              Manage subjects
            </button>
          </div>
          {subjectChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              Add your first subject in Study Tracker to see progress.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subjectChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(185,165,214,0.08)' : 'rgba(216,201,238,0.3)' }}
                    contentStyle={{
                      backgroundColor: isDark ? '#271F35' : '#FFFFFF',
                      border: `1px solid ${gridStroke}`,
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: isDark ? '#F2ECF9' : '#2E233B',
                    }}
                  />
                  <Bar
                    dataKey="progress"
                    name="Completion"
                    fill={barSecondary}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Upcoming Revisions & Recent Study Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="lavender-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              Upcoming Revisions
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap shrink-0"
            >
              View planner
            </button>
          </div>
          {upcomingList.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              All scheduled revisions are complete. Nice work!
            </div>
          ) : (
            <ul className="divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
              {upcomingList.map((task) => (
                <li key={task.id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-1">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={`Mark ${task.topic} complete`}
                    className="mt-0.5 text-[#766588] hover:text-[#5B447E] dark:text-[#9E8EB5] dark:hover:text-[#D8C9EE] transition-colors shrink-0"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#2E233B] dark:text-[#F2ECF9] truncate">
                      {task.topic}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#766588] dark:text-[#9E8EB5]">
                      <span>{task.subjectName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(task.scheduledDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{task.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          task.priority === 'High'
                            ? 'font-semibold text-rose-700 dark:text-rose-300'
                            : task.priority === 'Medium'
                              ? 'font-semibold text-amber-700 dark:text-amber-300'
                              : 'font-medium text-emerald-700 dark:text-emerald-300'
                        }
                      >
                        {task.priority} priority
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lavender-card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              Recent Study Activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap shrink-0"
            >
              Log session
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              No study sessions logged yet. Start the timer or add a manual entry.
            </div>
          ) : (
            <ul className="divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
              {recentActivity.map((session) => (
                <li key={session.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-[#2E233B] dark:text-[#F2ECF9]">
                      {session.topic}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#5B447E] dark:text-[#B9A5D6] tabular-nums whitespace-nowrap shrink-0">
                      {formatDuration(session.durationMinutes)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#766588] dark:text-[#9E8EB5]">
                    <span>{session.subjectName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(session.date)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
