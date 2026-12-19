import React, { useCallback, useEffect, useState } from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import {
  NavSection,
  PriorityLevel,
  QuizAttempt,
  RetentionTopic,
  RevisionTask,
  StudentProfile,
  StudentWorkspaceData,
  StudySession,
  Subject,
  UserSettings,
} from './types';
import {
  getActiveSessionProfile,
  logoutStudent,
  updateStudentProfile,
} from './services/authService';
import { loadWorkspace, resetToSampleWorkspace, saveWorkspace } from './services/dbService';
import { applyAppearanceMode, watchSystemTheme } from './utils/theme';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { StudyTracker } from './pages/StudyTracker';
import { RetentionPredictor } from './pages/RetentionPredictor';
import { RevisionPlanner } from './pages/RevisionPlanner';
import { AIQuizGenerator } from './pages/AIQuizGenerator';
import { Profile } from './pages/Profile';
import { Settings } from './pages/Settings';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  tracker: 'Study Tracker',
  retention: 'Retention Predictor',
  planner: 'Revision Planner',
  quiz: 'AI Quiz Generator',
  profile: 'Profile',
  settings: 'Settings',
};

export default function App() {
  const [student, setStudent] = useState<StudentProfile | null>(() => getActiveSessionProfile());
  const [workspace, setWorkspace] = useState<StudentWorkspaceData | null>(() => {
    const active = getActiveSessionProfile();
    return active ? loadWorkspace(active.id) : null;
  });
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [, forceThemeRefresh] = useState(0);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const appearance = workspace?.settings.appearance ?? 'light';

  useEffect(() => {
    applyAppearanceMode(appearance);
    return watchSystemTheme(appearance, () => forceThemeRefresh((n) => n + 1));
  }, [appearance]);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  const persistWorkspace = useCallback(
    (updater: (prev: StudentWorkspaceData) => StudentWorkspaceData) => {
      if (!student) return;
      setWorkspace((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        saveWorkspace(student.id, next);
        return next;
      });
    },
    [student]
  );

  const handleAuthenticated = (profile: StudentProfile, isDemo = false) => {
    setStudent(profile);
    const loaded = loadWorkspace(profile.id, isDemo);
    setWorkspace(loaded);
    setActiveSection('dashboard');
    applyAppearanceMode(loaded.settings.appearance);
  };

  const handleLogout = () => {
    logoutStudent();
    setStudent(null);
    setWorkspace(null);
    setActiveSection('dashboard');
  };

  const handleQuickToggleTheme = () => {
    if (!workspace) return;
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    const nextMode = isCurrentlyDark ? 'light' : 'dark';
    persistWorkspace((prev) => ({
      ...prev,
      settings: { ...prev.settings, appearance: nextMode },
    }));
  };

  // Workspace mutation handlers
  const handleAddSession = (session: Omit<StudySession, 'id' | 'createdAt'>) => {
    persistWorkspace((prev) => ({
      ...prev,
      sessions: [
        { ...session, id: `sess-${Date.now()}`, createdAt: new Date().toISOString() },
        ...prev.sessions,
      ],
      streakDays: Math.max(prev.streakDays, 1),
    }));
  };

  const handleDeleteSession = (id: string) => {
    persistWorkspace((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
  };

  const handleAddSubject = (subject: Omit<Subject, 'id'>) => {
    persistWorkspace((prev) => ({
      ...prev,
      subjects: [...prev.subjects, { ...subject, id: `subj-${Date.now()}` }],
    }));
  };

  const handleUpdateSubject = (subject: Subject) => {
    persistWorkspace((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subject.id ? subject : s)),
    }));
  };

  const handleDeleteSubject = (id: string) => {
    persistWorkspace((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
    }));
  };

  const handleUpdateRetentionTopic = (updated: RetentionTopic) => {
    persistWorkspace((prev) => ({
      ...prev,
      retentionTopics: prev.retentionTopics.map((t) => (t.id === updated.id ? updated : t)),
    }));
  };

  const handleAddRetentionTopic = (topic: Omit<RetentionTopic, 'id'>) => {
    persistWorkspace((prev) => ({
      ...prev,
      retentionTopics: [...prev.retentionTopics, { ...topic, id: `ret-${Date.now()}` }],
    }));
  };

  const handleAddRevisionTask = (task: Omit<RevisionTask, 'id'>) => {
    persistWorkspace((prev) => ({
      ...prev,
      revisionTasks: [...prev.revisionTasks, { ...task, id: `task-${Date.now()}-${Math.floor(Math.random() * 1000)}` }],
    }));
  };

  const handleToggleTask = (id: string) => {
    persistWorkspace((prev) => ({
      ...prev,
      revisionTasks: prev.revisionTasks.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      ),
    }));
  };

  const handleUpdateTaskPriority = (id: string, priority: PriorityLevel) => {
    persistWorkspace((prev) => ({
      ...prev,
      revisionTasks: prev.revisionTasks.map((t) => (t.id === id ? { ...t, priority } : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    persistWorkspace((prev) => ({
      ...prev,
      revisionTasks: prev.revisionTasks.filter((t) => t.id !== id),
    }));
  };

  const handleSaveQuizAttempt = (attempt: QuizAttempt) => {
    persistWorkspace((prev) => ({
      ...prev,
      quizAttempts: [attempt, ...prev.quizAttempts],
    }));
  };

  const handleSaveSettings = (nextSettings: UserSettings) => {
    persistWorkspace((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
    applyAppearanceMode(nextSettings.appearance);
  };

  const handleUpdateProfile = (updated: StudentProfile) => {
    const saved = updateStudentProfile(updated);
    setStudent(saved);
  };

  const handleResetDemoData = () => {
    if (!student) return;
    const sample = resetToSampleWorkspace(student.id);
    setWorkspace(sample);
    applyAppearanceMode(sample.settings.appearance);
  };

  if (!student || !workspace) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-[#EDE7F6] dark:bg-[#15111D] text-[#2E233B] dark:text-[#F2ECF9]">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        student={student}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-60 flex min-h-screen flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#655477]/12 dark:border-[#D8C9EE]/12 bg-[#EDE7F6]/90 dark:bg-[#15111D]/90 backdrop-blur-md px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-[#655477] hover:bg-[#D8C9EE]/60 dark:text-[#C6B9D8] dark:hover:bg-[#2B213A] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-lg font-semibold text-[#2E233B] dark:text-[#F2ECF9] whitespace-nowrap">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleQuickToggleTheme}
              aria-label="Toggle light or dark mode"
              title="Toggle appearance"
              className="rounded-xl border border-[#655477]/16 dark:border-[#D8C9EE]/16 bg-white/80 dark:bg-[#1F192A] p-2 text-[#5B447E] dark:text-[#D8C9EE] hover:bg-white dark:hover:bg-[#2B213A] transition-colors"
            >
              {document.documentElement.classList.contains('dark') ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-8 sm:py-7">
          {activeSection === 'dashboard' && (
            <Dashboard
              student={student}
              data={workspace}
              onNavigate={setActiveSection}
              onToggleTask={handleToggleTask}
            />
          )}

          {activeSection === 'tracker' && (
            <StudyTracker
              subjects={workspace.subjects}
              sessions={workspace.sessions}
              onAddSession={handleAddSession}
              onDeleteSession={handleDeleteSession}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              notify={notify}
            />
          )}

          {activeSection === 'retention' && (
            <RetentionPredictor
              subjects={workspace.subjects}
              topics={workspace.retentionTopics}
              onUpdateTopic={handleUpdateRetentionTopic}
              onAddTopic={handleAddRetentionTopic}
              onScheduleRevision={handleAddRevisionTask}
              notify={notify}
            />
          )}

          {activeSection === 'planner' && (
            <RevisionPlanner
              subjects={workspace.subjects}
              retentionTopics={workspace.retentionTopics}
              tasks={workspace.revisionTasks}
              onAddTask={handleAddRevisionTask}
              onToggleTask={handleToggleTask}
              onUpdatePriority={handleUpdateTaskPriority}
              onDeleteTask={handleDeleteTask}
              notify={notify}
            />
          )}

          {activeSection === 'quiz' && (
            <AIQuizGenerator
              defaultStyle={workspace.settings.aiResponseStyle}
              defaultDifficulty={workspace.settings.preferredDifficulty}
              attempts={workspace.quizAttempts}
              onSaveAttempt={handleSaveQuizAttempt}
              onScheduleRevision={handleAddRevisionTask}
              notify={notify}
            />
          )}

          {activeSection === 'profile' && (
            <Profile
              student={student}
              data={workspace}
              onUpdateProfile={handleUpdateProfile}
              notify={notify}
            />
          )}

          {activeSection === 'settings' && (
            <Settings
              settings={workspace.settings}
              onSaveSettings={handleSaveSettings}
              onResetDemoData={handleResetDemoData}
              notify={notify}
            />
          )}
        </main>
      </div>

      {/* Transient Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg transition-opacity ${
            toast.type === 'error'
              ? 'bg-rose-700 text-white'
              : 'bg-[#2E233B] text-white dark:bg-[#D8C9EE] dark:text-[#2E233B]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
