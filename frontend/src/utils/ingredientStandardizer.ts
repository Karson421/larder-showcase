/**
 * 食材标准化工具
 * 用于在前端显示时将原始食材名称转换为标准名称
 * 支持完全匹配和模糊匹配
 *
 * 性能优化：
 * - 使用 Map 进行 O(1) 查找
 * - 数据持久化到 AsyncStorage（避免每次启动都加载）
 * - 模糊匹配可禁用（默认启用，但可配置）
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildApiUrl } from '../config/api';

export interface StandardIngredient {
  id: number;
  name: string;
  normalizedKey: string;
  frequency: number;
  variantCount: number;
}

export interface IngredientMapping {
  ingredientId: string;
  ingredientName: string;
  standardId: number;
  standardName: string;
  normalizedKey: string;
}

// 本地缓存（内存）
let standardIngredientsCache: StandardIngredient[] | null = null;
let mappingsCache: Map<string, string> | null = null; // ingredientName -> standardName
let normalizedKeyCache: Map<string, string> | null = null; // normalizedKey -> standardName
// 用于记录已处理的食材，避免重复日志
const processedIngredients = new Set<string>();

// AsyncStorage 键名
const STORAGE_KEY_STANDARDS = 'standard_ingredients_cache';
const STORAGE_KEY_MAPPINGS = 'ingredient_mappings_cache';
const STORAGE_KEY_VERSION = 'standard_ingredients_version';
const CACHE_VERSION = '1.0.1'; // 更新数据结构时修改版本号（修改此版本号可强制清除缓存并从数据库重新加载）

/**
 * 从 AsyncStorage 加载缓存（优先使用本地缓存）
 */
async function loadFromLocalStorage(): Promise<boolean> {
  try {
    const [standardsJson, mappingsJson, version] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_STANDARDS),
      AsyncStorage.getItem(STORAGE_KEY_MAPPINGS),
      AsyncStorage.getItem(STORAGE_KEY_VERSION),
    ]);

    // 检查版本是否匹配
    if (version !== CACHE_VERSION) {
      console.log('缓存版本不匹配，需要重新加载');
      return false;
    }

    if (standardsJson && mappingsJson) {
      const standards = JSON.parse(standardsJson);
      const mappings = JSON.parse(mappingsJson);

      standardIngredientsCache = standards;
      mappingsCache = new Map();
      normalizedKeyCache = new Map();

      // 构建映射表（O(1) 查找）
      mappings.forEach((m: IngredientMapping) => {
        mappingsCache!.set(m.ingredientName.toLowerCase(), m.standardName);
      });

      // 构建 normalizedKey 索引（O(1) 查找）
      standards.forEach((s: StandardIngredient) => {
        normalizedKeyCache!.set(s.normalizedKey, s.name);
      });

      console.log(
        `✅ 从本地缓存加载: ${standardIngredientsCache!.length} 条标准食材，${mappingsCache!.size} 条映射关系`
      );
      return true;
    }
  } catch (error) {
    console.error('从本地缓存加载失败:', error);
  }
  return false;
}

/**
 * 保存到 AsyncStorage（持久化缓存）
 */
async function saveToLocalStorage(
  standards: StandardIngredient[],
  mappings: IngredientMapping[]
): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEY_STANDARDS, JSON.stringify(standards)),
      AsyncStorage.setItem(STORAGE_KEY_MAPPINGS, JSON.stringify(mappings)),
      AsyncStorage.setItem(STORAGE_KEY_VERSION, CACHE_VERSION),
    ]);
    console.log('标准食材数据已保存到本地缓存');
  } catch (error) {
    console.error('保存到本地缓存失败:', error);
  }
}

/**
 * 清除本地缓存（强制下次从数据库重新加载）
 * 可以在开发时调用此函数来清除缓存
 */
export async function clearIngredientCache(): Promise<void> {
  try {
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEY_STANDARDS),
      AsyncStorage.removeItem(STORAGE_KEY_MAPPINGS),
      AsyncStorage.removeItem(STORAGE_KEY_VERSION),
    ]);
    // 同时清除内存缓存
    standardIngredientsCache = null;
    mappingsCache = null;
    normalizedKeyCache = null;
    console.log('✅ 标准食材缓存已清除，下次启动将从数据库重新加载');
  } catch (error) {
    console.error('清除缓存失败:', error);
  }
}

/**
 * 从后端加载标准食材表和映射表（一次性加载，本地缓存）
 */
export async function loadStandardIngredients(): Promise<void> {
  try {
    // 1. 先尝试从本地缓存加载（快速）
    // 在开发环境下，如果设置了环境变量，强制从数据库重新加载
    const forceReloadFromDb =
      __DEV__ && process.env.EXPO_PUBLIC_FORCE_RELOAD_INGREDIENTS === 'true';

    // 开发环境下默认强制从数据库加载（测试 API 功能）
    const skipCache = __DEV__ || forceReloadFromDb;

    if (skipCache) {
      console.log('🔧 开发模式：强制从数据库重新加载（跳过缓存）');
      // 清除旧缓存
      await Promise.all([
        AsyncStorage.removeItem(STORAGE_KEY_STANDARDS),
        AsyncStorage.removeItem(STORAGE_KEY_MAPPINGS),
        AsyncStorage.removeItem(STORAGE_KEY_VERSION),
      ]);
    } else {
      const loadedFromCache = await loadFromLocalStorage();
      if (loadedFromCache) {
        return; // 已从本地加载，无需网络请求
      }
    }

    // 2. 从后端 API 加载（首次运行或缓存过期）
    console.log('从后端 API 加载标准食材数据...');

    // 使用统一的 API 配置
    const standardsUrl = buildApiUrl('api/StandardIngredients');
    const mappingsUrl = buildApiUrl('api/StandardIngredients/mappings');

    console.log('API 地址:', { standardsUrl, mappingsUrl });

    const [standardsResponse, mappingsResponse] = await Promise.all([
      fetch(standardsUrl),
      fetch(mappingsUrl),
    ]);

    // 检查响应状态
    if (!standardsResponse.ok) {
      const errorText = await standardsResponse.text().catch(() => '');
      throw new Error(
        `API 请求失败 (${standardsResponse.status}): ${errorText.substring(0, 100)}`
      );
    }
    if (!mappingsResponse.ok) {
      const errorText = await mappingsResponse.text().catch(() => '');
      throw new Error(
        `API 请求失败 (${mappingsResponse.status}): ${errorText.substring(0, 100)}`
      );
    }

    const standardsData = await standardsResponse.json();
    const mappingsData = await mappingsResponse.json();

    const standards = standardsData.data || [];
    const mappings = mappingsData.data || [];

    // 3. 构建内存缓存
    standardIngredientsCache = standards;
    mappingsCache = new Map();
    normalizedKeyCache = new Map();

    // 构建映射表（O(1) 查找）
    mappings.forEach((m: IngredientMapping) => {
      mappingsCache!.set(m.ingredientName.toLowerCase(), m.standardName);
    });

    // 构建 normalizedKey 索引（O(1) 查找）
    standards.forEach((s: StandardIngredient) => {
      normalizedKeyCache!.set(s.normalizedKey, s.name);
    });

    // 4. 保存到本地缓存（下次启动时直接使用）
    await saveToLocalStorage(standards, mappings);

    console.log(
      `✅ 已加载 ${standards.length} 条标准食材，${mappings.length} 条映射关系`
    );
  } catch (error) {
    console.error('❌ 加载标准食材失败:', error);
    console.log('尝试从本地缓存加载...');

    // 如果加载失败，尝试使用本地缓存（即使版本不匹配）
    const loadedFromCache = await loadFromLocalStorage();

    // 如果本地缓存也没有，尝试使用降级数据（常见食材）
    if (!loadedFromCache && !standardIngredientsCache) {
      console.warn('⚠️ 无法加载标准食材数据，尝试使用降级数据...');
      try {
        // 尝试加载降级数据（包含最常见的食材）
        const fallbackData = require('../data/fallbackStandardIngredients.json');
        const fallbackStandards = fallbackData.standards || [];

        standardIngredientsCache = fallbackStandards;
        mappingsCache = new Map();
        normalizedKeyCache = new Map();

        // 构建 normalizedKey 索引
        fallbackStandards.forEach((s: StandardIngredient) => {
          normalizedKeyCache!.set(s.normalizedKey, s.name);
        });

        console.log(
          `✅ 已加载降级数据: ${fallbackStandards.length} 条常见标准食材`
        );
        console.log('⚠️ 注意：降级数据只包含常见食材，部分食材可能无法标准化');
      } catch (fallbackError) {
        console.error('❌ 加载降级数据也失败:', fallbackError);
        console.warn('⚠️ 将显示原始名称（无标准化）');
        standardIngredientsCache = [];
        mappingsCache = new Map();
        normalizedKeyCache = new Map();
      }
    }
  }
}

/**
 * 计算字符串相似度（Levenshtein 距离归一化）
 * 性能优化：限制最大字符串长度，避免计算过长字符串
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase();
  const s2 = str2.toLowerCase();

  if (s1 === s2) return 1.0;
  if (s1.length === 0 || s2.length === 0) return 0.0;

  // 性能优化：如果长度差异太大，直接返回低相似度
  const lenDiff = Math.abs(s1.length - s2.length);
  const maxLen = Math.max(s1.length, s2.length);
  if (lenDiff > maxLen * 0.5) {
    return 0.0; // 长度差异超过50%，相似度很低
  }

  const distance = levenshteinDistance(s1, s2);
  return 1 - distance / maxLen;
}

/**
 * 计算 Levenshtein 距离（优化版：限制最大距离）
 */
function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;

  // 性能优化：如果长度差异太大，直接返回最大距离
  if (Math.abs(len1 - len2) > Math.max(len1, len2) * 0.5) {
    return Math.max(len1, len2);
  }

  // 使用滚动数组优化内存（只保留两行）
  let prevRow = new Array(len2 + 1).fill(0).map((_, i) => i);
  let currRow = new Array(len2 + 1).fill(0);

  for (let i = 1; i <= len1; i++) {
    currRow[0] = i;
    for (let j = 1; j <= len2; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        currRow[j] = prevRow[j - 1];
      } else {
        currRow[j] = Math.min(
          prevRow[j] + 1, // deletion
          currRow[j - 1] + 1, // insertion
          prevRow[j - 1] + 1 // substitution
        );
      }
    }
    [prevRow, currRow] = [currRow, prevRow];
  }

  return prevRow[len2];
}

/**
 * 规范化食材名称（用于匹配）
 * 提取核心食材名称，移除修饰词、前缀、后缀等
 */
function normalizeKey(name: string): string {
  let cleaned = name.toLowerCase().trim();

  // 1. 移除括号内容（包括 "for xxx"）
  cleaned = cleaned.replace(/\([^)]*\)/g, '');

  // 2. 移除常见前缀（如 "additional", "extra", "optional" 等）
  cleaned = cleaned.replace(
    /^(additional|extra|optional|more|less|some|any|a\s+|an\s+)\s+/i,
    ''
  );

  // 3. 移除 "for ..." 后缀（如 "sugar for decoration" -> "sugar"）
  // 使用更通用的模式，匹配所有 "for ..." 的情况
  cleaned = cleaned.replace(/\s+for\s+.*$/i, '');

  // 4. 移除逗号后的描述（如 "chicken, pieces" -> "chicken"）
  // 但保留重要的复合词（如 "ground beef"）
  cleaned = cleaned.replace(
    /,\s*(diced|chopped|sliced|melted|drained|mashed|boneless|skinless|ground|finely|thinly|thickly|crushed|shredded|grated|cooked|raw|fresh|frozen|canned|peeled|seeded|cored|trimmed|cleaned|washed|whole|halved|quartered|cubed|julienned|matchstick|optional|for garnish|to taste|as needed|pieces?|chunks?|slices?|diced|minced|beaten|separated|softened|chilled|warmed|condensed|nonfat|double|single|top|bottom|cut\s+into|1-.*).*$/i,
    ''
  );

  // 5. 移除末尾标点
  cleaned = cleaned.replace(/[.,;:!?]+$/, '');

  // 6. 规范化空格
  cleaned = cleaned.replace(/\s+/g, ' ');

  // 7. 简单复数处理（移除末尾的 s，但保留 ss、ies 等特殊情况）
  if (cleaned.endsWith('ies') && cleaned.length > 3) {
    cleaned = cleaned.slice(0, -3) + 'y';
  } else if (
    cleaned.endsWith('es') &&
    cleaned.length > 3 &&
    !cleaned.endsWith('ses') &&
    !cleaned.endsWith('xes') &&
    !cleaned.endsWith('zes')
  ) {
    cleaned = cleaned.slice(0, -2);
  } else if (
    cleaned.endsWith('s') &&
    !cleaned.endsWith('ss') &&
    cleaned.length > 1
  ) {
    // 排除不可数名词
    const uncountableNouns = [
      'rice',
      'cheese',
      'fish',
      'bread',
      'water',
      'milk',
      'sugar',
      'salt',
      'flour',
      'butter',
      'oil',
      'vinegar',
      'honey',
      'yogurt',
      'meat',
      'chicken',
      'beef',
      'pork',
      'lamb',
      'turkey',
    ];
    if (!uncountableNouns.includes(cleaned)) {
      cleaned = cleaned.slice(0, -1);
    }
  }

  return cleaned.trim();
}

/**
 * 标准化食材名称显示（性能优化版）
 * @param originalName 原始食材名称
 * @param useFuzzyMatch 是否使用模糊匹配（默认 true，但建议禁用以提高性能）
 * @param similarityThreshold 相似度阈值（默认 0.7）
 * @returns 标准名称（如果找不到匹配则返回原始名称）
 */
export function standardizeIngredientName(
  originalName: string,
  useFuzzyMatch: boolean = true, // 默认启用模糊匹配作为降级方案
  similarityThreshold: number = 0.6 // 降低阈值以匹配更多食材
): string {
  if (!originalName || !originalName.trim()) {
    return originalName;
  }

  // 确保已加载缓存
  if (!standardIngredientsCache || !mappingsCache || !normalizedKeyCache) {
    if (__DEV__ && !processedIngredients.has('__cache_warning__')) {
      console.warn('标准食材缓存未加载，返回原始名称');
      processedIngredients.add('__cache_warning__');
    }
    return originalName;
  }

  const normalized = normalizeKey(originalName);
  const lowerOriginal = originalName.toLowerCase();
  const cacheKey = `${lowerOriginal}::${normalized}`;

  // 1. 尝试完全匹配（通过映射表）- O(1)
  if (mappingsCache.has(lowerOriginal)) {
    const result = mappingsCache.get(lowerOriginal)!;
    // 只在首次匹配时记录日志
    if (__DEV__ && !processedIngredients.has(cacheKey)) {
      processedIngredients.add(cacheKey);
    }
    return result;
  }

  // 2. 尝试通过 normalizedKey 匹配 - O(1)（使用 Map 索引）
  if (normalizedKeyCache.has(normalized)) {
    const result = normalizedKeyCache.get(normalized)!;
    // 只在首次匹配时记录日志
    if (__DEV__ && !processedIngredients.has(cacheKey)) {
      processedIngredients.add(cacheKey);
    }
    return result;
  }

  // 2.1 尝试部分匹配（如 "sugar" 匹配 "granulated sugar"）
  // 只在 normalized 较短时（可能是核心词）才进行部分匹配
  // 优先匹配高频食材，避免匹配到不相关的内容
  if (normalized.length >= 3 && normalized.length <= 15) {
    // 先尝试在标准食材缓存中查找（按频率排序，优先匹配高频）
    const sortedStandards = [...standardIngredientsCache]
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 100); // 只检查前100个高频食材，提高性能

    for (const standard of sortedStandards) {
      // 如果标准key包含规范化后的名称（如 "granulated sugar" 包含 "sugar"）
      // 并且规范化后的名称是标准key的核心部分（不是太短）
      if (
        standard.normalizedKey.includes(normalized) &&
        normalized.length >= Math.min(standard.normalizedKey.length * 0.5, 4)
      ) {
        // 只在首次匹配时记录日志
        if (__DEV__ && !processedIngredients.has(cacheKey)) {
          console.log(
            `[标准化] 部分匹配: "${originalName}" (normalized: "${normalized}") -> "${standard.name}" (key: "${standard.normalizedKey}")`
          );
          processedIngredients.add(cacheKey);
        }
        return standard.name;
      }
    }
  }

  // 3. 模糊匹配（仅在所有精确匹配都失败时使用，作为最后的降级方案）
  // 注意：优先使用转化表（标准表格和映射表）进行精确匹配，只有在找不到完全吻合的情况下才使用模糊匹配
  if (useFuzzyMatch && standardIngredientsCache.length > 0) {
    let bestMatch: StandardIngredient | null = null;
    let bestScore = 0;

    // 性能优化：优先搜索高频食材（前1500条，覆盖大部分常见食材）
    const topIngredients = standardIngredientsCache
      .slice(0, 1500)
      .sort((a, b) => b.frequency - a.frequency);

    for (const standard of topIngredients) {
      // 计算与标准名称的相似度
      const score1 = calculateSimilarity(
        lowerOriginal,
        standard.name.toLowerCase()
      );

      // 计算与 normalizedKey 的相似度
      const score2 = calculateSimilarity(normalized, standard.normalizedKey);

      // 取较高分数，并考虑频率（高频食材优先）
      const score =
        Math.max(score1, score2) *
        (1 + Math.log10(standard.frequency + 1) / 10);

      if (score > bestScore && score >= similarityThreshold) {
        bestScore = score;
        bestMatch = standard;
      }

      // 性能优化：如果找到高相似度匹配（>0.85），提前退出
      if (bestScore > 0.85) {
        break;
      }
    }

    if (bestMatch) {
      // 只在首次模糊匹配时记录日志
      if (__DEV__ && !processedIngredients.has(cacheKey)) {
        console.log(
          `[标准化] 模糊匹配: "${originalName}" -> "${bestMatch.name}" (相似度: ${bestScore.toFixed(2)})`
        );
        processedIngredients.add(cacheKey);
      }
      return bestMatch.name;
    }
  }

  // 4. 如果都找不到，返回原始名称（只在首次时记录日志）
  if (__DEV__ && !processedIngredients.has(cacheKey)) {
    processedIngredients.add(cacheKey);
  }
  return originalName;
}

/**
 * 批量标准化食材名称
 */
export function standardizeIngredientNames(
  names: string[],
  useFuzzyMatch: boolean = true // 默认启用模糊匹配
): string[] {
  return names.map((name) => standardizeIngredientName(name, useFuzzyMatch));
}
