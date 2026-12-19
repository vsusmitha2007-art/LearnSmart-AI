/**
 * Date and formatting helpers used across Dashboard, Study Tracker,
 * Retention Predictor, and Revision Planner.
 */

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(base: Date, offset: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d;
}

export function daysBetween(isoDate: string, reference: Date = new Date()): number {
  const parsed = new Date(`${isoDate}T00:00:00`);
  const ref = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const diffMs = ref.getTime() - parsed.getTime();
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDayLabel(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatTimerSeconds(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${String(hrs).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function getCurrentWeekDates(reference: Date = new Date()): string[] {
  const day = reference.getDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = addDays(reference, diffToMonday);
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(monday, i)));
}

export const MOTIVATIONAL_QUOTES: Array<{ quote: string; author: string }> = [
  {
    quote: 'Small daily revisions compound into lasting mastery.',
    author: 'LearnSmart Study Principle',
  },
  {
    quote: 'Testing yourself is the fastest way to discover what truly stuck.',
    author: 'Active Recall Guide',
  },
  {
    quote: 'Consistency beats intensity when building long-term memory.',
    author: 'Spaced Repetition Insight',
  },
  {
    quote: 'Clarity comes from reviewing right before you forget.',
    author: 'Forgetting Curve Note',
  },
];

export function getDailyQuote(date: Date = new Date()): { quote: string; author: string } {
  const index = date.getDate() % MOTIVATIONAL_QUOTES.length;
  return MOTIVATIONAL_QUOTES[index];
}
