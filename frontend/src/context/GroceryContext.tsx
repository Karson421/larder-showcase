import React, { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GroceryItem } from '../types';
import {
  getShoppingItems,
  createShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  type ShoppingItemResponse,
} from '../services/api/shoppingItemsApi';
import {
  enqueueGroceryOperation,
  enqueueGroceryOperations,
  syncGroceryQueue,
  hasPendingGroceryQueue,
} from '../services/grocerySync';
import { getAuthTokenAsync } from '../services/session';

const STORAGE_KEY = 'grocery.items';

interface GroceryContextType {
  items: GroceryItem[];
  addToGrocery: (name: string, quantity?: number, unit?: string, sourceRecipe?: string) => Promise<void>;
  addMultipleToGrocery: (items: Array<{ name: string; quantity?: number; unit?: string; sourceRecipe?: string }>) => Promise<void>;
  removeFromGrocery: (id: string) => Promise<void>;
  removeMultipleFromGrocery: (ids: string[]) => Promise<void>;
  toggleItem: (id: string) => Promise<void>;
  clearGrocery: () => Promise<void>;
  clearCompleted: () => Promise<void>;
  refreshItems: () => Promise<void>;
  isLoading: boolean;
}

const GroceryContext = createContext<GroceryContextType | undefined>(undefined);

// 将服务器响应转换为本地格式
function serverItemToLocal(item: ShoppingItemResponse, previousItems: GroceryItem[] = []): GroceryItem {
  // 如果 ingredientName 为 null 或 undefined，尝试使用其他信息
  // 或者显示一个默认值，但最好记录警告
  const name = item.ingredientName;
  if (!name && __DEV__) {
    console.warn('[GroceryContext] Server item missing ingredientName:', item);
  }
  const resolvedName = name || `Ingredient ${item.ingredientId || 'Unknown'}`;
  // sourceRecipe is local-only metadata; keep it across server refreshes by matching name.
  const previous = previousItems.find(
    (entry) => entry.id === item.id || entry.name.toLowerCase() === resolvedName.toLowerCase()
  );

  return {
    id: item.id, // 使用服务器ID作为本地ID
    serverId: item.id,
    name: resolvedName,
    quantity: Number(item.quantity),
    unit: item.unit || undefined,
    isCompleted: item.isPurchased,
    sourceRecipe: previous?.sourceRecipe,
  };
}

// 将本地格式转换为服务器请求格式
function localItemToServerRequest(item: GroceryItem) {
  return {
    ingredientName: item.name,
    quantity: item.quantity || 1,
    unit: item.unit || undefined,
    isPurchased: item.isCompleted,
  };
}

export function GroceryProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const itemsRef = useRef<GroceryItem[]>([]);
  itemsRef.current = items;

  // 初始化：从数据库加载数据
  useEffect(() => {
    initializeItems();
  }, []);

  // 保存到本地存储（作为缓存）
  useEffect(() => {
    if (isInitialized) {
      saveItemsToLocal();
    }
  }, [items, isInitialized]);

  const initializeItems = useCallback(async () => {
    try {
      setIsLoading(true);

      // 1. 先尝试从数据库加载（服务器是数据源）
      try {
        // 检查是否有有效token
        const token = await getAuthTokenAsync();
        const hasValidToken = !!token;

        if (__DEV__) {
          console.log('[GroceryContext] Has valid token:', hasValidToken);
        }

        const serverItems = await getShoppingItems();
        if (__DEV__) {
          console.log('[GroceryContext] Loaded from server:', serverItems.length, 'items');
          console.log('[GroceryContext] Server items data:', JSON.stringify(serverItems, null, 2));
        }
        const localItems = serverItems.map((item) => serverItemToLocal(item, itemsRef.current));
        if (__DEV__) {
          console.log('[GroceryContext] Converted to local items:', localItems.length);
          console.log('[GroceryContext] Local items:', JSON.stringify(localItems, null, 2));
        }

        // 只有在有有效token时，才更新本地状态和本地存储
        // 这样可以避免在无认证时，将默认用户的空数据覆盖真实用户的本地缓存
        if (hasValidToken) {
          setItems(localItems);
          // 同时保存到本地存储（作为离线缓存）
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(localItems));
          if (__DEV__) {
            console.log('[GroceryContext] Saved to local storage (with valid token)');
          }
        } else {
          // 没有有效token，使用本地存储的数据
          if (__DEV__) {
            console.warn('[GroceryContext] No valid token, loading from local storage instead');
          }
          const stored = await AsyncStorage.getItem(STORAGE_KEY);
          if (stored) {
            const cachedItems = JSON.parse(stored) as GroceryItem[];
            if (__DEV__) {
              console.log('[GroceryContext] Loaded from local storage (no token):', cachedItems.length, 'items');
            }
            setItems(cachedItems);
          } else {
            if (__DEV__) {
              console.log('[GroceryContext] No local storage data found, showing empty list');
            }
            setItems([]);
          }
        }
      } catch (error) {
        console.error('[GroceryContext] Failed to load from server:', error);
        // 2. 如果数据库加载失败（离线或网络错误），从本地存储加载
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const localItems = JSON.parse(stored) as GroceryItem[];
          if (__DEV__) {
            console.log('[GroceryContext] Loaded from local storage (offline mode):', localItems.length, 'items');
          }
          setItems(localItems);
        } else {
          if (__DEV__) {
            console.log('[GroceryContext] No local storage data found, showing empty list');
          }
          setItems([]);
        }
      }
    } catch (error) {
      console.error('[GroceryContext] Failed to initialize grocery items:', error);
      // 如果所有都失败，尝试从本地存储加载作为最后的后备
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const localItems = JSON.parse(stored) as GroceryItem[];
          setItems(localItems);
          if (__DEV__) {
            console.log('[GroceryContext] Fallback to local storage:', localItems.length, 'items');
          }
        } else {
          setItems([]);
        }
      } catch (fallbackError) {
        console.error('[GroceryContext] Fallback to local storage also failed:', fallbackError);
        setItems([]);
      }
    } finally {
      setIsLoading(false);
      setIsInitialized(true);
    }
  }, []);

  const saveItemsToLocal = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.error('Failed to save grocery items to local storage:', error);
    }
  };

  const refreshItems = useCallback(async () => {
    await initializeItems();
  }, [initializeItems]);

  const addToGrocery = useCallback(async (name: string, quantity?: number, unit?: string, sourceRecipe?: string) => {
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newItem: GroceryItem = {
      id: tempId,
      name,
      quantity,
      unit,
      isCompleted: false,
      sourceRecipe,
    };

    // 乐观更新：先添加到本地
    setItems((prev) => [...prev, newItem]);

    // 将操作加入同步队列
    await enqueueGroceryOperation(
      'create',
      tempId,
      undefined,
      localItemToServerRequest(newItem)
    );

    // 尝试立即同步
    try {
      await syncGroceryQueue();
      // 同步成功后，从服务器重新加载以获取正确的 serverId
      await refreshItems();
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Sync failed, queued for retry:', error);
      }
    }
  }, [refreshItems]);

  const addMultipleToGrocery = useCallback(async (itemsToAdd: Array<{ name: string; quantity?: number; unit?: string; sourceRecipe?: string }>) => {
    if (itemsToAdd.length === 0) return;

    if (__DEV__) {
      console.log('[GroceryContext] Batch adding items:', itemsToAdd.length);
    }

    const baseTime = Date.now();
    // 为每个食材生成唯一的临时ID和本地项
    const newItems: GroceryItem[] = itemsToAdd.map((item, index) => {
      // 使用 baseTime + index 确保每个ID都是唯一的
      const tempId = `temp-${baseTime + index}-${Math.random().toString(36).substr(2, 9)}`;
      return {
        id: tempId,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        isCompleted: false,
        sourceRecipe: item.sourceRecipe,
      };
    });

    // 乐观更新：一次性添加所有项到本地状态
    setItems((prev) => [...prev, ...newItems]);

    if (__DEV__) {
      console.log('[GroceryContext] Added to local state:', newItems.length, 'items');
    }

    // 批量将所有操作加入同步队列（避免竞态条件）
    await enqueueGroceryOperations(
      newItems.map((item, index) => ({
        operation: 'create' as const,
        localId: item.id,
        serverId: undefined,
        data: localItemToServerRequest(item),
        timestamp: baseTime + index, // 确保时间戳唯一且有序
      }))
    );

    if (__DEV__) {
      console.log('[GroceryContext] Enqueued operations:', newItems.length);
    }

    // 统一同步一次
    try {
      await syncGroceryQueue();
      if (__DEV__) {
        console.log('[GroceryContext] Batch sync completed');
      }
      // 同步完成后刷新，获取服务器返回的正确ID
      await refreshItems();
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Batch sync failed, queued for retry:', error);
      }
    }
  }, [refreshItems]);

  const removeFromGrocery = useCallback(async (id: string) => {
    // 使用函数式更新安全地获取 item 和 serverId（避免闭包陷阱）
    let itemServerId: string | undefined;

    setItems((prev) => {
      const item = prev.find((i) => i.id === id);
      if (!item) return prev; // 如果找不到，不做任何修改

      // 保存 serverId 用于后续同步
      itemServerId = item.serverId;

      // 从本地状态中删除
      return prev.filter((item) => item.id !== id);
    });

    // 将操作加入同步队列
    if (itemServerId) {
      // 已同步到服务器：加入删除队列
      await enqueueGroceryOperation('delete', id, itemServerId);
    } else {
      // 未同步：可能是待创建的项，从创建队列中移除
      // 注意：这里我们仍然加入删除队列，但使用 localId
      await enqueueGroceryOperation('delete', id, undefined);
    }

    // 尝试立即同步
    try {
      await syncGroceryQueue();
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Delete sync failed, queued for retry:', error);
      }
    }
  }, []);

  // 批量删除多个购物车项
  const removeMultipleFromGrocery = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;

    const idsToRemove = new Set(ids);
    const deleteOperations: Array<{ localId: string; serverId?: string }> = [];

    // 使用函数式更新安全地获取所有 item 的 serverId
    setItems((prev) => {
      // 收集需要删除的项的信息
      const itemsMap = new Map(prev.map(item => [item.id, item]));

      for (const id of idsToRemove) {
        const item = itemsMap.get(id);
        if (item) {
          deleteOperations.push({
            localId: id,
            serverId: item.serverId,
          });
        }
      }

      // 从本地状态中批量删除
      return prev.filter((item) => !idsToRemove.has(item.id));
    });

    if (__DEV__) {
      console.log('[GroceryContext] Batch removing:', deleteOperations.length, 'items');
    }

    // 批量加入同步队列
    const baseTime = Date.now();
    await enqueueGroceryOperations(
      deleteOperations.map((op, index) => ({
        operation: 'delete' as const,
        localId: op.localId,
        serverId: op.serverId,
        timestamp: baseTime + index,
      }))
    );

    if (__DEV__) {
      console.log('[GroceryContext] Enqueued delete operations:', deleteOperations.length);
      console.log('[GroceryContext] Batch delete operations will be synced when GroceryScreen is focused');
    }

    // 注意：这里不立即同步，因为 Context 中无法访问 Clerk 的 getToken
    // 删除操作已加入队列，会在以下时机同步到数据库：
    // 1. 用户返回购物车页面时（GroceryScreen 的 useFocusEffect 会同步队列）
    // 2. 其他触发同步的操作（如添加/删除其他项）
    // 3. 应用重新连接到网络时

    // 尝试立即同步（可能会因为缺少 token 而失败，但会保留在队列中）
    try {
      await syncGroceryQueue();
      if (__DEV__) {
        console.log('[GroceryContext] Batch delete sync attempted (may be queued if no token)');
      }
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Batch delete sync failed, queued for retry:', error);
      }
    }
  }, []);

  const toggleItem = useCallback(async (id: string) => {
    // 使用函数式更新安全地获取 item（避免闭包陷阱）
    let updatedItem: GroceryItem | null = null;
    let itemServerId: string | undefined;

    setItems((prev) => {
      const item = prev.find((i) => i.id === id);
      if (!item) return prev; // 如果找不到，不做任何修改

      // 创建更新后的项
      updatedItem = { ...item, isCompleted: !item.isCompleted };
      itemServerId = item.serverId;

      // 更新本地状态
      return prev.map((item) =>
        item.id === id ? updatedItem! : item
      );
    });

    if (!updatedItem) return; // 如果没有找到 item，直接返回

    // 将操作加入同步队列
    // TypeScript 类型断言：此时 updatedItem 一定不是 null
    const finalUpdatedItem = updatedItem as GroceryItem;
    if (itemServerId) {
      // 已同步到服务器：加入更新队列
      await enqueueGroceryOperation(
        'update',
        id,
        itemServerId,
        {
          isPurchased: finalUpdatedItem.isCompleted,
          quantity: finalUpdatedItem.quantity,
          unit: finalUpdatedItem.unit,
        }
      );
    } else {
      // 未同步：加入创建队列
      await enqueueGroceryOperation(
        'create',
        id,
        undefined,
        localItemToServerRequest(finalUpdatedItem)
      );
    }

    // 尝试立即同步
    try {
      await syncGroceryQueue();
      // 同步成功后，从服务器重新加载以获取正确的 serverId（如果是创建操作）
      if (!itemServerId) {
        await refreshItems();
      }
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Toggle sync failed, queued for retry:', error);
      }
    }
  }, [refreshItems]);

  const clearGrocery = useCallback(async () => {
    const itemsToDelete = items.filter((item) => item.serverId);

    // 乐观更新：先清空本地
    setItems([]);
    // 同时清空本地存储，确保离线时的一致性
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([]));

    // 将所有删除操作加入同步队列
    for (const item of itemsToDelete) {
      if (item.serverId) {
        await enqueueGroceryOperation('delete', item.id, item.serverId);
      }
    }

    // 尝试立即同步
    try {
      await syncGroceryQueue();
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      // 注意：即使同步失败，本地状态和本地存储已经清空，这是正确的离线行为
      if (__DEV__) {
        console.log('[GroceryContext] Clear sync failed, queued for retry:', error);
      }
    }
  }, [items]);

  const clearCompleted = useCallback(async () => {
    const completedItems = items.filter((item) => item.isCompleted);
    const remainingItems = items.filter((item) => !item.isCompleted);

    // 乐观更新：先更新本地
    setItems(remainingItems);

    // 将所有删除操作加入同步队列
    const completedSyncedItems = completedItems.filter((item) => item.serverId);
    for (const item of completedSyncedItems) {
      if (item.serverId) {
        await enqueueGroceryOperation('delete', item.id, item.serverId);
      }
    }

    // 尝试立即同步
    try {
      await syncGroceryQueue();
    } catch (error) {
      // 同步失败时，操作已保存在队列中，稍后会自动重试
      if (__DEV__) {
        console.log('[GroceryContext] Clear completed sync failed, queued for retry:', error);
      }
    }
  }, [items]);

  return (
    <GroceryContext.Provider
      value={{
        items,
        addToGrocery,
        addMultipleToGrocery,
        removeFromGrocery,
        removeMultipleFromGrocery,
        toggleItem,
        clearGrocery,
        clearCompleted,
        refreshItems,
        isLoading,
      }}
    >
      {children}
    </GroceryContext.Provider>
  );
}

export function useGrocery() {
  const context = useContext(GroceryContext);
  if (!context) {
    throw new Error('useGrocery must be used within a GroceryProvider');
  }
  return context;
}
