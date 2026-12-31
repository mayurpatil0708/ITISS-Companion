/**
 * Centralized Fixed Candidate Profiles Configuration
 *
 * IMPORTANT SECURITY NOTE:
 * This is a personal, client-side study-profile gate. Because these credentials
 * live in frontend source code, they are discoverable via source inspection or
 * the compiled JavaScript bundle and do NOT constitute real security against a
 * user with browser developer tools. Never log, export, persist in sessions, or
 * display passwords in the UI.
 *
 * Architecture note: The AuthContext consumes this module through a clean
 * verifier boundary so a real backend (e.g., Supabase Auth or Firebase Auth)
 * can replace validateProfileCredentials later without rewriting pages.
 */

export type ProfileId = 'mayur' | 'sakshi';

export interface CandidateProfile {
  id: ProfileId;
  displayName: string;
  role: 'Student';
  avatarInitials: string;
  accentColorName: 'indigo' | 'rose';
  accentHex: string;
  avatarBgClass: string;
  cardSelectedClass: string;
  badgeClass: string;
  ringClass: string;
  textAccentClass: string;
}

export const DEFAULT_LEGACY_OWNER_PROFILE_ID: ProfileId = 'mayur';

export const CANDIDATE_PROFILES: Record<ProfileId, CandidateProfile> = {
  mayur: {
    id: 'mayur',
    displayName: 'Mayur',
    role: 'Student',
    avatarInitials: 'M',
    accentColorName: 'indigo',
    accentHex: '#6366f1',
    avatarBgClass: 'bg-indigo-600 text-white',
    cardSelectedClass: 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/40',
    badgeClass: 'border-indigo-500/30 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
    ringClass: 'ring-indigo-500',
    textAccentClass: 'text-indigo-600 dark:text-indigo-400',
  },
  sakshi: {
    id: 'sakshi',
    displayName: 'Sakshi',
    role: 'Student',
    avatarInitials: 'S',
    accentColorName: 'rose',
    accentHex: '#f43f5e',
    avatarBgClass: 'bg-rose-600 text-white',
    cardSelectedClass: 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/40',
    badgeClass: 'border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-300',
    ringClass: 'ring-rose-500',
    textAccentClass: 'text-rose-600 dark:text-rose-400',
  },
};

export const PROFILE_LIST: CandidateProfile[] = [
  CANDIDATE_PROFILES.mayur,
  CANDIDATE_PROFILES.sakshi,
];

// Single centralized credential store (never exported, never logged, never persisted).
const PROFILE_PASSWORDS: Record<ProfileId, string> = {
  mayur: '0708@mayur',
  sakshi: '0708@sakshi',
};

export function isValidProfileId(value: unknown): value is ProfileId {
  return value === 'mayur' || value === 'sakshi';
}

export function getProfileById(profileId: ProfileId): CandidateProfile {
  return CANDIDATE_PROFILES[profileId];
}

/**
 * Validates credentials strictly for the explicitly selected profile.
 * Never allows one profile's password to authenticate the other profile.
 */
export function validateProfileCredentials(profileId: ProfileId, password: string): boolean {
  if (!isValidProfileId(profileId) || typeof password !== 'string') {
    return false;
  }
  const expected = PROFILE_PASSWORDS[profileId];
  if (password.length !== expected.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= password.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

export function getPreferencesStorageKey(profileId: ProfileId): string {
  return `nexus_user_preferences_${profileId}`;
}

export function getStageStorageKey(profileId: ProfileId): string {
  return `itiss_selected_exam_stage_${profileId}`;
}

export function getBackupFilename(profileId: ProfileId): string {
  const display = CANDIDATE_PROFILES[profileId].displayName;
  return `ITISS_${display}_Study_Backup.json`;
}
