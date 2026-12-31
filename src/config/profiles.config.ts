import { constantTimeEqual, sha256Hex } from '@/utils/crypto';

/**
 * Centralized Fixed Candidate Profiles Configuration
 *
 * IMPORTANT SECURITY NOTE:
 * In local-only mode (when Supabase Auth is not configured), this acts strictly
 * as a personal client-side study-profile gate. Plaintext passcodes are NOT stored
 * in source code or production bundles; only salted SHA-256 digests are kept for
 * local profile separation. Client-side verification does NOT provide strong
 * production security or confidentiality against local inspection.
 *
 * Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example and
 * docs/SUPABASE_SETUP.md) to enable server-validated Supabase Auth with PostgreSQL
 * Row Level Security (RLS). Never log, export, persist, or display credentials.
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

// Salted SHA-256 digests for local-only gate mode (no plaintext passwords embedded).
const PROFILE_LOCAL_DIGESTS: Record<ProfileId, { salt: string; sha256: string }> = {
  mayur: {
    salt: 'itiss-nexus-local-v1:mayur:b7c391a4',
    sha256: '99c91105bec3822b5b3fc13da5abd08c3c88f956221ba051bd6b5ed5145b7356',
  },
  sakshi: {
    salt: 'itiss-nexus-local-v1:sakshi:b7c391a4',
    sha256: '9f0bd4208418aebfc722c6441cd08717ae301a3c15c9dc6e057cfe1f993af637',
  },
};

export function isValidProfileId(value: unknown): value is ProfileId {
  return value === 'mayur' || value === 'sakshi';
}

export function getProfileById(profileId: ProfileId): CandidateProfile {
  return CANDIDATE_PROFILES[profileId];
}

/**
 * Validates credentials strictly for the explicitly selected profile in local-only mode.
 * Never allows one profile's passcode to authenticate the other profile.
 */
export function validateProfileCredentials(profileId: ProfileId, password: string): boolean {
  if (!isValidProfileId(profileId) || typeof password !== 'string' || password.length === 0) {
    return false;
  }
  const entry = PROFILE_LOCAL_DIGESTS[profileId];
  const candidate = sha256Hex(`${entry.salt}:${password}`);
  return constantTimeEqual(candidate, entry.sha256);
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
