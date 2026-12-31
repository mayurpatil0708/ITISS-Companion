import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  BookOpenCheck,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  AlertCircle,
  Sun,
  Moon,
  Check,
  Info,
  Loader2,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/app.config';
import { PROFILE_LIST, ProfileId, getProfileById } from '@/config/profiles.config';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/common/Button';

export const LoginPage: React.FC = () => {
  const {
    login,
    authMode,
    isAuthenticated,
    isAuthReady,
    isSigningIn,
    preselectedProfileId,
    clearPreselectedProfileId,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedProfileId, setSelectedProfileId] = useState<ProfileId>(
    preselectedProfileId || 'mayur'
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const locationState = location.state as { from?: { pathname?: string; search?: string } } | null;
  const fromPath =
    locationState?.from?.pathname &&
    locationState.from.pathname.startsWith('/') &&
    locationState.from.pathname !== '/login'
      ? `${locationState.from.pathname}${locationState.from.search || ''}`
      : '/';

  useEffect(() => {
    if (preselectedProfileId) {
      setSelectedProfileId(preselectedProfileId);
      clearPreselectedProfileId();
    }
  }, [preselectedProfileId, clearPreselectedProfileId]);

  useEffect(() => {
    if (isAuthReady && isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthReady, isAuthenticated, fromPath, navigate]);

  const handleSelectProfile = (id: ProfileId) => {
    setSelectedProfileId(id);
    setPassword('');
    setError(null);
    setTimeout(() => passwordInputRef.current?.focus(), 40);
  };

  const handleProfileKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = PROFILE_LIST[(index + 1) % PROFILE_LIST.length];
      handleSelectProfile(next.id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = PROFILE_LIST[(index - 1 + PROFILE_LIST.length) % PROFILE_LIST.length];
      handleSelectProfile(prev.id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const currentPassword = password;
    if (!currentPassword) {
      setError(`Please enter the password for ${getProfileById(selectedProfileId).displayName}.`);
      passwordInputRef.current?.focus();
      return;
    }

    const result = await login(selectedProfileId, currentPassword);
    if (result.success) {
      setPassword('');
      setShowPassword(false);
      navigate(fromPath, { replace: true });
    } else {
      setError(result.error || 'Authentication failed. Please check your password.');
      passwordInputRef.current?.focus();
    }
  };

  const selectedProfile = getProfileById(selectedProfileId);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-nexus-bg text-nexus-text flex items-center justify-center p-6">
        <Loader2 className="w-6 h-6 animate-spin text-nexus-accent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-nexus-bg text-nexus-text flex flex-col selection:bg-nexus-accent/30 selection:text-white transition-colors duration-200">
      {/* Subtle Ambient Background */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden"
      >
        <div
          className={`absolute -top-32 -left-32 w-96 h-96 rounded-full blur-3xl opacity-15 transition-colors duration-500 ${
            selectedProfileId === 'mayur' ? 'bg-indigo-500' : 'bg-rose-500'
          }`}
        />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-10 bg-nexus-accent" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 h-16">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-nexus-accent flex items-center justify-center text-white dark:text-[#101316] shadow-subtle">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-sm tracking-wide text-nexus-text block leading-none">
              {APP_CONFIG.shortName}
            </span>
            <span className="text-[10px] font-mono text-nexus-accent font-medium block mt-0.5">
              COMPANION
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-nexus-surface border border-nexus-border text-nexus-text-secondary hover:text-nexus-text hover:border-nexus-border-strong transition-all cursor-pointer shadow-subtle"
          aria-label={`Switch to ${theme === 'dark' ? 'Light Editorial' : 'Dark Cinema'} mode`}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline font-mono text-[11px]">Light Editorial</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-nexus-accent" />
              <span className="hidden sm:inline font-mono text-[11px]">Dark Cinema</span>
            </>
          )}
        </button>
      </header>

      {/* Main Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg animate-fadeIn">
          <div className="bg-nexus-surface border border-nexus-border rounded-3xl shadow-modal glass-sheen p-6 sm:p-9 space-y-7">
            {/* Heading */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-nexus-elevated border border-nexus-border text-[11px] font-mono text-nexus-text-secondary">
                <Lock className="w-3 h-3 text-nexus-accent" />
                <span>PGCP-ITISS Dual Candidate Workspace</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-nexus-text">
                Select your study profile
              </h1>
              <p className="text-sm text-nexus-text-secondary max-w-sm mx-auto leading-relaxed">
                Shared access to all CMCE and CCEE question banks with completely independent progress tracking.
              </p>
            </div>

            {/* Profile Selection Cards */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold uppercase tracking-wider text-nexus-text-muted">
                Candidate Profile
              </span>
              <div
                role="radiogroup"
                aria-label="Choose candidate profile"
                className="grid grid-cols-2 gap-3 sm:gap-4"
              >
                {PROFILE_LIST.map((profile, idx) => {
                  const isSelected = selectedProfileId === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      data-testid={`profile-card-${profile.id}`}
                      onClick={() => handleSelectProfile(profile.id)}
                      onKeyDown={(e) => handleProfileKeyDown(e, idx)}
                      className={`relative flex flex-col items-center gap-3 p-4 sm:p-5 rounded-2xl border text-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                        isSelected
                          ? `${profile.cardSelectedClass} shadow-sm`
                          : 'border-nexus-border bg-nexus-bg-secondary hover:bg-nexus-elevated hover:border-nexus-border-strong'
                      }`}
                    >
                      {isSelected && (
                        <span
                          className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center text-white ${
                            profile.id === 'mayur' ? 'bg-indigo-600' : 'bg-rose-600'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div
                        className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-xl sm:text-2xl font-bold shadow-subtle transition-transform duration-200 ${
                          profile.avatarBgClass
                        } ${isSelected ? 'scale-105' : 'opacity-90'}`}
                        aria-hidden="true"
                      >
                        {profile.avatarInitials}
                      </div>
                      <div>
                        <div className="text-base font-bold text-nexus-text">{profile.displayName}</div>
                        <div className="text-[11px] font-mono text-nexus-text-muted mt-0.5">
                          {profile.role}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Hidden username input for browser password-manager & accessibility semantics */}
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={selectedProfile.id}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-password"
                  className="block text-xs font-semibold text-nexus-text"
                >
                  Password for{' '}
                  <span className={selectedProfile.textAccentClass}>
                    {selectedProfile.displayName}
                  </span>
                </label>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    id="profile-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={`Enter ${selectedProfile.displayName}'s password`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    disabled={isSigningIn}
                    className={`w-full pl-4 pr-11 py-3 rounded-xl bg-nexus-elevated border text-sm text-nexus-text placeholder:text-nexus-text-muted focus:outline-none focus:ring-2 transition-colors ${
                      error
                        ? 'border-nexus-error focus:ring-nexus-error/40'
                        : selectedProfileId === 'mayur'
                        ? 'border-nexus-border focus:border-indigo-500 focus:ring-indigo-500/30'
                        : 'border-nexus-border focus:border-rose-500 focus:ring-rose-500/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-nexus-text-muted hover:text-nexus-text transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  id="login-error"
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-xl border border-nexus-error/40 bg-nexus-error/10 text-xs text-nexus-error animate-fadeIn"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                isLoading={isSigningIn}
                icon={!isSigningIn ? <ArrowRight className="w-4 h-4" /> : undefined}
                iconPosition="right"
                className={`w-full text-white dark:text-white ${
                  selectedProfileId === 'mayur'
                    ? '!bg-indigo-600 hover:!bg-indigo-500 focus-visible:ring-indigo-500'
                    : '!bg-rose-600 hover:!bg-rose-500 focus-visible:ring-rose-500'
                }`}
              >
                {isSigningIn
                  ? `Loading ${selectedProfile.displayName}'s workspace...`
                  : `Sign in as ${selectedProfile.displayName}`}
              </Button>
            </form>

            {/* Honest Client-Side Gate Notice */}
            <div className="pt-4 border-t border-nexus-border/60 flex items-start gap-2.5 text-[11px] text-nexus-text-muted leading-relaxed">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-nexus-text-muted" />
              <p>
                {authMode === 'supabase' ? (
                  <>
                    Authenticated via <strong>Supabase Auth</strong> with Row Level Security for cross-device sync.
                    Local IndexedDB caches progress for offline studying.
                  </>
                ) : (
                  <>
                    Local profile gate for personal study separation (passwords hashed client-side, never bundled in plaintext).
                    Study progress is stored independently per profile in this browser. Configure optional Supabase Auth for stronger server-side security and cloud sync.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
