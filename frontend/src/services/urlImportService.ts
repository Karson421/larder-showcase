import * as Crypto from 'expo-crypto';
import { getDb } from '../db';
import type { Recipe, RecipeIngredient } from '../types';

/**
 * 从 URL 提取的原始数据格式
 */
interface ExtractedRecipeData {
  title: string;
  ingredients: string[]; // 例如：["2 cups flour", "1 tsp salt"]
  steps: string[];
  image?: string;
  description?: string;
  prepTime?: number;
  cookTime?: number;
  calories?: number;
  servings?: number;
}

/**
 * 解析食材字符串
 * 例如："2 cups flour" -> { name: "flour", quantity: 2, unit: "cup" }
 */
function parseIngredient(ingredientStr: string): RecipeIngredient {
  // 移除多余空格
  const cleaned = ingredientStr.trim();

  // 尝试匹配数量、单位、名称
  // 模式1: "2 cups flour"
  const pattern1 = /^(\d+(?:\.\d+)?)\s+(\w+)\s+(.+)$/;
  const match1 = cleaned.match(pattern1);
  if (match1) {
    return {
      name: match1[3].trim(),
      quantity: parseFloat(match1[1]),
      unit: match1[2].trim(),
    };
  }

  // 模式2: "2 cups" (只有数量和单位，名称在后面)
  const pattern2 = /^(\d+(?:\.\d+)?)\s+(\w+)$/;
  const match2 = cleaned.match(pattern2);
  if (match2) {
    // 如果只有数量和单位，尝试从后面提取名称
    const rest = cleaned.replace(pattern2, '').trim();
    return {
      name: rest || cleaned,
      quantity: parseFloat(match2[1]),
      unit: match2[2].trim(),
    };
  }

  // 模式3: 只有名称（没有数量和单位）
  return {
    name: cleaned,
    quantity: 1,
    unit: 'piece',
  };
}

/**
 * 获取当前用户 ID（临时方案）
 * 后续需要从用户登录状态获取
 */
async function getCurrentUserId(): Promise<string> {
  // TODO: 从用户登录状态获取
  // 临时方案：返回默认用户 ID 或从 AsyncStorage 获取
  try {
    const db = getDb();
    const result = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM users LIMIT 1'
    );
    return result?.id || 'default-user-id';
  } catch {
    return 'default-user-id';
  }
}

/**
 * 保存 URL 导入的食谱到数据库
 */
export const saveImportedRecipe = async (
  extractedData: ExtractedRecipeData,
  sourceUrl: string
): Promise<string> => {
  try {
    const now = Date.now();
    const recipeId = Crypto.randomUUID();
    const userId = await getCurrentUserId();
    const db = getDb();

    // 1. 解析 ingredients
    const parsedIngredients = extractedData.ingredients.map(parseIngredient);

    // 2. 准备食谱主表数据
    const recipeData = {
      id: recipeId,
      user_id: userId,
      title: extractedData.title || '未命名食谱',
      description: extractedData.description || null,
      servings: extractedData.servings || null,
      total_time:
        extractedData.prepTime || extractedData.cookTime
          ? (extractedData.prepTime || 0) + (extractedData.cookTime || 0)
          : null,
      total_calories: extractedData.calories || null,
      is_favorite: 0,
      image_uri: extractedData.image || null,
      created_at: now,
      updated_at: now,
      is_deleted: 0,
    };

    // 3. 使用事务保存所有数据
    await db.withTransactionAsync(async () => {
      // 3.1 保存食谱主表
      const recipeColumns = Object.keys(recipeData).join(',');
      const recipePlaceholders = Object.keys(recipeData)
        .map(() => '?')
        .join(',');
      const recipeValues = Object.values(recipeData);

      await db.runAsync(
        `INSERT INTO recipes (${recipeColumns}) VALUES (${recipePlaceholders})`,
        recipeValues as any[]
      );

      // 3.2 保存 ingredients（需要先查找或创建 ingredient 记录）
      // 规范化函数（与后端 IngredientNormalizationService 保持一致）
      const normalizeIngredientKey = (raw: string): string => {
        const cleaned = raw
          .trim()
          .toLowerCase()
          .replace(/[.,]+$/g, '');
        if (cleaned.endsWith('ies')) return cleaned.slice(0, -3) + 'y';
        if (cleaned.endsWith('es') && cleaned.length > 3)
          return cleaned.slice(0, -2);
        if (cleaned.endsWith('s') && !cleaned.endsWith('ss'))
          return cleaned.slice(0, -1);
        return cleaned;
      };

      const standardizeIngredientName = (raw: string): string => {
        const key = normalizeIngredientKey(raw);
        if (!key) return key;
        return key.charAt(0).toUpperCase() + key.slice(1);
      };

      for (let i = 0; i < parsedIngredients.length; i++) {
        const ing = parsedIngredients[i];
        const normalizedKey = normalizeIngredientKey(ing.name);
        const standardizedName = standardizeIngredientName(ing.name);

        // 查找或创建 ingredient（使用规范化 key 匹配）
        let ingredientId: string;

        // 先尝试使用规范化 key 查找（如果数据库有 normalize_ingredient_key 函数）
        // 否则回退到加载所有食材到内存匹配
        const allIngredients = await db.getAllAsync<{
          id: string;
          name: string;
        }>('SELECT id, name FROM ingredients WHERE is_deleted = 0');

        const existingIng = allIngredients.find(
          (item) => normalizeIngredientKey(item.name) === normalizedKey
        );

        if (existingIng) {
          ingredientId = existingIng.id;
        } else {
          // 创建新的 ingredient（使用标准化名称）
          ingredientId = Crypto.randomUUID();
          await db.runAsync(
            `INSERT INTO ingredients (id, name, category, updated_at, is_deleted)
             VALUES (?, ?, ?, ?, ?)`,
            [ingredientId, standardizedName, null, now, 0]
          );
        }

        // 保存 recipe_ingredient 关联
        const recipeIngredientId = Crypto.randomUUID();
        await db.runAsync(
          `INSERT INTO recipe_ingredients 
           (id, recipe_id, ingredient_id, quantity, unit, updated_at, is_deleted)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            recipeIngredientId,
            recipeId,
            ingredientId,
            ing.quantity,
            ing.unit,
            now,
            0,
          ]
        );
      }

      // 3.3 保存 steps
      for (let i = 0; i < extractedData.steps.length; i++) {
        const stepId = Crypto.randomUUID();
        await db.runAsync(
          `INSERT INTO recipe_steps 
           (id, recipe_id, step_number, description, step_minutes, updated_at, is_deleted)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [stepId, recipeId, i + 1, extractedData.steps[i], null, now, 0]
        );
      }

      // 3.4 写入同步队列
      const queuePayload = JSON.stringify(recipeData);
      await db.runAsync(
        `INSERT INTO sync_queue 
         (id, table_name, row_id, operation_type, payload, timestamp, sync_status) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          Crypto.randomUUID(),
          'recipes',
          recipeId,
          'INSERT',
          queuePayload,
          now,
          0,
        ]
      );
    });

    console.log('✅ URL 导入的食谱已保存到数据库:', recipeId);
    return recipeId;
  } catch (error) {
    console.error('❌ 保存导入食谱失败:', error);
    throw error;
  }
};

/**
 * 从数据库读取食谱并转换为前端类型
 * （用于显示）
 */
export const getRecipeForDisplay = async (
  recipeId: string
): Promise<Recipe | null> => {
  try {
    const db = getDb();
    // 1. 获取食谱主表
    const recipe = await db.getFirstAsync<any>(
      `SELECT * FROM recipes WHERE id = ? AND is_deleted = 0`,
      [recipeId]
    );

    if (!recipe) return null;

    // 2. 获取 ingredients
    const ingredients = await db.getAllAsync<any>(
      `SELECT i.name, ri.quantity, ri.unit
       FROM recipe_ingredients ri
       JOIN ingredients i ON ri.ingredient_id = i.id
       WHERE ri.recipe_id = ? AND ri.is_deleted = 0
       ORDER BY ri.updated_at`,
      [recipeId]
    );

    // 3. 获取 steps
    const steps = await db.getAllAsync<any>(
      `SELECT description
       FROM recipe_steps
       WHERE recipe_id = ? AND is_deleted = 0
       ORDER BY step_number`,
      [recipeId]
    );

    // 4. 转换为前端类型
    return {
      id: recipe.id,
      title: recipe.title,
      image: recipe.image_uri || '',
      difficulty: 3 as const, // 默认值，后续可以从数据库读取
      prepTime: 0, // 需要从 total_time 或其他字段计算
      cookTime: recipe.total_time || 0,
      calories: recipe.total_calories || 0,
      ingredients: ingredients.map((ing: any) => ({
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit,
      })),
      steps: steps.map((step: any) => step.description),
    };
  } catch (error) {
    console.error('❌ 获取食谱失败:', error);
    return null;
  }
};
