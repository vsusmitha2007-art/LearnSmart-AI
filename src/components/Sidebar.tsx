import React from 'react';
import {
  Brain,
  CalendarClock,
  Clock,
  LayoutDashboard,
  LogOut,
  Settings as SettingsIcon,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { NavSection, StudentProfile } from '../types';
import { AvatarImage } from './AvatarImage';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  student: StudentProfile;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tracker', label: 'Study Tracker', icon: Clock },
  { id: 'retention', label: 'Retention Predictor', icon: Brain },
  { id: 'planner', label: 'Revision Planner', icon: CalendarClock },
  { id: 'quiz', label: 'AI Quiz Generator', icon: Sparkles },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onNavigate,
  student,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#F4EFFB] dark:bg-[#1B1524] border-r border-[#655477]/14 dark:border-[#D8C9EE]/12">
      <div>
        <div className="flex items-center justify-between px-5 py-6">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-[#5B447E] rounded-md"
          >
            <span className="block text-lg font-bold tracking-tight text-[#2E233B] dark:text-[#F2ECF9] whitespace-nowrap">
              LearnSmart AI
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#655477] hover:bg-[#D8C9EE]/60 dark:text-[#C6B9D8] dark:hover:bg-[#2F2540] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-1 space-y-1 px-3" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#5B447E] ${
                  isActive
                    ? 'bg-[#D8C9EE] text-[#2E233B] dark:bg-[#342847] dark:text-[#F2ECF9]'
                    : 'text-[#655477] hover:bg-[#EDE7F6] hover:text-[#2E233B] dark:text-[#C6B9D8] dark:hover:bg-[#261E34] dark:hover:text-[#F2ECF9]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-[#4A3768] dark:text-[#D8C9EE]'
                      : 'text-[#766588] dark:text-[#9E8EB5]'
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Student Profile pinned at bottom */}
      <div className="border-t border-[#655477]/14 dark:border-[#D8C9EE]/12 p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left hover:bg-[#EDE7F6] dark:hover:bg-[#261E34] transition-colors"
          >
            <AvatarImage src={student.avatarUrl} name={student.name} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                {student.name}
              </div>
              <div className="truncate text-xs text-[#766588] dark:text-[#9E8EB5]">
                {student.year}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-2 text-[#655477] hover:bg-[#EDE7F6] hover:text-[#2E233B] dark:text-[#C6B9D8] dark:hover:bg-[#261E34] dark:hover:text-[#F2ECF9] transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative h-full w-64 max-w-[82vw] shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
