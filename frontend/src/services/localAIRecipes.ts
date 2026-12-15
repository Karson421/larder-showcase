/**
 * Local AI Recipes Storage
 *
 * Stores AI-generated recipes locally with their full data.
 * This allows AI recipes to be favorited, added to meal plan, etc.
 * and persist across sessions.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Recipe } from '../types';

const AI_RECIPES_KEY = 'localAIRecipes';

/**
 * Check if a recipe ID is an AI-generated recipe
 */
export function isAIRecipeId(recipeId: string): boolean {
  return recipeId.startsWith('ai-recipe-');
}

/**
 * Get all stored AI recipes
 */
export async function getLocalAIRecipes(): Promise<Record<string, Recipe>> {
  try {
    const data = await AsyncStorage.getItem(AI_RECIPES_KEY);
    if (!data) return {};
    return JSON.parse(data);
  } catch {
    return {};
  }
}

/**
 * Get a single AI recipe by ID
 */
export async function getLocalAIRecipe(recipeId: string): Promise<Recipe | null> {
  const recipes = await getLocalAIRecipes();
  return recipes[recipeId] || null;
}

/**
 * Save an AI recipe locally
 */
export async function saveLocalAIRecipe(recipe: Recipe): Promise<void> {
  const recipes = await getLocalAIRecipes();
  recipes[recipe.id] = recipe;
  await AsyncStorage.setItem(AI_RECIPES_KEY, JSON.stringify(recipes));
}

/**
 * Remove an AI recipe from local storage
 */
export async function removeLocalAIRecipe(recipeId: string): Promise<void> {
  const recipes = await getLocalAIRecipes();
  delete recipes[recipeId];
  await AsyncStorage.setItem(AI_RECIPES_KEY, JSON.stringify(recipes));
}

/**
 * Get all AI recipe IDs that are also in favorites
 */
export async function getLocalAIRecipesList(): Promise<Recipe[]> {
  const recipes = await getLocalAIRecipes();
  return Object.values(recipes);
}

/**
 * Clear all local AI recipes
 */
export async function clearLocalAIRecipes(): Promise<void> {
  await AsyncStorage.removeItem(AI_RECIPES_KEY);
}
