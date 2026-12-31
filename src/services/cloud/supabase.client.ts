/**
 * Lightweight, dependency-free Supabase Auth & PostgREST client.
 *
 * SECURITY:
 *  - Only consumes public VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 *  - Never accepts or stores service_role keys in client-side code.
 *  - When environment variables are absent, the platform gracefully operates in local-only mode.
 */
import { ProfileId } from '@/config/profiles.config';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  emailByProfile: Partial<Record<ProfileId, string>>;
}

export interface SupabaseAuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  userId: string;
  email?: string;
  profileId: ProfileId;
}

const SESSION_KEY_PREFIX = 'itiss_supabase_session_';

function readEnv(key: string): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return (meta?.env?.[key] || '').trim();
  } catch {
    return '';
  }
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = readEnv('VITE_SUPABASE_URL').replace(/\/$/, '');
  const anonKey = readEnv('VITE_SUPABASE_ANON_KEY');
  const flag = readEnv('VITE_ENABLE_CLOUD_SYNC').toLowerCase();
  const mayurEmail = readEnv('VITE_MAYUR_AUTH_EMAIL');
  const sakshiEmail = readEnv('VITE_SAKSHI_AUTH_EMAIL');

  // Guard against accidentally placing a service_role JWT or secret in public VITE env vars
  const looksLikeSecret = /service_role/i.test(anonKey);
  if (looksLikeSecret) {
    console.error('[Security] Refusing to initialize Supabase client with a privileged key.');
    return { url: '', anonKey: '', enabled: false, emailByProfile: {} };
  }

  return {
    url,
    anonKey,
    enabled: Boolean(url && anonKey && (flag === 'true' || flag === '1')),
    emailByProfile: {
      ...(mayurEmail ? { mayur: mayurEmail } : {}),
      ...(sakshiEmail ? { sakshi: sakshiEmail } : {}),
    },
  };
}

export function isSupabaseAuthConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function isCloudSyncConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return cfg.enabled && Boolean(cfg.url && cfg.anonKey);
}

export function readStoredCloudSession(profileId: ProfileId): SupabaseAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_KEY_PREFIX}${profileId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseAuthSession;
    if (!parsed?.accessToken || !parsed?.userId || parsed.profileId !== profileId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredCloudSession(session: SupabaseAuthSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `${SESSION_KEY_PREFIX}${session.profileId}`,
      JSON.stringify(session)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredCloudSession(profileId: ProfileId): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(`${SESSION_KEY_PREFIX}${profileId}`);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Authenticates via Supabase GoTrue password grant when configured.
 * Public registration is intentionally NOT implemented.
 */
export async function signInWithSupabase(
  profileId: ProfileId,
  password: string
): Promise<{ ok: boolean; session?: SupabaseAuthSession; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return { ok: false, error: 'Supabase Auth is not configured in this environment.' };
  }
  const email = cfg.emailByProfile[profileId];
  if (!email) {
    return {
      ok: false,
      error: `Missing VITE_${profileId.toUpperCase()}_AUTH_EMAIL mapping for Supabase Auth.`,
    };
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
      },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      return {
        ok: false,
        error: res.status === 400 ? 'Invalid email or password.' : `Authentication failed (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id: string; email?: string };
    };

    if (!data.access_token || !data.user?.id) {
      return { ok: false, error: 'Incomplete authentication response from Supabase.' };
    }

    const session: SupabaseAuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
      userId: data.user.id,
      email: data.user.email,
      profileId,
    };
    writeStoredCloudSession(session);
    return { ok: true, session };
  } catch {
    return { ok: false, error: 'Network error reaching authentication service. You can retry when online.' };
  }
}

export async function signOutFromSupabase(profileId: ProfileId): Promise<void> {
  const cfg = getSupabaseConfig();
  const session = readStoredCloudSession(profileId);
  clearStoredCloudSession(profileId);

  if (!cfg.url || !cfg.anonKey || !session) return;
  try {
    await fetch(`${cfg.url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  } catch {
    // Ignore network failures on sign-out
  }
}

export async function supabaseRestRequest<T = unknown>(
  session: SupabaseAuthSession,
  table: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    query?: string;
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<{ ok: boolean; data?: T; status: number; error?: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return { ok: false, status: 0, error: 'Supabase not configured' };
  }
  const url = `${cfg.url}/rest/v1/${table}${options.query ? `?${options.query}` : ''}`;
  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${session.accessToken}`,
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Cloud request failed (HTTP ${res.status})` };
    }
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T) : undefined;
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : 'Network error' };
  }
}
