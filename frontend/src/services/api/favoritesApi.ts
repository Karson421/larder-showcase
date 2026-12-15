import { buildApiUrl } from '../../config/api';
import { getAuthToken } from '../session';

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
};

export type FavoriteStatusResponse = {
  recipeId: string;
  isFavorite: boolean;
};

export type CreateRecipeRequest = {
  title: string;
  description?: string;
  servings?: number;
  totalTime?: number;
  totalCalories?: number;
  imageUri?: string;
  ingredients: Array<{
    name: string;
    quantity: number;
    unit?: string;
  }>;
  steps: Array<{
    stepNumber: number;
    description?: string;
    stepMinutes?: number;
  }>;
};

export type ToggleFavoriteRequest = {
  recipeId?: string;
  recipe?: CreateRecipeRequest;
};

export type ToggleFavoriteParams = {
  token?: string;
  signal?: AbortSignal;
};

function buildHeaders(token?: string, includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export async function getFavoriteStatus(
  recipeId: string,
  params: ToggleFavoriteParams = {}
): Promise<FavoriteStatusResponse> {
  const { token, signal } = params;
  const effectiveToken = token || getAuthToken();
  const url = buildApiUrl(`/api/favorites/${recipeId}`);

  const response = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(effectiveToken),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`获取收藏状态失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<FavoriteStatusResponse>
    | FavoriteStatusResponse
    | null;

  if (json && !Array.isArray(json) && 'success' in json) {
    if (json.data) return json.data;
    if (json.message) throw new Error(json.message);
  }

  if (json && 'recipeId' in json && 'isFavorite' in json) {
    return json as FavoriteStatusResponse;
  }

  throw new Error('收藏状态 API 回传格式异常');
}

export async function toggleFavorite(
  request: ToggleFavoriteRequest,
  params: ToggleFavoriteParams = {}
): Promise<FavoriteStatusResponse> {
  const { token, signal } = params;
  const effectiveToken = token || getAuthToken();
  const url = buildApiUrl('/api/favorites/toggle');

  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(effectiveToken, true),
    body: JSON.stringify(request),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`切换收藏失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<FavoriteStatusResponse>
    | FavoriteStatusResponse
    | null;

  if (json && !Array.isArray(json) && 'success' in json) {
    if (json.data) return json.data;
    if (json.message) throw new Error(json.message);
  }

  if (json && 'recipeId' in json && 'isFavorite' in json) {
    return json as FavoriteStatusResponse;
  }

  throw new Error('切换收藏 API 回传格式异常');
}

