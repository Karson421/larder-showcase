import { recipes as sourceRecipes } from './recipes';

// Shared seed user for all imported recipes
export const IMPORT_USER_ID = '11111111-1111-1111-1111-111111111111';

// Normalized row shapes for direct DB inserts
export interface DbRecipe {
  id: string;
  user_id: string;
  title: string;
  description: string;
  servings: number;
  total_time: number;
  total_calories: number;
  difficulty: number;
  is_favorite: number;
  image_uri: string | null;
  created_at: number | null;
  updated_at: number;
  rating: number;
  is_deleted: number;
}

export interface DbIngredient {
  id: string;
  name: string;
  category: string | null;
  created_at: number;
  updated_at: number;
  is_deleted: number;
}

export interface DbRecipeIngredient {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity: number;
  unit: string | null;
  created_at: number;
  updated_at: number;
  is_deleted: number;
}

export interface DbRecipeStep {
  id: string;
  recipe_id: string;
  step_number: number;
  description: string;
  step_minutes: number | null;
  created_at: number;
  updated_at: number;
  is_deleted: number;
}

export interface ConvertedData {
  recipeRows: DbRecipe[];
  ingredientRows: DbIngredient[];
  recipeIngredientRows: DbRecipeIngredient[];
  stepRows: DbRecipeStep[];
}

// Treat case-insensitive + simple pluralization variants as the same ingredient
const normalizeIngredientKey = (raw: string) => {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[.,]+$/g, '');
  if (cleaned.endsWith('ies')) return cleaned.slice(0, -3) + 'y';
  if (cleaned.endsWith('es') && cleaned.length > 3) return cleaned.slice(0, -2);
  if (cleaned.endsWith('s') && !cleaned.endsWith('ss'))
    return cleaned.slice(0, -1);
  return cleaned;
};

// 标准化食材名称（用于存储）- 与后端 IngredientNormalizationService 保持一致
const standardizeIngredientName = (raw: string): string => {
  const key = normalizeIngredientKey(raw);
  if (!key) return key;
  // 首字母大写，其余小写
  return key.charAt(0).toUpperCase() + key.slice(1);
};

// UUID generator that works in both Node (for prebuild script) and RN
const uuid = (): string =>
  typeof globalThis?.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

export const convertRecipes = (includedIds?: ReadonlySet<string>): ConvertedData => {
  const ingredientByKey = new Map<string, DbIngredient>();
  const recipeRows: DbRecipe[] = [];
  const recipeIngredientRows: DbRecipeIngredient[] = [];
  const stepRows: DbRecipeStep[] = [];

  const now = Date.now();

  for (const recipe of sourceRecipes) {
    if (includedIds && !includedIds.has(recipe.id)) continue;
    const legacyDescription = (recipe as any).description;
    const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
    const recipeId = recipe.id;

    recipeRows.push({
      id: recipeId,
      user_id: IMPORT_USER_ID,
      title: recipe.title,
      description: legacyDescription ?? recipe.steps?.[0] ?? '',
      servings: 1,
      total_time: totalTime,
      total_calories: recipe.calories ?? 0,
      difficulty: Number(recipe.difficulty),
      is_favorite: 0,
      image_uri: recipe.image ?? null,
      created_at: now,
      updated_at: now,
      rating: recipe.rating ?? 0,
      is_deleted: 0,
    });

    for (const ing of recipe.ingredients) {
      const key = normalizeIngredientKey(ing.name);
      if (!ingredientByKey.has(key)) {
        // 使用标准化名称而不是原始名称
        const standardizedName = standardizeIngredientName(ing.name);
        ingredientByKey.set(key, {
          id: uuid(),
          name: standardizedName,
          category: null,
          created_at: now,
          updated_at: now,
          is_deleted: 0,
        });
      }
      const ingredient = ingredientByKey.get(key)!;
      recipeIngredientRows.push({
        id: uuid(),
        recipe_id: recipeId,
        ingredient_id: ingredient.id,
        quantity: ing.quantity,
        unit: ing.unit ?? null,
        created_at: now,
        updated_at: now,
        is_deleted: 0,
      });
    }

    recipe.steps.forEach((desc: string, idx: number) => {
      stepRows.push({
        id: uuid(),
        recipe_id: recipeId,
        step_number: idx + 1,
        description: desc,
        step_minutes: null,
        created_at: now,
        updated_at: now,
        is_deleted: 0,
      });
    });
  }

  const ingredientRows = Array.from(ingredientByKey.values());

  return { recipeRows, ingredientRows, recipeIngredientRows, stepRows };
};

export default convertRecipes;
