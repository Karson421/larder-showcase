import { buildApiUrl } from '../../config/api';
import { getAuthTokenAsync } from '../session';

export const SCHEDULED_RECIPES_ENDPOINT = '/api/scheduled-recipes';

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
};

export type ScheduledRecipeResponse = {
  id: string;
  userId: string;
  recipeId: string;
  scheduledAt: string;
  createdAt: string;
  updatedAt: string;
  recipe?: {
    id: string;
    title: string;
    imageUri?: string | null;
    totalTime?: number | null;
    totalCalories?: number | null;
  } | null;
};

export type CreateScheduledRecipeParams = {
  recipeId: string;
  scheduledAt: string;
  clientUpdatedAt?: string;
  token?: string;
  signal?: AbortSignal;
};

export type UpdateScheduledRecipeParams = {
  id: string;
  scheduledAt: string;
  clientUpdatedAt?: string;
  token?: string;
  signal?: AbortSignal;
};

export type DeleteScheduledRecipeParams = {
  id: string;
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

export async function getScheduledRecipes(params: {
  token?: string;
  signal?: AbortSignal;
} = {}): Promise<ScheduledRecipeResponse[]> {
  const { token, signal } = params;
  const effectiveToken = token || await getAuthTokenAsync();
  const url = buildApiUrl(SCHEDULED_RECIPES_ENDPOINT);

  const response = await fetch(url, {
    method: 'GET',
    headers: buildHeaders(effectiveToken),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`获取排程失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<ScheduledRecipeResponse[]>
    | ScheduledRecipeResponse[]
    | null;

  return parseResponse(json, '获取排程返回格式异常');
}

export async function createScheduledRecipe(
  params: CreateScheduledRecipeParams
): Promise<ScheduledRecipeResponse> {
  const { recipeId, scheduledAt, clientUpdatedAt, token, signal } = params;
  const effectiveToken = token || await getAuthTokenAsync();
  const url = buildApiUrl(SCHEDULED_RECIPES_ENDPOINT);

  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(effectiveToken),
    body: JSON.stringify({ recipeId, scheduledAt, clientUpdatedAt }),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`排程创建失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<ScheduledRecipeResponse>
    | ScheduledRecipeResponse
    | null;

  return parseResponse(json, '排程创建返回格式异常');
}

export async function updateScheduledRecipe(
  params: UpdateScheduledRecipeParams
): Promise<ScheduledRecipeResponse> {
  const { id, scheduledAt, clientUpdatedAt, token, signal } = params;
  const effectiveToken = token || await getAuthTokenAsync();
  const url = buildApiUrl(`${SCHEDULED_RECIPES_ENDPOINT}/${id}`);

  const response = await fetch(url, {
    method: 'PUT',
    headers: buildHeaders(effectiveToken),
    body: JSON.stringify({ scheduledAt, clientUpdatedAt }),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`排程更新失败: ${errorText || `HTTP ${response.status}`}`);
  }

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<ScheduledRecipeResponse>
    | ScheduledRecipeResponse
    | null;

  return parseResponse(json, '排程更新返回格式异常');
}

export async function deleteScheduledRecipe(
  params: DeleteScheduledRecipeParams
): Promise<void> {
  const { id, token, signal } = params;
  const effectiveToken = token || await getAuthTokenAsync();
  const url = buildApiUrl(`${SCHEDULED_RECIPES_ENDPOINT}/${id}`);

  const response = await fetch(url, {
    method: 'DELETE',
    headers: buildHeaders(effectiveToken),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    const error = new Error(`排程删除失败: ${errorText || `HTTP ${response.status}`}`);
    (error as { status?: number }).status = response.status;
    throw error;
  }
}
