/**
 * Profile-scoped offline-first cloud synchronization service.
 *
 * Uses idempotent upserts against Supabase PostgreSQL (protected by RLS) when
 * configured and authenticated. In local-only mode, reports honest local status
 * without claiming cloud synchronization succeeded.
 */
import { ProfileId } from '@/config/profiles.config';
import { SyncQueueItem } from '@/types';
import { questionRepository } from '@/services/storage/indexeddb.repository';
import {
  isCloudSyncConfigured,
  readStoredCloudSession,
  supabaseRestRequest,
} from './supabase.client';

export type SyncState = 'local_only' | 'offline' | 'idle' | 'syncing' | 'error' | 'auth_required';

export interface SyncStatusSnapshot {
  state: SyncState;
  isConfigured: boolean;
  isOnline: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncedAt?: string;
  lastError?: string;
}

const ENTITY_TO_TABLE: Record<SyncQueueItem['entity'], string> = {
  attempt: 'attempts',
  bookmark: 'bookmarks',
  note: 'personal_notes',
  revision: 'revision_schedule',
  mistake: 'mistake_notes',
  task: 'study_plan_tasks',
  syllabus: 'syllabus_progress',
  preset: 'practice_presets',
  settings: 'user_settings',
};

const inFlightProfiles = new Set<ProfileId>();

export class CloudSyncService {
  public static isOnline(): boolean {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  public static async getStatus(profileId: ProfileId): Promise<SyncStatusSnapshot> {
    const isConfigured = isCloudSyncConfigured();
    const isOnline = this.isOnline();
    const queue = await questionRepository.getSyncQueue(profileId);
    const meta = await questionRepository.getProfileMeta(profileId);

    const pendingCount = queue.filter((q) => q.status === 'pending' || q.status === 'syncing').length;
    const failedCount = queue.filter((q) => q.status === 'failed').length;
    const lastError = queue.find((q) => q.status === 'failed')?.lastError;

    if (!isConfigured) {
      return {
        state: 'local_only',
        isConfigured: false,
        isOnline,
        pendingCount,
        failedCount,
        lastSyncedAt: meta?.lastSyncAt,
      };
    }

    if (!isOnline) {
      return {
        state: 'offline',
        isConfigured: true,
        isOnline: false,
        pendingCount,
        failedCount,
        lastSyncedAt: meta?.lastSyncAt,
      };
    }

    const session = readStoredCloudSession(profileId);
    if (!session) {
      return {
        state: 'auth_required',
        isConfigured: true,
        isOnline: true,
        pendingCount,
        failedCount,
        lastSyncedAt: meta?.lastSyncAt,
      };
    }

    if (inFlightProfiles.has(profileId)) {
      return {
        state: 'syncing',
        isConfigured: true,
        isOnline: true,
        pendingCount,
        failedCount,
        lastSyncedAt: meta?.lastSyncAt,
      };
    }

    return {
      state: failedCount > 0 ? 'error' : 'idle',
      isConfigured: true,
      isOnline: true,
      pendingCount,
      failedCount,
      lastSyncedAt: meta?.lastSyncAt,
      lastError,
    };
  }

  public static async enqueueChange(
    profileId: ProfileId,
    entity: SyncQueueItem['entity'],
    recordId: string,
    operation: SyncQueueItem['operation'],
    payload?: unknown
  ): Promise<void> {
    if (!isCloudSyncConfigured()) return; // Avoid unbounded queue growth when cloud sync is disabled
    const now = new Date().toISOString();
    const item: SyncQueueItem = {
      id: `${profileId}::${entity}::${recordId}`,
      profileId,
      entity,
      recordId,
      operation,
      payload,
      attempts: 0,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    await questionRepository.enqueueSyncItem(profileId, item);
  }

  /**
   * Flushes pending offline queue idempotently. Never deletes local study history on failure.
   */
  public static async flushQueue(profileId: ProfileId): Promise<SyncStatusSnapshot> {
    if (!isCloudSyncConfigured() || !this.isOnline()) {
      return this.getStatus(profileId);
    }
    const session = readStoredCloudSession(profileId);
    if (!session) {
      return this.getStatus(profileId);
    }
    if (inFlightProfiles.has(profileId)) {
      return this.getStatus(profileId);
    }

    inFlightProfiles.add(profileId);
    try {
      const queue = await questionRepository.getSyncQueue(profileId);
      const actionable = queue.filter((q) => q.status === 'pending' || q.status === 'failed');

      let syncedAny = false;
      for (const item of actionable) {
        if (item.attempts >= 5) continue;
        const table = ENTITY_TO_TABLE[item.entity];
        if (!table) continue;

        const now = new Date().toISOString();
        await questionRepository.updateSyncItem(profileId, {
          ...item,
          status: 'syncing',
          attempts: item.attempts + 1,
          updatedAt: now,
        });

        const payloadWithOwner =
          item.payload && typeof item.payload === 'object'
            ? { ...(item.payload as Record<string, unknown>), user_id: session.userId }
            : { id: item.recordId, user_id: session.userId };

        const res =
          item.operation === 'delete'
            ? await supabaseRestRequest(session, table, {
                method: 'DELETE',
                query: `id=eq.${encodeURIComponent(item.recordId)}&user_id=eq.${encodeURIComponent(session.userId)}`,
              })
            : await supabaseRestRequest(session, table, {
                method: 'POST',
                prefer: 'resolution=merge-duplicates,return=minimal',
                body: payloadWithOwner,
              });

        if (res.ok) {
          syncedAny = true;
          await questionRepository.updateSyncItem(profileId, {
            ...item,
            status: 'synced',
            attempts: item.attempts + 1,
            lastError: undefined,
            updatedAt: new Date().toISOString(),
          });
        } else {
          await questionRepository.updateSyncItem(profileId, {
            ...item,
            status: 'failed',
            attempts: item.attempts + 1,
            lastError: res.error || 'Sync failed',
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (syncedAny) {
        await questionRepository.saveProfileMeta(profileId, {
          lastSyncAt: new Date().toISOString(),
        });
        await questionRepository.clearSyncedItems(profileId);
      }
    } finally {
      inFlightProfiles.delete(profileId);
    }

    return this.getStatus(profileId);
  }
}
