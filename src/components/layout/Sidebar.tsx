import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  FolderTree,
  GraduationCap,
  RotateCcw,
  BarChart3,
  Database,
  Settings,
  ChevronLeft,
  ChevronRight,
  BookOpenCheck,
  BookOpen,
  Shield,
  Home,
  CalendarDays,
  Target,
  Bookmark,
  NotebookPen,
  ListChecks,
  History,
  Calendar,
  Sliders,
  AlertOctagon,
  PlayCircle,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { useApp } from '@/context/AppContext';
import { useExamStage } from '@/context/ExamStageContext';
import { useTheme } from '@/context/ThemeContext';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavigationItem {
  label: string;
  path: string;
  icon: React.FC<{ className?: string }>;
  badge?: string;
}

interface NavigationGroup {
  id: string;
  label: string;
  items: NavigationItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed: desktopCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const isCollapsed = desktopCollapsed && !isMobileOpen;
  const drawer = React.useRef<HTMLDialogElement>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set(['analytics', 'management']));

  React.useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (isMobileOpen && !dialog.open) dialog.showModal();
    else if (!isMobileOpen && dialog.open) dialog.close();
  }, [isMobileOpen]);

  React.useEffect(() => {
    if (!isMobileOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => {
      if (desktop.matches) onCloseMobile();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [isMobileOpen, onCloseMobile]);

  const location = useLocation();
  const navigate = useNavigate();
  const { totalQuestionsCount, profile, lastInProgressAttempt, bookmarks, preferences } = useApp();
  const { clearStage } = useExamStage();
  const routeStage = location.pathname.split('/')[1];
  const track = routeStage === 'ccee' || routeStage === 'cmce' ? routeStage : preferences.preferredTrack || 'ccee';
  const { theme } = useTheme();

  const handleGoHome = () => {
    clearStage();
    navigate('/');
    onCloseMobile();
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const groups: NavigationGroup[] = [
    {
      id: 'workspace',
      label: 'Workspace',
      items: [
        { label: 'Dashboard', path: '/', icon: Home },
        { label: "Today's Plan", path: '/planner', icon: CalendarDays },
        {
          label: 'Continue Learning',
          path: lastInProgressAttempt ? `/quiz/${lastInProgressAttempt.id}` : '/overview',
          icon: lastInProgressAttempt ? PlayCircle : LayoutDashboard,
          badge: lastInProgressAttempt ? 'Live' : undefined,
        },
      ],
    },
    {
      id: 'examination',
      label: 'Examination',
      items: [
        { label: 'CCEE Track', path: '/ccee', icon: Shield },
        { label: 'CMCE Track', path: '/cmce', icon: BookOpen },
        { label: 'Mock Examinations', path: `/${track}/exam`, icon: GraduationCap },
        { label: 'CCEE Readiness', path: '/ccee/readiness', icon: Target },
      ],
    },
    {
      id: 'study',
      label: 'Study',
      items: [
        { label: 'Adaptive Practice', path: `/${track}/adaptive`, icon: Sparkles },
        { label: 'Custom Practice', path: `/${track}/practice`, icon: Sliders },
        { label: 'Topic Explorer', path: `/${track}/topics`, icon: FolderTree },
        { label: 'Syllabus Tracker', path: '/syllabus', icon: ListChecks },
      ],
    },
    {
      id: 'revision',
      label: 'Revision',
      items: [
        { label: 'Revision Center', path: '/revision', icon: RotateCcw },
        { label: 'Error Notebook', path: '/error-notebook', icon: AlertOctagon },
        {
          label: 'Bookmarks',
          path: '/bookmarks',
          icon: Bookmark,
          badge: bookmarks.size > 0 ? String(bookmarks.size) : undefined,
        },
        { label: 'Personal Notes', path: '/notes', icon: NotebookPen },
      ],
    },
    {
      id: 'analytics',
      label: 'Analytics',
      items: [
        { label: 'Study Analytics', path: '/analytics', icon: BarChart3 },
        { label: 'Mock History', path: '/mock-history', icon: History },
        { label: 'Study Calendar', path: '/calendar', icon: Calendar },
      ],
    },
    {
      id: 'management',
      label: 'Management',
      items: [
        {
          label: 'Question Bank',
          path: '/question-bank',
          icon: Database,
          badge: totalQuestionsCount > 0 ? totalQuestionsCount.toLocaleString() : undefined,
        },
        { label: 'Settings', path: '/settings', icon: Settings },
      ],
    },
  ];

  const renderNavItem = (item: NavigationItem) => {
    const Icon = item.icon;
    const isActive =
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname === item.path;

    const activeStyles =
      theme === 'dark'
        ? isActive
          ? 'bg-nexus-elevated text-white font-semibold border-l-2 border-nexus-cyan pl-2.5'
          : 'text-nexus-text-secondary hover:text-white hover:bg-nexus-elevated/40'
        : isActive
        ? 'bg-nexus-surface text-nexus-text font-semibold shadow-subtle border border-nexus-border'
        : 'text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated/60';

    return (
      <NavLink
        key={item.label}
        to={item.path}
        end
        onClick={onCloseMobile}
        className={`nexus-nav-item flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 group relative ${isCollapsed ? 'justify-center !px-0' : ''} ${activeStyles}`}
        title={isCollapsed ? item.label : undefined}
        aria-current={isActive ? 'page' : undefined}
      >
        <Icon
          className={`w-4 h-4 flex-shrink-0 transition-colors ${
            isActive
              ? theme === 'dark'
                ? 'text-nexus-cyan'
                : 'text-nexus-accent'
              : 'text-nexus-text-muted group-hover:text-nexus-text'
          }`}
        />
        {!isCollapsed && (
          <div className="flex-1 flex items-center justify-between min-w-0">
            <span className="truncate">{item.label}</span>
            {item.badge && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-nexus-elevated text-nexus-accent border border-nexus-border shrink-0 ml-1">
                {item.badge}
              </span>
            )}
          </div>
        )}
      </NavLink>
    );
  };

  const content = (
    <div className="flex flex-col h-full bg-nexus-sidebar border-r border-nexus-border select-none">
      {/* Brand Header */}
      <div className={`flex items-center justify-between border-b border-nexus-border shrink-0 ${isCollapsed ? "h-20 flex-col px-1 py-2" : "h-14 px-4"}`}>
        <button
          type="button"
          onClick={handleGoHome}
          className="flex items-center gap-2.5 overflow-hidden group focus-visible:outline-none cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-nexus-accent flex items-center justify-center text-white dark:text-[#101316] shadow-subtle group-hover:opacity-90 transition-opacity flex-shrink-0">
            <BookOpenCheck className="w-4 h-4" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 text-left">
              <span className="font-bold text-sm tracking-wide text-nexus-text block leading-none">
                {APP_CONFIG.shortName}
              </span>
              <span className="text-[10px] font-mono text-nexus-accent font-medium block truncate mt-0.5">
                CCEE &amp; CMCE
              </span>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-md text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated transition-colors cursor-pointer"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav aria-label="Primary study navigation" className="flex-1 overflow-y-auto px-2 py-3 space-y-2">
        {groups.map((grp) => {
          const hasCurrentPage = grp.items.some((item) => item.path === location.pathname);
          const isGroupCollapsed = !isCollapsed && !hasCurrentPage && collapsedGroups.has(grp.id);
          return (
            <div key={grp.id}>
              {isCollapsed ? (
                <div className="pt-1.5 border-t border-nexus-border/40 my-1 first:border-t-0" />
              ) : (
                <button
                  type="button"
                  onClick={() => toggleGroup(grp.id)}
                  className="w-full px-3 pt-2.5 pb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-nexus-text-muted hover:text-nexus-text transition-colors cursor-pointer"
                  aria-expanded={!isGroupCollapsed}
                >
                  <span>{grp.label}</span>
                  <span className="text-[9px]">{isGroupCollapsed ? '+' : '−'}</span>
                </button>
              )}
              {!isGroupCollapsed && <div className="space-y-0.5">{grp.items.map(renderNavItem)}</div>}
            </div>
          );
        })}
      </nav>

      {/* Bottom Profile Card */}
      {!isCollapsed && (
        <div className="p-3 m-2 rounded-xl bg-nexus-elevated/40 border border-nexus-border/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${profile.avatarBgClass}`}
              aria-hidden="true"
            >
              {profile.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-nexus-text truncate">{profile.displayName}</div>
              <div className="text-[10px] font-mono text-nexus-text-muted truncate">{profile.role}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block fixed left-0 top-0 bottom-0 z-40 transition-all duration-200 ${
          isCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {content}
      </aside>

      {/* Mobile Drawer */}
      <dialog
        id="study-navigation"
        className="study-drawer"
        ref={drawer}
        aria-label="Mobile navigation menu"
        onCancel={onCloseMobile}
        onClick={(e) => {
          if (e.target === drawer.current) onCloseMobile();
        }}
      >
        <div className="h-full relative">
          <button
            type="button"
            className="drawer-close"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            ×
          </button>
          {content}
        </div>
      </dialog>
    </>
  );
};
