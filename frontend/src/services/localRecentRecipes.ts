import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Recipe } from '../types';

export const RECENTLY_VIEWED_STORAGE_KEY = 'recentlyViewedRecipesLocal';
export const RECENTLY_COOKED_STORAGE_KEY = 'recentlyCookedRecipesLocal';

function parseRecipes(raw: string | null): Recipe[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Recipe[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function dedupeAndPrepend(recipes: Recipe[], recipe: Recipe, limit: number): Recipe[] {
  const filtered = recipes.filter((item) => item.id !== recipe.id);
  return [recipe, ...filtered].slice(0, limit);
}

export async function getRecentlyViewedLocal(): Promise<Recipe[]> {
  const raw = await AsyncStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
  return parseRecipes(raw);
}

export async function getRecentlyCookedLocal(): Promise<Recipe[]> {
  const raw = await AsyncStorage.getItem(RECENTLY_COOKED_STORAGE_KEY);
  return parseRecipes(raw);
}

export async function setRecentlyViewedLocal(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(recipes));
}

export async function setRecentlyCookedLocal(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(RECENTLY_COOKED_STORAGE_KEY, JSON.stringify(recipes));
}

export async function touchRecentlyViewedLocal(
  recipe: Recipe,
  limit: number
): Promise<Recipe[]> {
  const current = await getRecentlyViewedLocal();
  const next = dedupeAndPrepend(current, recipe, limit);
  await setRecentlyViewedLocal(next);
  return next;
}

export async function touchRecentlyCookedLocal(
  recipe: Recipe,
  limit: number
): Promise<Recipe[]> {
  const current = await getRecentlyCookedLocal();
  const next = dedupeAndPrepend(current, recipe, limit);
  await setRecentlyCookedLocal(next);
  return next;
}
