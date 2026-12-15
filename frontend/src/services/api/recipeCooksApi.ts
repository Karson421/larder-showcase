import { buildApiUrl } from '../../config/api';
import { getAuthToken } from '../session';

export type RecordRecipeCookParams = {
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

export async function recordRecipeCook(
  recipeId: string,
  params: RecordRecipeCookParams = {}
): Promise<void> {
  const { token, signal } = params;
  const effectiveToken = token || getAuthToken();
  const url = buildApiUrl(`/api/recipes/${recipeId}/cook`);

  const response = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(effectiveToken),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`记录下厨失败: ${errorText || `HTTP ${response.status}`}`);
  }
}
