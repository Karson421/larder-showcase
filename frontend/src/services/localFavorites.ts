/**
 * Local Favorites Storage
 *
 * Stores favorite recipe IDs locally for users who are not logged in.
 * When logged in, favorites are synced with the backend API.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const LOCAL_FAVORITES_KEY = 'localFavorites';

/**
 * Get all local favorite recipe IDs
 */
export async function getLocalFavorites(): Promise<string[]> {
  try {
    const data = await AsyncStorage.getItem(LOCAL_FAVORITES_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Check if a recipe is in local favorites
 */
export async function isLocalFavorite(recipeId: string): Promise<boolean> {
  const favorites = await getLocalFavorites();
  return favorites.includes(recipeId);
}

/**
 * Add a recipe to local favorites
 */
export async function addLocalFavorite(recipeId: string): Promise<void> {
  const favorites = await getLocalFavorites();
  if (!favorites.includes(recipeId)) {
    favorites.push(recipeId);
    await AsyncStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(favorites));
  }
}

/**
 * Remove a recipe from local favorites
 */
export async function removeLocalFavorite(recipeId: string): Promise<void> {
  const favorites = await getLocalFavorites();
  const filtered = favorites.filter((id) => id !== recipeId);
  await AsyncStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(filtered));
}

/**
 * Toggle a recipe's favorite status locally
 */
export async function toggleLocalFavorite(recipeId: string): Promise<boolean> {
  const isFav = await isLocalFavorite(recipeId);
  if (isFav) {
    await removeLocalFavorite(recipeId);
    return false;
  } else {
    await addLocalFavorite(recipeId);
    return true;
  }
}

/**
 * Clear all local favorites
 */
export async function clearLocalFavorites(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_FAVORITES_KEY);
}
