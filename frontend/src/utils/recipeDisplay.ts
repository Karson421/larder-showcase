import type { Recipe } from '../types';

export function formatRecipeTime(minutes: number | undefined | null): string {
  const total = Math.max(0, Math.round(minutes || 0));
  if (total >= 1440) return `${Math.floor(total / 1440)}d`;
  if (total >= 60) {
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    if (total > 120 && mins === 0) return `${hours}h+`;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${total}m`;
}

/** Calories are optional in imported/sample data. Treat missing or non-positive values as unknown. */
export function getRecipeCalories(recipe: Pick<Recipe, 'calories'>): number | null {
  const value = Number(recipe.calories);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

export function formatCalories(recipe: Pick<Recipe, 'calories'>, unit = 'kcal'): string | null {
  const calories = getRecipeCalories(recipe);
  return calories === null ? null : `${calories} ${unit}`;
}

const NON_SCALABLE_UNITS = new Set([
  'optional',
  'to taste',
  'to cover',
  'as needed',
  'to serve',
  'for garnish',
  '少许',
  '适量',
  '按需',
]);

function localizedLabel(unit: string, language: string): string | null {
  const normalized = unit.toLowerCase().trim();
  const zh = language.toLowerCase().startsWith('zh');
  if (!normalized) return null;
  if (normalized === 'optional') return zh ? '可选' : 'optional';
  if (normalized === 'to taste') return zh ? '少许' : 'to taste';
  if (normalized === 'to cover') return zh ? '适量（没过食材）' : 'to cover';
  if (normalized === 'as needed') return zh ? '按需' : 'as needed';
  if (normalized === 'to serve') return zh ? '佐餐用' : 'to serve';
  if (normalized === 'for garnish') return zh ? '装饰用' : 'for garnish';
  if (normalized === '少许') return zh ? '少许' : 'a pinch';
  if (normalized === '适量') return zh ? '适量' : 'as needed';
  if (normalized === '按需') return zh ? '按需' : 'as needed';
  return null;
}

export function isNonScalableIngredient(quantity: number, unit: string | undefined | null): boolean {
  const normalized = String(unit || '').toLowerCase().trim();
  if (NON_SCALABLE_UNITS.has(normalized)) return true;
  return !Number.isFinite(quantity) || quantity <= 0;
}

export function formatScaledQuantity(quantity: number): string {
  if (!Number.isFinite(quantity)) return '';
  const rounded = Math.round(quantity * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1).replace(/\.0$/, '');
}

/**
 * Formats an ingredient amount for display.
 * - "少许 / to taste / optional" style entries keep their words and never scale.
 * - Zero-quantity entries with a regular unit (e.g. 0 g from sample data) fall back to a
 *   readable "as needed / 适量" label instead of showing "0 g".
 * - Numeric entries scale by portions.
 */
export function formatIngredientAmount(
  quantity: number,
  unit: string | undefined | null,
  portions: number,
  language: string
): string {
  const zh = language.toLowerCase().startsWith('zh');
  const rawUnit = String(unit || '').trim();
  const label = localizedLabel(rawUnit, language);

  if (NON_SCALABLE_UNITS.has(rawUnit.toLowerCase()) || !Number.isFinite(quantity) || quantity <= 0) {
    if (label) return label;
    if (rawUnit && !zh) return rawUnit;
    return zh ? '适量' : 'as needed';
  }

  const scaled = formatScaledQuantity(quantity * Math.max(1, portions));
  return rawUnit ? `${scaled} ${rawUnit}` : scaled;
}
