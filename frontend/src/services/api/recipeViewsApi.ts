import { buildApiUrl } from '../../config/api';
import { getAuthToken } from '../session';

export type RecordRecipeViewParams = {
  token?: string;
  signal?: AbortSignal;
};

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

export async function recordRecipeView(
  recipeId: string,
  params: RecordRecipeViewParams = {}
): Promise<void> {
  const { token, signal } = params;
  const effectiveToken = token || getAuthToken();
  const url = buildApiUrl(`/api/recipes/${recipeId}/view`);

  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(effectiveToken),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`记录浏览失败: ${errorText || `HTTP ${response.status}`}`);
  }
}
