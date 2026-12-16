import { DEV_MODE } from '../config/devMode';
import { localImageRecipeIds } from '../data/homePageData';
import * as SQLite from 'expo-sqlite';
import { seedDietaryPreferences } from './dietarySeeds';
import { convertRecipes, IMPORT_USER_ID } from '../data/convertRecipes';

// 實際寫入 SQLite 的腳本，先 seed 飲食偏好，再判斷 recipes 是否已有資料；若沒有，呼叫 convertRecipes() 拿到陣列，另外生成排程和購物清單，然後在一個 transaction 中依序插入 users、ingredients、recipes、recipe_ingredients、recipe_steps、scheduled_recipes、shopping_items。所以 convertRecipes 是資料整形器，seed.ts 是 orchestrator + 寫 DB（還加了示範排程/購物清單）。

// UUID helper that works in both Node (for scripts) and React Native
const uuid = (): string =>
  typeof globalThis?.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

const DAY_MS = 24 * 60 * 60 * 1000;
const formatDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Seed database with converted recipes data.
 * Uses the existing recipes.ts dataset and normalizes it to the schema.
 */
export async function seedDatabase(db: SQLite.SQLiteDatabase) {
  try {
    await seedDietaryPreferences(db);

    const recipesCountRow = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM recipes'
    );
    const recipesCount = recipesCountRow?.count || 0;

    if (recipesCount !== 0) {
      console.log('[DB] seed skipped (data exists)');
      return;
    }

    const { recipeRows, ingredientRows, recipeIngredientRows, stepRows } =
      convertRecipes(DEV_MODE ? new Set(localImageRecipeIds) : undefined);
    const recipeIngredientsByRecipe = recipeIngredientRows.reduce(
      (acc, ri) => {
        const list = acc.get(ri.recipe_id) ?? [];
        list.push(ri);
        acc.set(ri.recipe_id, list);
        return acc;
      },
      new Map<string, typeof recipeIngredientRows>()
    );

    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    const schedulePlans = recipeRows.slice(0, 2).map((recipe, idx) => ({
      recipeId: recipe.id,
      date: formatDate(new Date(startDate.getTime() + idx * DAY_MS)),
    }));

    console.log(
      `[DB] seeding database with ${recipeRows.length} recipes, ${ingredientRows.length} ingredients...`
    );

    await db.withTransactionAsync(async () => {
      const now = Date.now();
      const scheduledRecipes = schedulePlans.map((plan) => ({
        id: uuid(),
        user_id: IMPORT_USER_ID,
        recipe_id: plan.recipeId,
        date: plan.date,
        created_at: now,
        updated_at: now,
        is_deleted: 0,
      }));

      const shoppingByIngredient = new Map<
        string,
        { ingredient_id: string; quantity: number; unit: string | null }
      >();

      for (const scheduled of scheduledRecipes) {
        const recipeIngredients =
          recipeIngredientsByRecipe.get(scheduled.recipe_id) ?? [];
        for (const ing of recipeIngredients) {
          const key = `${ing.ingredient_id}|${ing.unit ?? ''}`;
          const current = shoppingByIngredient.get(key);
          if (current) {
            current.quantity += ing.quantity;
          } else {
            shoppingByIngredient.set(key, {
              ingredient_id: ing.ingredient_id,
              quantity: ing.quantity,
              unit: ing.unit ?? null,
            });
          }
        }
      }

      const shoppingItems = Array.from(shoppingByIngredient.values()).map(
        (entry) => ({
          id: uuid(),
          user_id: IMPORT_USER_ID,
          ingredient_id: entry.ingredient_id,
          quantity: entry.quantity,
          unit: entry.unit,
          is_purchased: 0,
          created_at: now,
          updated_at: now,
          is_deleted: 0,
        })
      );

      // users (single seed user)
      await db.runAsync(
        `INSERT OR IGNORE INTO users (
          id, name, email, google_identifier, height_cm, weight_kg,
          diet_preference, meal_calorie_target, allergies, created_at,
          updated_at, is_deleted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          IMPORT_USER_ID,
          'Seed User',
          'demo@example.com',
          null,
          175,
          75,
          null,
          700,
          '["peanut"]',
          now,
          now,
        ]
      );

      // ingredients
      for (const ing of ingredientRows) {
        await db.runAsync(
          'INSERT INTO ingredients (id, name, category, created_at, updated_at, is_deleted) VALUES (?, ?, ?, ?, ?, ?)',
          [
            ing.id,
            ing.name,
            ing.category,
            ing.created_at,
            ing.updated_at,
            ing.is_deleted,
          ]
        );
      }

      // recipes
      for (const recipe of recipeRows) {
        await db.runAsync(
          `INSERT INTO recipes (
            id, user_id, title, description, servings, total_time,
            total_calories, difficulty, is_favorite, image_uri,
            created_at, updated_at, rating, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            recipe.id,
            recipe.user_id,
            recipe.title,
            recipe.description,
            recipe.servings,
            recipe.total_time,
            recipe.total_calories,
            recipe.difficulty,
            recipe.is_favorite,
            recipe.image_uri,
            recipe.created_at,
            recipe.updated_at,
            recipe.rating,
            recipe.is_deleted,
          ]
        );
      }

      // recipe_ingredients
      for (const ri of recipeIngredientRows) {
        await db.runAsync(
          `INSERT INTO recipe_ingredients (
            id, recipe_id, ingredient_id, quantity, unit,
            created_at, updated_at, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ri.id,
            ri.recipe_id,
            ri.ingredient_id,
            ri.quantity,
            ri.unit,
            ri.created_at,
            ri.updated_at,
            ri.is_deleted,
          ]
        );
      }

      // recipe_steps
      for (const step of stepRows) {
        await db.runAsync(
          `INSERT INTO recipe_steps (
            id, recipe_id, step_number, description, step_minutes,
            created_at, updated_at, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            step.id,
            step.recipe_id,
            step.step_number,
            step.description,
            step.step_minutes,
            step.created_at,
            step.updated_at,
            step.is_deleted,
          ]
        );
      }

      // scheduled_recipes (sample plans for the seed user)
      for (const scheduled of scheduledRecipes) {
        await db.runAsync(
          `INSERT INTO scheduled_recipes (
            id, user_id, recipe_id, date, created_at, updated_at, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            scheduled.id,
            scheduled.user_id,
            scheduled.recipe_id,
            scheduled.date,
            scheduled.created_at,
            scheduled.updated_at,
            scheduled.is_deleted,
          ]
        );
      }

      // shopping_items (ingredients for the scheduled recipes)
      for (const item of shoppingItems) {
        await db.runAsync(
          `INSERT INTO shopping_items (
            id, user_id, ingredient_id, quantity, unit, is_purchased,
            created_at, updated_at, is_deleted
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            item.user_id,
            item.ingredient_id,
            item.quantity,
            item.unit,
            item.is_purchased,
            item.created_at,
            item.updated_at,
            item.is_deleted,
          ]
        );
      }
    });

    console.log('[DB] seed completed');
  } catch (seedErr) {
    throw seedErr;
  }
}

export default seedDatabase;
