import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildApiUrl } from '../config/api';
import { getAuthTokenAsync } from './session';

type RecentRecipeEventType = 'viewed' | 'cooked';

type RecentRecipeQueueItem = {
  key: string;
  type: RecentRecipeEventType;
  recipeId: string;
  timestamp: number;
};

export const RECENT_RECIPE_QUEUE_KEY = 'recentRecipeSyncQueueV1';
const MAX_QUEUE_SIZE = 100;

let isSyncing = false;

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function readQueue(): Promise<RecentRecipeQueueItem[]> {
  const raw = await AsyncStorage.getItem(RECENT_RECIPE_QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as RecentRecipeQueueItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        (item.type === 'viewed' || item.type === 'cooked') &&
        typeof item.recipeId === 'string' &&
        typeof item.key === 'string' &&
        typeof item.timestamp === 'number'
    );
  } catch {
    return [];
  }
}

async function writeQueue(items: RecentRecipeQueueItem[]): Promise<void> {
  await AsyncStorage.setItem(RECENT_RECIPE_QUEUE_KEY, JSON.stringify(items));
}

export async function enqueueRecentRecipeEvent(
  type: RecentRecipeEventType,
  recipeId: string,
  timestamp = Date.now()
): Promise<void> {
  if (!recipeId) return;
  const key = `${type}:${recipeId}`;
  const current = await readQueue();
  const filtered = current.filter((item) => item.key !== key);
  const next = [...filtered, { key, type, recipeId, timestamp }]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-MAX_QUEUE_SIZE);
  await writeQueue(next);
}

function buildEndpoint(item: RecentRecipeQueueItem): string {
  return item.type === 'viewed'
    ? `/api/recipes/${item.recipeId}/view`
    : `/api/recipes/${item.recipeId}/cook`;
}

type SyncRecentRecipeQueueOptions = {
  token?: string;
};

async function postQueueItem(
  item: RecentRecipeQueueItem,
  tokenOverride?: string
): Promise<'success' | 'retry' | 'drop'> {
  const token = tokenOverride || await getAuthTokenAsync();
  if (!token) {
    if (__DEV__) {
      console.warn('[RecentSync] missing token, skip send', item.key);
    }
    return 'retry';
  }
  const url = buildApiUrl(buildEndpoint(item));
  if (__DEV__) {
    console.log('[RecentSync] sending', { key: item.key, url });
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(token),
  });

  if (__DEV__) {
    console.log('[RecentSync] response', { key: item.key, status: response.status });
  }
  if (response.ok) return 'success';
  if (response.status === 400 || response.status === 404) return 'drop';
  return 'retry';
}

export async function hasPendingRecentRecipeQueue(
  type?: RecentRecipeEventType
): Promise<boolean> {
  const current = await readQueue();
  if (!type) return current.length > 0;
  return current.some((item) => item.type === type);
}

export async function syncRecentRecipeQueue(
  options: SyncRecentRecipeQueueOptions = {}
): Promise<void> {
  if (isSyncing) return;
  isSyncing = true;
  try {
    const current = await readQueue();
    if (current.length === 0) return;

    const ordered = [...current].sort((a, b) => a.timestamp - b.timestamp);
    const remaining: RecentRecipeQueueItem[] = [];

    for (let i = 0; i < ordered.length; i += 1) {
      const item = ordered[i];
      try {
        const result = await postQueueItem(item, options.token);
        if (result === 'success' || result === 'drop') {
          continue;
        }
        if (__DEV__) {
          console.warn('[RecentSync] retry later', item.key);
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('[RecentSync] send failed', item.key, error);
        }
        remaining.push(...ordered.slice(i));
        break;
      }
      remaining.push(...ordered.slice(i));
      break;
    }

    if (remaining.length !== current.length) {
      await writeQueue(remaining);
    }
  } finally {
    isSyncing = false;
  }
}

export async function recordRecentRecipeView(recipeId: string): Promise<void> {
  await enqueueRecentRecipeEvent('viewed', recipeId);
  try {
    await syncRecentRecipeQueue();
  } catch {
    // Keep the queued event for later retry.
  }
}

export async function recordRecentRecipeCook(recipeId: string): Promise<void> {
  await enqueueRecentRecipeEvent('cooked', recipeId);
  try {
    await syncRecentRecipeQueue();
  } catch {
    // Keep the queued event for later retry.
  }
}
