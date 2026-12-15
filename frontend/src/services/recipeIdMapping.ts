import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'recipeIdMapping';

type RecipeIdMapping = Record<string, string>;

let cachedMapping: RecipeIdMapping | null = null;
let loadPromise: Promise<RecipeIdMapping> | null = null;

function safeParseMapping(raw: string | null): RecipeIdMapping {
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};

    const result: RecipeIdMapping = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof key === 'string' && typeof value === 'string' && key.length > 0 && value.length > 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

async function loadMapping(): Promise<RecipeIdMapping> {
  if (cachedMapping) return cachedMapping;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const mapping = safeParseMapping(raw);
    cachedMapping = mapping;
    return mapping;
  })();

  return loadPromise.finally(() => {
    loadPromise = null;
  });
}

async function saveMapping(mapping: RecipeIdMapping): Promise<void> {
  cachedMapping = mapping;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mapping));
}

export function isGuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function getMappedRecipeId(clientRecipeId: string): Promise<string | null> {
  const mapping = await loadMapping();
  return mapping[clientRecipeId] ?? null;
}

export async function setMappedRecipeId(clientRecipeId: string, backendRecipeId: string): Promise<void> {
  if (!clientRecipeId || !backendRecipeId) return;
  if (clientRecipeId === backendRecipeId) return;

  const mapping = await loadMapping();
  if (mapping[clientRecipeId] === backendRecipeId) return;

  await saveMapping({
    ...mapping,
    [clientRecipeId]: backendRecipeId,
  });
}

export async function resolveRecipeId(clientRecipeId: string): Promise<string> {
  const mapped = await getMappedRecipeId(clientRecipeId);
  return mapped ?? clientRecipeId;
}

