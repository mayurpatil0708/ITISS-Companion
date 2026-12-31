import React, { useState, useRef, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Moon,
  Sun,
  Bell,
  Menu,
  ChevronRight,
  ChevronDown,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  Settings,
  ArrowLeftRight,
  LogOut,
  WifiOff,
  Keyboard,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useExamStage } from '@/context/ExamStageContext';
import { APP_CONFIG } from '@/config/app.config';
import { PROFILE_LIST } from '@/config/profiles.config';
import { getModuleBySlug } from '@/data/module-registry';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/common/Button';
import { KeyboardShortcutsModal } from '@/components/common/KeyboardShortcutsModal';

interface HeaderProps {
  onToggleSidebar: () => void;
  isMobileSidebarOpen: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, isMobileSidebarOpen }) => {
  const {
    setCommandPaletteOpen,
    notifications,
    dismissNotification,
    profile,
    preferences,
    lastInProgressAttempt,
  } = useApp();
  const { logout, switchProfile, authMode } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { currentStage } = useExamStage();
  const location = useLocation();
  const navigate = useNavigate();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [pendingAction, setPendingAction] = useState<'logout' | 'switch' | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  const notifRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const otherProfile = PROFILE_LIST.find((p) => p.id !== profile.id) || PROFILE_LIST[0];
  const hasActiveExam = lastInProgressAttempt?.mode === 'exam' && !lastInProgressAttempt.isCompleted;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const executePendingAction = async (action: 'logout' | 'switch') => {
    setPendingAction(null);
    setShowProfileMenu(false);
    if (action === 'switch') {
      await switchProfile(otherProfile.id);
    } else {
      await logout();
    }
    navigate('/login', { replace: true });
  };

  const requestLeave = (action: 'logout' | 'switch') => {
    setShowProfileMenu(false);
    if (hasActiveExam && preferences.confirmBeforeLogout !== false) {
      setPendingAction(action);
      return;
    }
    void executePendingAction(action);
  };

  const buildBreadcrumbs = () => {
    const crumbs: { label: string; path: string }[] = [
      { label: APP_CONFIG.shortName, path: '/' },
    ];
    const pathSegments = location.pathname.split('/').filter(Boolean);
    if (pathSegments.length === 0) return crumbs;

    if (pathSegments[0] === 'cmce' || pathSegments[0] === 'ccee') {
      crumbs.push({ label: pathSegments[0].toUpperCase(), path: `/${pathSegments[0]}` });
      if (pathSegments[1]) {
        const mod = getModuleBySlug(pathSegments[1]);
        if (mod) {
          crumbs.push({ label: mod.shortName, path: `/${pathSegments[0]}/${pathSegments[1]}` });
          if (pathSegments[2]) {
            const toolLabel = pathSegments[2].charAt(0).toUpperCase() + pathSegments[2].slice(1).replace(/-/g, ' ');
            crumbs.push({ label: toolLabel, path: `/${pathSegments.slice(0, 3).join('/')}` });
          }
        } else {
          const toolLabel = pathSegments[1].charAt(0).toUpperCase() + pathSegments[1].slice(1).replace(/-/g, ' ');
          crumbs.push({ label: toolLabel, path: `/${pathSegments.slice(0, 2).join('/')}` });
        }
      }
    } else {
      pathSegments.forEach((seg, idx) => {
        const url = `/${pathSegments.slice(0, idx + 1).join('/')}`;
        const label = seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ');
        crumbs.push({ label, path: url });
      });
    }
    return crumbs;
  };

  const breadcrumbs = buildBreadcrumbs();

  return (
    <>
      <header className="h-14 border-b border-nexus-border bg-nexus-glass backdrop-blur-xl glass-sheen sticky top-0 z-30 flex items-center justify-between px-3 sm:px-6 transition-colors duration-200 safe-top">
        {/* Left: Mobile Toggle & Breadcrumbs */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-1.5 rounded-lg text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated transition-colors"
            aria-label="Toggle Navigation Menu"
            aria-controls="study-navigation"
            aria-expanded={isMobileSidebarOpen}
          >
            <Menu className="w-5 h-5" />
          </button>

          <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-nexus-text-secondary font-medium truncate">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.path + idx}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-nexus-text-muted shrink-0" />}
                  {isLast ? (
                    <span className="font-semibold text-nexus-text truncate">{crumb.label}</span>
                  ) : (
                    <Link to={crumb.path} className="hover:text-nexus-text transition-colors shrink-0">
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Right: Offline indicator, Search, Shortcuts, Theme, Notifications, Profile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {!isOnline && (
            <span
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-500"
              role="status"
            >
              <WifiOff className="w-3 h-3" />
              <span className="hidden md:inline">Offline</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex items-center gap-2 px-2.5 sm:px-3.5 py-1.5 text-xs rounded-full bg-nexus-elevated/80 border border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:border-nexus-border-strong transition-all duration-150 cursor-pointer shadow-subtle active:scale-[0.98]"
            aria-label="Search and command palette"
          >
            <Search className="w-3.5 h-3.5 text-nexus-accent" />
            <span className="hidden md:inline font-medium">Search...</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-nexus-surface border border-nexus-border/80 rounded-full text-nexus-text-muted">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="hidden md:inline-flex p-2 rounded-full text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated/80 transition-colors cursor-pointer"
            aria-label="Keyboard shortcuts help"
            title="Keyboard shortcuts (?)"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-nexus-elevated/80 border border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:border-nexus-border-strong transition-all duration-150 cursor-pointer shadow-subtle active:scale-[0.98]"
            aria-label={`Switch to ${theme === 'dark' ? 'Light Editorial' : 'Dark Cinema'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light Editorial' : 'Dark Cinema'} mode`}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden xl:inline font-mono text-[11px]">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-nexus-accent" />
                <span className="hidden xl:inline font-mono text-[11px]">Dark</span>
              </>
            )}
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setShowNotifications((prev) => !prev);
                setShowProfileMenu(false);
              }}
              className="p-2 rounded-full text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated/80 transition-colors relative cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="w-4 h-4" />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-nexus-accent ring-2 ring-nexus-surface" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-nexus-surface border border-nexus-border rounded-2xl shadow-modal z-50 overflow-hidden animate-fadeIn glass-sheen">
                <div className="px-4 py-3 border-b border-nexus-border flex items-center justify-between bg-nexus-bg-secondary">
                  <span className="text-xs font-semibold text-nexus-text">Notifications</span>
                  <span className="text-[11px] font-mono text-nexus-text-muted">{notifications.length} active</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-nexus-border/30">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-xs text-nexus-text-muted">No recent notifications.</div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="p-3 flex items-start gap-2.5 hover:bg-nexus-elevated/40 transition-colors">
                        {n.type === 'success' && <CheckCircle2 className="w-4 h-4 text-nexus-success flex-shrink-0 mt-0.5" />}
                        {n.type === 'warning' && <AlertCircle className="w-4 h-4 text-nexus-warning flex-shrink-0 mt-0.5" />}
                        {n.type === 'error' && <AlertCircle className="w-4 h-4 text-nexus-error flex-shrink-0 mt-0.5" />}
                        {n.type === 'info' && <Info className="w-4 h-4 text-nexus-accent flex-shrink-0 mt-0.5" />}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-nexus-text">{n.title}</p>
                          {n.message && <p className="text-[11px] text-nexus-text-secondary mt-0.5">{n.message}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => dismissNotification(n.id)}
                          className="text-nexus-text-muted hover:text-nexus-text p-0.5 cursor-pointer"
                          aria-label="Dismiss notification"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative pl-1.5 sm:pl-2 border-l border-nexus-border" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((prev) => !prev);
                setShowNotifications(false);
              }}
              data-testid="profile-menu-trigger"
              aria-haspopup="menu"
              aria-expanded={showProfileMenu}
              aria-label={`Account menu for ${profile.displayName}`}
              className="flex items-center gap-2 py-1 px-1.5 rounded-full hover:bg-nexus-elevated/80 transition-colors cursor-pointer"
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow-subtle flex-shrink-0 ${profile.avatarBgClass}`}
                aria-hidden="true"
              >
                {profile.avatarInitials}
              </div>
              <div className="hidden xl:block text-left">
                <div className="text-xs font-semibold text-nexus-text leading-tight">{profile.displayName}</div>
                <div className="text-[10px] font-mono text-nexus-text-muted leading-tight">
                  {currentStage ? `${currentStage.toUpperCase()} Prep` : profile.role}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-nexus-text-muted hidden sm:block" />
            </button>

            {showProfileMenu && (
              <div
                role="menu"
                aria-label="Candidate profile menu"
                className="absolute right-0 mt-2 w-60 bg-nexus-surface border border-nexus-border rounded-2xl shadow-modal z-50 overflow-hidden animate-fadeIn glass-sheen"
              >
                <div className="px-4 py-3 border-b border-nexus-border bg-nexus-bg-secondary flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0 ${profile.avatarBgClass}`}>
                    {profile.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-nexus-text truncate">{profile.displayName}</div>
                    <div className="text-[10px] font-mono text-nexus-text-muted">
                      {authMode === 'supabase' ? 'Supabase Auth' : 'Local Profile Gate'}
                    </div>
                  </div>
                </div>

                <div className="p-1.5 space-y-0.5">
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setShowProfileMenu(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated transition-colors"
                  >
                    <Settings className="w-4 h-4 text-nexus-text-muted" />
                    <span>Profile Settings</span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => requestLeave('switch')}
                    data-testid="switch-profile-button"
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-nexus-text-secondary hover:text-nexus-text hover:bg-nexus-elevated transition-colors cursor-pointer text-left"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-nexus-text-muted" />
                    <span>Switch to {otherProfile.displayName}</span>
                  </button>

                  <div className="my-1 border-t border-nexus-border/60" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => requestLeave('logout')}
                    data-testid="logout-button"
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-nexus-error hover:bg-nexus-error/10 transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Active Examination Leave Confirmation Modal */}
      {pendingAction && (
        <Modal
          isOpen={!!pendingAction}
          onClose={() => setPendingAction(null)}
          title={pendingAction === 'switch' ? 'Switch Profile During Active Exam?' : 'Log Out During Active Exam?'}
          maxWidth="sm"
        >
          <div className="space-y-4 text-xs text-nexus-text-secondary leading-relaxed">
            <p>
              <strong>{profile.displayName}</strong> has an active timed examination in progress (
              <strong>{lastInProgressAttempt?.title}</strong>). Your answers and deadline are saved automatically so you can resume later, though the wall-clock exam timer continues toward its deadline.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPendingAction(null)}>
                Stay in Exam
              </Button>
              <Button variant="danger" size="sm" onClick={() => void executePendingAction(pendingAction)}>
                {pendingAction === 'switch' ? `Switch to ${otherProfile.displayName}` : 'Log Out'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <KeyboardShortcutsModal isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />
    </>
  );
};
