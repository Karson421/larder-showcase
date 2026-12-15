import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  type CreateShoppingItemRequest,
  type UpdateShoppingItemRequest,
} from './api/shoppingItemsApi';
import { getAuthTokenAsync } from './session';

type GrocerySyncOperation = 'create' | 'update' | 'delete';

type GrocerySyncQueueItem = {
  key: string; // 唯一标识：operation:localId 或 operation:serverId
  operation: GrocerySyncOperation;
  localId: string; // 本地临时ID（用于create）
  serverId?: string; // 服务器ID（用于update/delete，或create成功后）
  data?: CreateShoppingItemRequest | UpdateShoppingItemRequest; // 操作数据
  timestamp: number;
};

export const GROCERY_SYNC_QUEUE_KEY = 'grocerySyncQueueV1';
const MAX_QUEUE_SIZE = 200;

let isSyncing = false;

async function readQueue(): Promise<GrocerySyncQueueItem[]> {
  const raw = await AsyncStorage.getItem(GROCERY_SYNC_QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as GrocerySyncQueueItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        (item.operation === 'create' ||
          item.operation === 'update' ||
          item.operation === 'delete') &&
        typeof item.localId === 'string' &&
        typeof item.key === 'string' &&
        typeof item.timestamp === 'number'
    );
  } catch {
    return [];
  }
}

async function writeQueue(items: GrocerySyncQueueItem[]): Promise<void> {
  await AsyncStorage.setItem(GROCERY_SYNC_QUEUE_KEY, JSON.stringify(items));
}

/**
 * 将操作加入同步队列
 */
export async function enqueueGroceryOperation(
  operation: GrocerySyncOperation,
  localId: string,
  serverId: string | undefined,
  data?: CreateShoppingItemRequest | UpdateShoppingItemRequest,
  timestamp = Date.now()
): Promise<void> {
  if (!localId) return;

  // 对于 update 和 delete，使用 serverId 作为 key（如果存在）
  // 对于 create，使用 localId 作为 key
  const key = serverId ? `${operation}:${serverId}` : `${operation}:${localId}`;

  const current = await readQueue();

  // 移除相同 key 的旧操作（避免重复）
  const filtered = current.filter((item) => item.key !== key);

  const next = [
    ...filtered,
    { key, operation, localId, serverId, data, timestamp },
  ]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-MAX_QUEUE_SIZE);

  await writeQueue(next);
}

/**
 * 批量将操作加入同步队列（避免竞态条件）
 */
export async function enqueueGroceryOperations(
  operations: Array<{
    operation: GrocerySyncOperation;
    localId: string;
    serverId?: string;
    data?: CreateShoppingItemRequest | UpdateShoppingItemRequest;
    timestamp?: number;
  }>
): Promise<void> {
  if (operations.length === 0) return;

  const current = await readQueue();
  const now = Date.now();

  if (__DEV__) {
    console.log(
      '[GrocerySync] Batch enqueue:',
      operations.length,
      'operations, current queue:',
      current.length
    );
  }

  // 为每个操作生成 key
  const newItems = operations
    .filter((op) => op.localId) // 过滤掉无效的操作
    .map((op, index) => {
      const key = op.serverId
        ? `${op.operation}:${op.serverId}`
        : `${op.operation}:${op.localId}`;
      return {
        key,
        operation: op.operation,
        localId: op.localId,
        serverId: op.serverId,
        data: op.data,
        timestamp: op.timestamp || now + index, // 确保时间戳唯一
      };
    });

  if (__DEV__) {
    console.log('[GrocerySync] Generated queue items:', newItems.length);
  }

  // 移除相同 key 的旧操作
  const keysToAdd = new Set(newItems.map((item) => item.key));
  const filtered = current.filter((item) => !keysToAdd.has(item.key));

  // 合并并排序
  const next = [...filtered, ...newItems]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-MAX_QUEUE_SIZE);

  await writeQueue(next);

  if (__DEV__) {
    console.log('[GrocerySync] Queue updated, total items:', next.length);
  }
}

/**
 * 从队列中移除已完成的项
 */
export async function dequeueGroceryOperation(key: string): Promise<void> {
  const current = await readQueue();
  const filtered = current.filter((item) => item.key !== key);
  if (filtered.length !== current.length) {
    await writeQueue(filtered);
  }
}

/**
 * 更新队列项（例如：create 成功后，更新 serverId）
 */
export async function updateQueueItem(
  oldKey: string,
  newServerId: string
): Promise<void> {
  const current = await readQueue();
  const item = current.find((i) => i.key === oldKey);
  if (!item) return;

  // 创建新项（使用新的 serverId）
  const newKey = `${item.operation}:${newServerId}`;
  const updated = {
    ...item,
    key: newKey,
    serverId: newServerId,
  };

  // 移除旧项，添加新项
  const filtered = current.filter((i) => i.key !== oldKey);
  const next = [...filtered, updated]
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-MAX_QUEUE_SIZE);

  await writeQueue(next);
}

type SyncGroceryQueueOptions = {
  token?: string;
};

/**
 * 执行队列中的单个操作
 */
async function processQueueItem(
  item: GrocerySyncQueueItem,
  tokenOverride?: string
): Promise<'success' | 'retry' | 'drop'> {
  const token = tokenOverride || (await getAuthTokenAsync());
  if (!token) {
    if (__DEV__) {
      console.warn('[GrocerySync] missing token, skip send', item.key);
    }
    return 'retry';
  }

  try {
    if (item.operation === 'create') {
      if (!item.data) {
        if (__DEV__) {
          console.warn('[GrocerySync] create operation missing data', item.key);
        }
        return 'drop';
      }
      const response = await createShoppingItem(
        item.data as CreateShoppingItemRequest,
        token
      );
      if (__DEV__) {
        console.log('[GrocerySync] create success', {
          key: item.key,
          serverId: response.id,
        });
      }
      return 'success';
    } else if (item.operation === 'update') {
      if (!item.serverId || !item.data) {
        if (__DEV__) {
          console.warn(
            '[GrocerySync] update operation missing serverId or data',
            item.key
          );
        }
        return 'drop';
      }
      await updateShoppingItem(
        item.serverId,
        item.data as UpdateShoppingItemRequest,
        token
      );
      if (__DEV__) {
        console.log('[GrocerySync] update success', { key: item.key });
      }
      return 'success';
    } else if (item.operation === 'delete') {
      if (!item.serverId) {
        if (__DEV__) {
          console.warn(
            '[GrocerySync] delete operation missing serverId',
            item.key
          );
        }
        return 'drop';
      }
      await deleteShoppingItem(item.serverId, token);
      if (__DEV__) {
        console.log('[GrocerySync] delete success', { key: item.key });
      }
      return 'success';
    }
    return 'drop';
  } catch (error: any) {
    if (__DEV__) {
      console.warn('[GrocerySync] operation failed', item.key, error);
    }
    // 400/404 错误：数据无效或不存在，丢弃
    if (error?.message?.includes('400') || error?.message?.includes('404')) {
      return 'drop';
    }
    // 其他错误：重试
    return 'retry';
  }
}

/**
 * 检查是否有待同步的操作
 */
export async function hasPendingGroceryQueue(): Promise<boolean> {
  const current = await readQueue();
  return current.length > 0;
}

/**
 * 同步队列中的所有操作
 */
export async function syncGroceryQueue(
  options: SyncGroceryQueueOptions = {}
): Promise<void> {
  if (isSyncing) {
    if (__DEV__) {
      console.log('[GrocerySync] Already syncing, skip');
    }
    return;
  }
  isSyncing = true;
  try {
    const current = await readQueue();
    if (current.length === 0) {
      if (__DEV__) {
        console.log('[GrocerySync] Queue is empty, nothing to sync');
      }
      return;
    }

    if (__DEV__) {
      console.log('[GrocerySync] Starting sync, queue size:', current.length);
    }

    const ordered = [...current].sort((a, b) => a.timestamp - b.timestamp);
    const remaining: GrocerySyncQueueItem[] = [];
    let successCount = 0;
    let dropCount = 0;
    let retryCount = 0;

    for (let i = 0; i < ordered.length; i += 1) {
      const item = ordered[i];
      try {
        const result = await processQueueItem(item, options.token);
        if (result === 'success') {
          successCount++;
          // 成功：从队列中移除（不添加到 remaining）
          continue;
        } else if (result === 'drop') {
          dropCount++;
          // 丢弃：从队列中移除（不添加到 remaining）
          continue;
        }
        // 需要重试：保留在队列中
        retryCount++;
        if (__DEV__) {
          console.warn('[GrocerySync] retry later', item.key);
        }
        remaining.push(item);
      } catch (error) {
        retryCount++;
        if (__DEV__) {
          console.warn('[GrocerySync] send failed', item.key, error);
        }
        // 发生异常：保留该项以便重试
        remaining.push(item);
      }
    }

    // 更新队列（只保留需要重试的项）
    if (remaining.length !== current.length) {
      await writeQueue(remaining);
      if (__DEV__) {
        console.log(
          '[GrocerySync] Sync completed - success:',
          successCount,
          'drop:',
          dropCount,
          'retry:',
          retryCount,
          'remaining:',
          remaining.length
        );
      }
    } else {
      if (__DEV__) {
        console.log('[GrocerySync] All items need retry, queue unchanged');
      }
    }
  } finally {
    isSyncing = false;
  }
}

/**
 * 获取队列中待同步的操作数量
 */
export async function getPendingGroceryQueueCount(): Promise<number> {
  const current = await readQueue();
  return current.length;
}
