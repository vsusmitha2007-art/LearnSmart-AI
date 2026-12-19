/**
 * Shared TypeScript types for LearnSmart AI.
 * Keeping these in one place makes it easy for every team member
 * (frontend, database, auth, ML model, Gemini quiz) to share the same contracts.
 */

export type NavSection =
  | 'dashboard'
  | 'tracker'
  | 'retention'
  | 'planner'
  | 'quiz'
  | 'profile'
  | 'settings';

export type AppearanceMode = 'light' | 'dark' | 'system';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type AIResponseStyle = 'Simple' | 'Detailed' | 'Exam-oriented';
export type QuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  college: string;
  branch: string;
  year: string;
  avatarUrl: string;
  createdAt: string;
}

export interface StudentAccountRecord {
  profile: StudentProfile;
  /** PBKDF2 / SHA-256 salted password hash (never plain text) */
  passwordHash: string;
  salt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  color: string;
  targetHours: number;
  topicsTotal: number;
  topicsCompleted: number;
}

export interface StudySession {
  id: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  notes?: string;
  createdAt: string;
}

export interface RetentionTopic {
  id: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  lastStudiedDate: string; // YYYY-MM-DD
  revisionsCount: number;
  previousQuizScore: number; // 0-100
  difficulty: DifficultyLevel;
  studyDurationMinutes: number;
}

export interface RetentionPrediction {
  topicId: string;
  retentionPercent: number; // 0-100
  daysSinceLastStudy: number;
  statusLabel: 'Strong' | 'Review Soon' | 'At Risk';
  suggestedPriority: PriorityLevel;
  explanation: string;
  suggestions: string[];
  curve: Array<{ day: string; dayIndex: number; retention: number }>;
  isDemoModel: boolean;
  modelLabel: string;
}

export interface RevisionTask {
  id: string;
  topic: string;
  subjectName: string;
  scheduledDate: string; // YYYY-MM-DD
  durationMinutes: number;
  priority: PriorityLevel;
  autoSuggestedPriority: PriorityLevel;
  completed: boolean;
  completedAt?: string;
  source: 'manual' | 'ai_recommended' | 'retention_alert';
  notes?: string;
}

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subtopic: string;
  difficulty: DifficultyLevel;
}

export interface GeneratedQuiz {
  id: string;
  title: string;
  topic: string;
  questions: QuizQuestion[];
  studyTip: string;
  responseStyle: AIResponseStyle;
  adaptive: boolean;
  timeLimitMinutes: number;
  source: 'gemini' | 'demo';
  generatedAt: string;
}

export interface QuizAttempt {
  id: string;
  quizTitle: string;
  topic: string;
  score: number;
  total: number;
  percentage: number;
  completedAt: string;
  source: 'gemini' | 'demo';
  weakTopics: string[];
  subtopicScores: Array<{ subtopic: string; correct: number; total: number }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  source?: 'gemini' | 'demo';
}

export interface UserSettings {
  appearance: AppearanceMode;
  dailyStudyGoalHours: number;
  preferredSessionMinutes: number;
  preferredRevisionFrequency: 'Daily' | 'Every 2 Days' | 'Every 3 Days' | 'Weekly';
  preferredDifficulty: DifficultyLevel;
  notifications: {
    revisionReminders: boolean;
    studyGoalReminders: boolean;
    quizCompletionNotifications: boolean;
    weeklyProgressSummaries: boolean;
  };
  aiResponseStyle: AIResponseStyle;
}

export interface StudentWorkspaceData {
  subjects: Subject[];
  sessions: StudySession[];
  retentionTopics: RetentionTopic[];
  revisionTasks: RevisionTask[];
  quizAttempts: QuizAttempt[];
  settings: UserSettings;
  streakDays: number;
  lastUpdated: string;
}
