import { buildApiUrl } from '../config/api';
import type { AdminRecipe, Recipe } from '../types';
import { getAuthToken } from './session';

export type AdminRecipeListResponse = {
  items: AdminRecipe[];
  nextCursor?: string | null;
};

export type UpdateAdminRecipePayload = {
  title?: string;
  description?: string;
  servings?: number | null;
  totalTime?: number | null;
  difficulty?: number | null;
  totalCalories?: number | null;
  imageUri?: string | null;
  ingredients?: Array<{ name: string; quantity: number; unit?: string | null }>;
  steps?: Array<{ stepNumber?: number | null; description?: string | null; stepMinutes?: number | null }>;
};

const clampDifficulty = (value: unknown): 1 | 2 | 3 | 4 | 5 => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 3;
  return Math.min(5, Math.max(1, Math.round(numeric))) as 1 | 2 | 3 | 4 | 5;
};

const mapBackendRecipeToRecipe = (recipe: any): Recipe => {
  const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
  const steps = Array.isArray(recipe?.steps) ? recipe.steps : [];
  const totalTime = Number(recipe?.totalTime ?? 0);
  const calories = recipe?.totalCalories != null ? Number(recipe.totalCalories) : 0;

  return {
    id: String(recipe?.id ?? ''),
    title: recipe?.title ?? '',
    description: recipe?.description ?? undefined,
    image: recipe?.imageUri ?? recipe?.image ?? '',
    difficulty: clampDifficulty(recipe?.difficulty),
    prepTime: Number(recipe?.prepTime ?? 0),
    cookTime: Number.isFinite(totalTime) ? totalTime : 0,
    calories: Number.isFinite(calories) ? calories : 0,
    servings: recipe?.servings != null ? Number(recipe.servings) : undefined,
    rating: recipe?.rating != null ? Number(recipe.rating) : undefined,
    ingredients: ingredients.map((ing: any) => ({
      name: ing?.name ?? ing?.ingredientName ?? ing?.parsedName ?? ing?.originalText ?? '',
      quantity: Number(ing?.quantity ?? 0),
      unit: ing?.unit ?? '',
    })),
    steps: steps
      .slice()
      .sort((a: any, b: any) => Number(a?.stepNumber ?? 0) - Number(b?.stepNumber ?? 0))
      .map((step: any) => step?.description ?? ''),
  };
};

export async function fetchAdminRecipes(
  limit = 50,
  tag?: string,
  cursor?: string | null,
  excludeViewed = false
): Promise<AdminRecipeListResponse> {
  const token = getAuthToken();
  const params = new URLSearchParams();
  params.set('limit', String(limit));
  if (tag) params.set('tag', tag);
  if (cursor) params.set('cursor', cursor);
  if (excludeViewed) params.set('excludeViewed', 'true');

  const url = buildApiUrl(`/api/recipes/admin-list?${params.toString()}`);
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Fetch admin recipes failed: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const payload = data?.data ?? data;
  const list = (Array.isArray(payload) ? payload : (payload?.items ?? payload?.recipes ?? [])) as any[];
  const nextCursor = !Array.isArray(payload) ? (payload?.nextCursor ?? payload?.cursor ?? null) : null;
  const items = list.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    imageUri: r.imageUri,
    totalTime: r.totalTime,
    totalCalories: r.totalCalories,
    difficulty: r.difficulty ?? 3,
    updatedAt: r.updatedAt,
  }));
  return { items, nextCursor };
}

export async function fetchRecipeById(id: string) {
  const token = getAuthToken();
  const url = buildApiUrl(`/api/recipes/${encodeURIComponent(id)}`);
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Fetch recipe failed: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const payload = data?.data ?? data;
  return mapBackendRecipeToRecipe(payload);
}

export async function updateAdminRecipe(id: string, payload: UpdateAdminRecipePayload) {
  const token = getAuthToken();
  const url = buildApiUrl(`/api/recipes/${encodeURIComponent(id)}`);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Update recipe failed: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const body = data?.data ?? data;
  return mapBackendRecipeToRecipe(body);
}
