import { StudentWorkspaceData, UserSettings } from '../types';
import { addDays, toISODate } from '../utils/date';

/**
 * Database Service (Modular Persistence Layer)
 * --------------------------------------------
 * Stores each student's subjects, study sessions, retention factors,
 * revision tasks, quiz attempts, and settings isolated by user ID in localStorage.
 *
 * Team members can later replace loadWorkspace / saveWorkspace with real API or
 * SQL/Firestore calls without touching any UI components.
 */

const WORKSPACE_PREFIX = 'learnsmart_workspace_v1_';

export const DEFAULT_SETTINGS: UserSettings = {
  appearance: 'light',
  dailyStudyGoalHours: 3,
  preferredSessionMinutes: 45,
  preferredRevisionFrequency: 'Every 2 Days',
  preferredDifficulty: 'Medium',
  notifications: {
    revisionReminders: true,
    studyGoalReminders: true,
    quizCompletionNotifications: true,
    weeklyProgressSummaries: true,
  },
  aiResponseStyle: 'Simple',
};

function createSampleWorkspace(): StudentWorkspaceData {
  const today = new Date();
  const d = (offset: number) => toISODate(addDays(today, offset));

  return {
    subjects: [
      {
        id: 'subj-ml',
        name: 'Machine Learning',
        code: 'CS304',
        color: '#6D4FA1',
        targetHours: 24,
        topicsTotal: 12,
        topicsCompleted: 8,
      },
      {
        id: 'subj-dsa',
        name: 'Data Structures',
        code: 'CS201',
        color: '#8E6FC0',
        targetHours: 20,
        topicsTotal: 14,
        topicsCompleted: 11,
      },
      {
        id: 'subj-dbms',
        name: 'Database Systems',
        code: 'CS302',
        color: '#4F6D9A',
        targetHours: 16,
        topicsTotal: 10,
        topicsCompleted: 6,
      },
      {
        id: 'subj-os',
        name: 'Operating Systems',
        code: 'CS305',
        color: '#5A8A7B',
        targetHours: 18,
        topicsTotal: 11,
        topicsCompleted: 5,
      },
    ],
    sessions: [
      {
        id: 'sess-1',
        subjectId: 'subj-ml',
        subjectName: 'Machine Learning',
        topic: 'Gradient Descent & Learning Rate',
        date: d(0),
        durationMinutes: 65,
        notes: 'Compared batch vs stochastic updates on housing data.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'sess-2',
        subjectId: 'subj-dsa',
        subjectName: 'Data Structures',
        topic: 'Dijkstra Shortest Path',
        date: d(-1),
        durationMinutes: 80,
        notes: 'Practiced min-heap implementation and edge cases.',
        createdAt: addDays(today, -1).toISOString(),
      },
      {
        id: 'sess-3',
        subjectId: 'subj-dbms',
        subjectName: 'Database Systems',
        topic: 'Normalization (1NF to BCNF)',
        date: d(-1),
        durationMinutes: 50,
        notes: 'Solved functional dependency decomposition problems.',
        createdAt: addDays(today, -1).toISOString(),
      },
      {
        id: 'sess-4',
        subjectId: 'subj-os',
        subjectName: 'Operating Systems',
        topic: 'Virtual Memory & Paging',
        date: d(-2),
        durationMinutes: 75,
        notes: 'Reviewed page tables and TLB hit ratio formulas.',
        createdAt: addDays(today, -2).toISOString(),
      },
      {
        id: 'sess-5',
        subjectId: 'subj-ml',
        subjectName: 'Machine Learning',
        topic: 'Decision Trees & Entropy',
        date: d(-3),
        durationMinutes: 90,
        notes: 'Worked through information gain examples manually.',
        createdAt: addDays(today, -3).toISOString(),
      },
      {
        id: 'sess-6',
        subjectId: 'subj-dsa',
        subjectName: 'Data Structures',
        topic: 'Dynamic Programming — Knapsack',
        date: d(-4),
        durationMinutes: 105,
        notes: 'Converted recursive memoization to 1D bottom-up table.',
        createdAt: addDays(today, -4).toISOString(),
      },
      {
        id: 'sess-7',
        subjectId: 'subj-dbms',
        subjectName: 'Database Systems',
        topic: 'ACID Transactions & Locking',
        date: d(-5),
        durationMinutes: 60,
        notes: 'Reviewed 2PL protocol and serializability graphs.',
        createdAt: addDays(today, -5).toISOString(),
      },
      {
        id: 'sess-8',
        subjectId: 'subj-os',
        subjectName: 'Operating Systems',
        topic: 'CPU Scheduling Algorithms',
        date: d(-6),
        durationMinutes: 55,
        notes: 'Compared Round Robin and SRTF turnaround times.',
        createdAt: addDays(today, -6).toISOString(),
      },
      {
        id: 'sess-9',
        subjectId: 'subj-ml',
        subjectName: 'Machine Learning',
        topic: 'Logistic Regression & Regularization',
        date: d(-9),
        durationMinutes: 70,
        notes: 'Derived binary cross-entropy loss gradient.',
        createdAt: addDays(today, -9).toISOString(),
      },
      {
        id: 'sess-10',
        subjectId: 'subj-dsa',
        subjectName: 'Data Structures',
        topic: 'Binary Search Trees & AVL Rotations',
        date: d(-11),
        durationMinutes: 85,
        notes: 'Rehearsed LL, RR, LR, RL balancing cases.',
        createdAt: addDays(today, -11).toISOString(),
      },
      {
        id: 'sess-11',
        subjectId: 'subj-dbms',
        subjectName: 'Database Systems',
        topic: 'B+ Tree Indexing',
        date: d(-14),
        durationMinutes: 60,
        notes: 'Sketched node split insertions of order 4.',
        createdAt: addDays(today, -14).toISOString(),
      },
      {
        id: 'sess-12',
        subjectId: 'subj-os',
        subjectName: 'Operating Systems',
        topic: 'Deadlock Detection & Banker’s Algorithm',
        date: d(-18),
        durationMinutes: 70,
        notes: 'Checked safe sequence examples for exam prep.',
        createdAt: addDays(today, -18).toISOString(),
      },
    ],
    retentionTopics: [
      {
        id: 'ret-1',
        subjectId: 'subj-ml',
        subjectName: 'Machine Learning',
        topic: 'Gradient Descent & Learning Rate',
        lastStudiedDate: d(0),
        revisionsCount: 4,
        previousQuizScore: 88,
        difficulty: 'Medium',
        studyDurationMinutes: 140,
      },
      {
        id: 'ret-2',
        subjectId: 'subj-dsa',
        subjectName: 'Data Structures',
        topic: 'Dijkstra Shortest Path',
        lastStudiedDate: d(-1),
        revisionsCount: 3,
        previousQuizScore: 84,
        difficulty: 'Medium',
        studyDurationMinutes: 120,
      },
      {
        id: 'ret-3',
        subjectId: 'subj-dbms',
        subjectName: 'Database Systems',
        topic: 'Normalization (1NF to BCNF)',
        lastStudiedDate: d(-6),
        revisionsCount: 1,
        previousQuizScore: 62,
        difficulty: 'Hard',
        studyDurationMinutes: 50,
      },
      {
        id: 'ret-4',
        subjectId: 'subj-os',
        subjectName: 'Operating Systems',
        topic: 'Virtual Memory & Paging',
        lastStudiedDate: d(-8),
        revisionsCount: 1,
        previousQuizScore: 58,
        difficulty: 'Hard',
        studyDurationMinutes: 75,
      },
      {
        id: 'ret-5',
        subjectId: 'subj-dsa',
        subjectName: 'Data Structures',
        topic: 'Dynamic Programming — Knapsack',
        lastStudiedDate: d(-4),
        revisionsCount: 2,
        previousQuizScore: 76,
        difficulty: 'Hard',
        studyDurationMinutes: 155,
      },
      {
        id: 'ret-6',
        subjectId: 'subj-dbms',
        subjectName: 'Database Systems',
        topic: 'B+ Tree Indexing',
        lastStudiedDate: d(-11),
        revisionsCount: 1,
        previousQuizScore: 54,
        difficulty: 'Medium',
        studyDurationMinutes: 60,
      },
    ],
    revisionTasks: [
      {
        id: 'task-1',
        topic: 'Virtual Memory & Paging',
        subjectName: 'Operating Systems',
        scheduledDate: d(0),
        durationMinutes: 45,
        priority: 'High',
        autoSuggestedPriority: 'High',
        completed: false,
        source: 'retention_alert',
        notes: 'Focus on page replacement algorithms (LRU vs FIFO).',
      },
      {
        id: 'task-2',
        topic: 'B+ Tree Indexing',
        subjectName: 'Database Systems',
        scheduledDate: d(1),
        durationMinutes: 35,
        priority: 'High',
        autoSuggestedPriority: 'High',
        completed: false,
        source: 'retention_alert',
        notes: 'Practice split and merge diagrams.',
      },
      {
        id: 'task-3',
        topic: 'Normalization (1NF to BCNF)',
        subjectName: 'Database Systems',
        scheduledDate: d(2),
        durationMinutes: 40,
        priority: 'Medium',
        autoSuggestedPriority: 'Medium',
        completed: false,
        source: 'ai_recommended',
        notes: 'Review lossless join and dependency preservation.',
      },
      {
        id: 'task-4',
        topic: 'Dynamic Programming — Knapsack',
        subjectName: 'Data Structures',
        scheduledDate: d(3),
        durationMinutes: 50,
        priority: 'Medium',
        autoSuggestedPriority: 'Medium',
        completed: false,
        source: 'manual',
      },
      {
        id: 'task-5',
        topic: 'Gradient Descent & Learning Rate',
        subjectName: 'Machine Learning',
        scheduledDate: d(-1),
        durationMinutes: 30,
        priority: 'Low',
        autoSuggestedPriority: 'Low',
        completed: true,
        completedAt: addDays(today, -1).toISOString(),
        source: 'ai_recommended',
      },
    ],
    quizAttempts: [
      {
        id: 'quiz-1',
        quizTitle: 'Gradient Descent & Optimization',
        topic: 'Machine Learning',
        score: 9,
        total: 10,
        percentage: 90,
        completedAt: addDays(today, -1).toISOString(),
        source: 'demo',
        weakTopics: ['Learning rate decay'],
        subtopicScores: [
          { subtopic: 'Cost functions', correct: 3, total: 3 },
          { subtopic: 'Batch vs SGD', correct: 4, total: 4 },
          { subtopic: 'Learning rate decay', correct: 2, total: 3 },
        ],
      },
      {
        id: 'quiz-2',
        quizTitle: 'Graph Shortest Paths',
        topic: 'Data Structures',
        score: 8,
        total: 10,
        percentage: 80,
        completedAt: addDays(today, -3).toISOString(),
        source: 'demo',
        weakTopics: ['Negative edge weights'],
        subtopicScores: [
          { subtopic: 'Dijkstra', correct: 4, total: 4 },
          { subtopic: 'Priority Queue', correct: 3, total: 3 },
          { subtopic: 'Negative edge weights', correct: 1, total: 3 },
        ],
      },
      {
        id: 'quiz-3',
        quizTitle: 'SQL & Normalization Check',
        topic: 'Database Systems',
        score: 6,
        total: 10,
        percentage: 60,
        completedAt: addDays(today, -6).toISOString(),
        source: 'demo',
        weakTopics: ['BCNF decomposition', 'Transitive dependencies'],
        subtopicScores: [
          { subtopic: '1NF & 2NF', correct: 3, total: 3 },
          { subtopic: '3NF', correct: 2, total: 3 },
          { subtopic: 'BCNF decomposition', correct: 1, total: 4 },
        ],
      },
    ],
    settings: { ...DEFAULT_SETTINGS },
    streakDays: 7,
    lastUpdated: new Date().toISOString(),
  };
}

function createEmptyStarterWorkspace(): StudentWorkspaceData {
  return {
    subjects: [
      {
        id: `subj-${Date.now()}-1`,
        name: 'General Studies',
        code: 'GEN101',
        color: '#6D4FA1',
        targetHours: 10,
        topicsTotal: 6,
        topicsCompleted: 0,
      },
    ],
    sessions: [],
    retentionTopics: [],
    revisionTasks: [],
    quizAttempts: [],
    settings: { ...DEFAULT_SETTINGS },
    streakDays: 0,
    lastUpdated: new Date().toISOString(),
  };
}

export function loadWorkspace(userId: string, seedDemoData = false): StudentWorkspaceData {
  try {
    const raw = localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as StudentWorkspaceData;
      return {
        ...parsed,
        settings: {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          notifications: {
            ...DEFAULT_SETTINGS.notifications,
            ...(parsed.settings?.notifications ?? {}),
          },
        },
      };
    }
  } catch {
    // Fall back to fresh workspace
  }

  const initial = seedDemoData || userId === 'demo-student-ananya'
    ? createSampleWorkspace()
    : createEmptyStarterWorkspace();
  saveWorkspace(userId, initial);
  return initial;
}

export function saveWorkspace(userId: string, data: StudentWorkspaceData): void {
  const updated: StudentWorkspaceData = {
    ...data,
    lastUpdated: new Date().toISOString(),
  };
  localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(updated));
}

export function resetToSampleWorkspace(userId: string): StudentWorkspaceData {
  const sample = createSampleWorkspace();
  saveWorkspace(userId, sample);
  return sample;
}
