import { buildApiUrl } from '../../config/api';
import { getAuthTokenAsync } from '../session';

export const SHOPPING_ITEMS_ENDPOINT = '/api/shopping-items';

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
};

export type ShoppingItemResponse = {
  id: string;
  userId: string;
  ingredientId?: string | null;
  ingredientName?: string | null; // 从后端返回的标准食材名称
  quantity: number;
  unit?: string | null;
  isPurchased: boolean;
  createdAt: string;
  updatedAt: string;
};

export type GetShoppingItemsParams = {
  token?: string;
  signal?: AbortSignal;
};

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseResponse<T>(json: ApiResponse<T> | T | null, fallbackMessage: string): T {
  if (isObject(json) && !Array.isArray(json) && 'data' in json) {
    const response = json as ApiResponse<T>;
    if (response.data) return response.data;
    if (response.message) throw new Error(response.message);
  }

  if (json && !Array.isArray(json)) {
    return json as T;
  }

  throw new Error(fallbackMessage);
}

/**
 * 获取当前用户的所有购物车项目
 * 注意：后端会将IngredientId转换为IngredientName（标准食材名称）返回
 * @param params 请求参数
 * @returns 购物车项目列表
 */
export async function getShoppingItems(
  params: GetShoppingItemsParams = {}
): Promise<ShoppingItemResponse[]> {
  const { token, signal } = params;
  const effectiveToken = token || (await getAuthTokenAsync());
  const url = buildApiUrl(SHOPPING_ITEMS_ENDPOINT);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(effectiveToken),
      signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`获取购物车项目失败: ${errorText || `HTTP ${response.status}`}`);
    }

    const json = (await response.json().catch(() => null)) as
      | ApiResponse<ShoppingItemResponse[]>
      | ShoppingItemResponse[]
      | null;

    return parseResponse(json, '获取购物车项目返回格式异常');
  } catch (error: any) {
    // 网络错误（如断网）应该被明确识别
    if (error?.message?.includes('fetch') || error?.message?.includes('network') || error?.name === 'TypeError') {
      throw new Error('网络连接失败，请检查网络设置');
    }
    // 其他错误直接抛出
    throw error;
  }
}

export type CreateShoppingItemRequest = {
  ingredientName?: string;
  ingredientId?: string;
  quantity: number;
  unit?: string;
  isPurchased?: boolean;
};

export type UpdateShoppingItemRequest = {
  ingredientName?: string;
  ingredientId?: string;
  quantity?: number;
  unit?: string;
  isPurchased?: boolean;
};

/**
 * 创建购物车项目
 */
export async function createShoppingItem(
  request: CreateShoppingItemRequest,
  token?: string
): Promise<ShoppingItemResponse> {
  const effectiveToken = token || (await getAuthTokenAsync());
  const url = buildApiUrl(SHOPPING_ITEMS_ENDPOINT);

  console.log('[ShoppingItemsAPI] Creating item:', { url, request });

  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(effectiveToken),
    body: JSON.stringify(request),
  });

  console.log('[ShoppingItemsAPI] Response status:', response.status, response.statusText);

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    console.error('[ShoppingItemsAPI] Error response:', errorText);
    throw new Error(`创建购物车项目失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<ShoppingItemResponse>
    | ShoppingItemResponse
    | null;

  return parseResponse(json, '创建购物车项目返回格式异常');
}

/**
 * 更新购物车项目
 */
export async function updateShoppingItem(
  id: string,
  request: UpdateShoppingItemRequest,
  token?: string
): Promise<ShoppingItemResponse> {
  const effectiveToken = token || (await getAuthTokenAsync());
  const url = buildApiUrl(`${SHOPPING_ITEMS_ENDPOINT}/${id}`);

  const response = await fetch(url, {
    method: 'PUT',
    headers: buildHeaders(effectiveToken),
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`更新购物车项目失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<ShoppingItemResponse>
    | ShoppingItemResponse
    | null;

  return parseResponse(json, '更新购物车项目返回格式异常');
}

/**
 * 删除购物车项目
 */
export async function deleteShoppingItem(
  id: string,
  token?: string
): Promise<void> {
  const effectiveToken = token || (await getAuthTokenAsync());
  const url = buildApiUrl(`${SHOPPING_ITEMS_ENDPOINT}/${id}`);

  const response = await fetch(url, {
    method: 'DELETE',
    headers: buildHeaders(effectiveToken),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`删除购物车项目失败: ${errorText || `HTTP ${response.status}`}`);
  }
}