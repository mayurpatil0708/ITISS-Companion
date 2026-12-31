import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  ProfileId,
  CandidateProfile,
  getProfileById,
  isValidProfileId,
  validateProfileCredentials,
} from '@/config/profiles.config';
import { questionRepository } from '@/services/storage/indexeddb.repository';

import {
  isSupabaseAuthConfigured,
  signInWithSupabase,
  signOutFromSupabase,
} from '@/services/cloud/supabase.client';

/**
 * Stored in sessionStorage (NOT localStorage) so each browser tab keeps its own
 * independent authenticated profile and cannot accidentally write to a profile
 * selected in another tab. Passwords are NEVER stored here.
 */
const SESSION_STORAGE_KEY = 'itiss_active_profile_session';

interface StoredSession {
  profileId: ProfileId;
  loggedInAt: string;
  authMode?: 'supabase' | 'local_only';
}

export type BeforeLeaveCallback = () => void | Promise<void>;

interface LoginResult {
  success: boolean;
  error?: string;
}

interface AuthContextType {
  activeProfileId: ProfileId | null;
  activeProfile: CandidateProfile | null;
  authMode: 'supabase' | 'local_only';
  isAuthenticated: boolean;
  isAuthReady: boolean;
  isSigningIn: boolean;
  preselectedProfileId: ProfileId | null;
  clearPreselectedProfileId: () => void;
  login: (profileId: ProfileId, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  switchProfile: (targetProfileId?: ProfileId) => Promise<void>;
  registerBeforeLeaveCallback: (cb: BeforeLeaveCallback) => () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function readSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (isValidProfileId(parsed.profileId)) {
      return {
        profileId: parsed.profileId,
        loggedInAt: typeof parsed.loggedInAt === 'string' ? parsed.loggedInAt : new Date().toISOString(),
      };
    }
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function writeSession(profileId: ProfileId, authMode: 'supabase' | 'local_only'): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredSession = {
      profileId,
      loggedInAt: new Date().toISOString(),
      authMode,
    };
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage access errors
  }
}

function clearSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeProfileId, setActiveProfileId] = useState<ProfileId | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [preselectedProfileId, setPreselectedProfileId] = useState<ProfileId | null>(null);

  const beforeLeaveCallbacks = useRef<Set<BeforeLeaveCallback>>(new Set());

  const registerBeforeLeaveCallback = useCallback((cb: BeforeLeaveCallback) => {
    beforeLeaveCallbacks.current.add(cb);
    return () => {
      beforeLeaveCallbacks.current.delete(cb);
    };
  }, []);

  const flushBeforeLeave = useCallback(async () => {
    const callbacks = Array.from(beforeLeaveCallbacks.current);
    for (const cb of callbacks) {
      try {
        await cb();
      } catch (err) {
        console.error('Error flushing active profile state before leaving:', err);
      }
    }
  }, []);

  // Restore session on initial mount / page refresh
  useEffect(() => {
    let mounted = true;
    (async () => {
      const existing = readSession();
      if (existing) {
        try {
          await questionRepository.init();
        } catch (err) {
          console.error('Repository initialization error during session restore:', err);
        }
        if (mounted) {
          setActiveProfileId(existing.profileId);
        }
      }
      if (mounted) {
        setIsAuthReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const authMode: 'supabase' | 'local_only' = isSupabaseAuthConfigured() ? 'supabase' : 'local_only';

  const login = useCallback(async (profileId: ProfileId, password: string): Promise<LoginResult> => {
    if (!isValidProfileId(profileId)) {
      return { success: false, error: 'Please select a valid candidate profile.' };
    }
    if (!password) {
      return { success: false, error: 'Please enter the profile password.' };
    }

    setIsSigningIn(true);
    try {
      if (isSupabaseAuthConfigured()) {
        const cloudRes = await signInWithSupabase(profileId, password);
        if (!cloudRes.ok) {
          return {
            success: false,
            error: cloudRes.error || 'Authentication failed. Please check your password.',
          };
        }
      } else {
        const valid = validateProfileCredentials(profileId, password);
        if (!valid) {
          const profileName = getProfileById(profileId).displayName;
          return {
            success: false,
            error: `Incorrect password for ${profileName}. Each profile requires its own password.`,
          };
        }
      }

      await questionRepository.init();
      writeSession(profileId, authMode);
      setPreselectedProfileId(null);
      setActiveProfileId(profileId);
      return { success: true };
    } catch (err) {
      console.error('Failed to initialize profile workspace:', err);
      return {
        success: false,
        error: 'Unable to initialize your local study database. Please reload and try again.',
      };
    } finally {
      setIsSigningIn(false);
    }
  }, [authMode]);

  const logout = useCallback(async () => {
    await flushBeforeLeave();
    if (activeProfileId && isSupabaseAuthConfigured()) {
      await signOutFromSupabase(activeProfileId);
    }
    clearSession();
    setPreselectedProfileId(null);
    setActiveProfileId(null);
  }, [flushBeforeLeave, activeProfileId]);

  const switchProfile = useCallback(
    async (targetProfileId?: ProfileId) => {
      await flushBeforeLeave();
      if (activeProfileId && isSupabaseAuthConfigured()) {
        await signOutFromSupabase(activeProfileId);
      }
      clearSession();
      setPreselectedProfileId(targetProfileId && isValidProfileId(targetProfileId) ? targetProfileId : null);
      setActiveProfileId(null);
    },
    [flushBeforeLeave, activeProfileId]
  );

  const clearPreselectedProfileId = useCallback(() => {
    setPreselectedProfileId(null);
  }, []);

  const activeProfile = activeProfileId ? getProfileById(activeProfileId) : null;

  return (
    <AuthContext.Provider
      value={{
        activeProfileId,
        activeProfile,
        authMode,
        isAuthenticated: activeProfileId !== null,
        isAuthReady,
        isSigningIn,
        preselectedProfileId,
        clearPreselectedProfileId,
        login,
        logout,
        switchProfile,
        registerBeforeLeaveCallback,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
