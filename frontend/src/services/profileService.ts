import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildApiUrl } from '../config/api';
import { getUserId, getAuthToken, DEFAULT_USER_ID } from './session';
import { DEV_MODE } from '../config/devMode';
import {
  DIET_VALUES,
  mapAllergyLabelsToValues,
  mapAllergyValuesToLabels,
  mapDietValueToLabel,
  normalizeDietValue,
} from '../constants';

const DIETARY_STORAGE_KEY = 'dietary_preferences';

export type ProfileData = {
  name: string;
  email: string;
  picture?: string;
  localAvatar?: any; // Local image source for DEV_MODE
  heightCm: number;
  weightKg: number;
  status: string;
  isLoggedIn: boolean;
  isNewUser: boolean;
  isAdmin?: boolean; // 新增：是否為管理員
  preferences: Array<{ label: string; value: string }>;
  stats: Array<{ label: string; value: string; caption: string }>;
};

export type DietaryPreferences = {
  diet: string;
  calories: string;
  allergies: string[];
};

// 默认未登录状态的 Profile
const defaultGuestProfile: ProfileData = {
  name: 'profile.guest',
  email: 'profile.signInPrompt',
  heightCm: 0,
  weightKg: 0,
  status: 'profile.notSignedIn',
  isLoggedIn: false,
  isNewUser: false,
  isAdmin: false,
  preferences: [],
  stats: [],
};

const defaultDietary: DietaryPreferences = {
  diet: '',
  calories: '',
  allergies: [],
};

async function fetchUserDietaryNames(userId: string, token?: string): Promise<string[]> {
  try {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/dietary-preferences`);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json().catch(() => ({}));
    const names = (data?.data?.names ?? data?.names ?? []) as string[];
    return names.map((name) => name.trim().toLowerCase());
  } catch {
    return [];
  }
}

async function fetchUserAllergyNames(userId: string, token?: string): Promise<string[]> {
  try {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/allergies`);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      return [];
    }

    const data = await res.json().catch(() => ({}));
    const names = (data?.data?.names ?? data?.names ?? []) as string[];
    return names.map((name) => name.trim().toLowerCase());
  } catch {
    return [];
  }
}

async function fetchUserCalorieTarget(userId: string, token?: string): Promise<string> {
  try {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}`);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      return '';
    }

    const data = await res.json().catch(() => ({}));
    const user = data?.data ?? data;
    const value = user?.dailyCalorieTarget;
    return Number.isFinite(value) ? String(value) : '';
  } catch {
    return '';
  }
}

async function updateUserCalorieTarget(userId: string, calories: string, token?: string): Promise<void> {
  const trimmed = calories.trim();
  const numeric = trimmed.length > 0 ? Number(trimmed) : null;
  const normalized = numeric == null || Number.isNaN(numeric) ? null : Math.round(numeric);

  const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}`);
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`获取用户资料失败: ${text || `HTTP ${res.status}`}`);
  }

  const data = await res.json().catch(() => ({}));
  const user = data?.data ?? data ?? {};

  const updateBody = {
    id: user.id ?? userId,
    name: user.name ?? '',
    email: user.email ?? 'demo@example.com',
    googleIdentifier: user.googleIdentifier ?? undefined,
    heightCm: user.heightCm ?? null,
    weightKg: user.weightKg ?? null,
    dailyCalorieTarget: normalized,
    isAdmin: user.isAdmin ?? false,
  };

  const updateRes = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(updateBody),
  });

  if (!updateRes.ok) {
    const text = await updateRes.text().catch(() => '');
    throw new Error(`更新卡路里目标失败: ${text || `HTTP ${updateRes.status}`}`);
  }
}

/**
 * 直接从后端获取用户 Profile（传入 userId 和 token）
 * 用于已登录用户从后端获取详细信息
 */
export async function fetchProfileFromBackend(userId: string, token?: string): Promise<ProfileData> {
  console.log('[ProfileService] fetchProfileFromBackend called, userId:', userId);
  
  try {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}`);
    console.log('[ProfileService] Fetching user from:', url);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.status === 404) {
      // 用户不存在 - 新用户，需要注册
      console.log('[ProfileService] User not found (404), marking as new user');
      return {
        ...defaultGuestProfile,
        isLoggedIn: true,
        isNewUser: true,
        status: 'profile.newUser',
      };
    }

    if (!res.ok) {
      throw new Error(`获取用户失败: HTTP ${res.status}`);
    }

    const data = await res.json();
    const user = data?.data ?? data;
    console.log('[ProfileService] User data received:', user);

    // 判断是否是新用户（没有填写基本信息）
    const isNewUser = !user.name || user.name.trim() === '' || 
                      (!user.heightCm && !user.weightKg);

    const dietaryValues = await fetchUserDietaryNames(userId, token);
    const dietValue = dietaryValues.find((value) => DIET_VALUES.includes(value)) ?? null;
    const dietLabel = dietValue ? mapDietValueToLabel(dietValue) : 'common.notSet';

    const allergyValues = await fetchUserAllergyNames(userId, token);
    const allergyLabels = mapAllergyValuesToLabels(allergyValues);

    return {
      name: user.name || '',
      email: user.email || '',
      heightCm: user.heightCm || 0,
      weightKg: user.weightKg || 0,
      status: 'profile.synced',
      isLoggedIn: true,
      isNewUser,
      isAdmin: user.isAdmin ?? false,
      preferences: [
        { label: 'dietary.labels.preference', value: dietLabel },
        { label: 'dietary.labels.calories', value: user.dailyCalorieTarget ? `${user.dailyCalorieTarget} kcal / meal` : 'common.notSet' },
        { label: 'dietary.labels.allergens', value: allergyLabels.length > 0 ? allergyLabels.join(', ') : 'common.none' },
      ],
      stats: [
        { label: 'Meals cooked', value: '0', caption: 'this month' },
        { label: 'Groceries', value: '0', caption: 'items open' },
        { label: 'Streak', value: '0 days', caption: 'planning on track' },
      ],
    };
  } catch {
    // Handle errors silently - return logged in but failed status
    return {
      ...defaultGuestProfile,
      isLoggedIn: true,
      status: 'profile.fetchError',
    };
  }
}

/**
 * 从后端获取用户 Profile
 */
export async function fetchProfile(): Promise<ProfileData> {
  const userId = getUserId();
  const token = getAuthToken();
  
  console.log('[ProfileService] fetchProfile called, userId:', userId, 'isDefault:', userId === DEFAULT_USER_ID);
  
  // 如果是默认用户 ID（未登录），返回默认 guest profile
  if (userId === DEFAULT_USER_ID) {
    console.log('[ProfileService] Returning guest profile (not logged in)');
    return { ...defaultGuestProfile };
  }

  try {
    const url = buildApiUrl(`/api/users/${encodeURIComponent(userId)}`);
    console.log('[ProfileService] Fetching user from:', url);
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.status === 404) {
      // 用户不存在 - 新用户，需要注册
      return {
        ...defaultGuestProfile,
        isLoggedIn: true,
        isNewUser: true,
        status: 'profile.newUser',
      };
    }

    if (!res.ok) {
      throw new Error(`获取用户失败: HTTP ${res.status}`);
    }

    const data = await res.json();
    const user = data?.data ?? data;

    // 判断是否是新用户（没有填写基本信息）
    const isNewUser = !user.name || user.name.trim() === '' || 
                      (!user.heightCm && !user.weightKg);

    const dietaryValues = await fetchUserDietaryNames(userId, token);
    const dietValue = dietaryValues.find((value) => DIET_VALUES.includes(value)) ?? null;
    const dietLabel = dietValue ? mapDietValueToLabel(dietValue) : 'common.notSet';

    const allergyValues = await fetchUserAllergyNames(userId, token);
    const allergyLabels = mapAllergyValuesToLabels(allergyValues);

    return {
      name: user.name || '',
      email: user.email || '',
      heightCm: user.heightCm || 0,
      weightKg: user.weightKg || 0,
      status: 'profile.synced',
      isLoggedIn: true,
      isNewUser,
      isAdmin: user.isAdmin ?? false,
      preferences: [
        { label: 'dietary.labels.preference', value: dietLabel },
        { label: 'dietary.labels.calories', value: user.dailyCalorieTarget ? `${user.dailyCalorieTarget} kcal / meal` : 'common.notSet' },
        { label: 'dietary.labels.allergens', value: allergyLabels.length > 0 ? allergyLabels.join(', ') : 'common.none' },
      ],
      stats: [
        { label: 'Meals cooked', value: '0', caption: 'this month' },
        { label: 'Groceries', value: '0', caption: 'items open' },
        { label: 'Streak', value: '0 days', caption: 'planning on track' },
      ],
    };
  } catch {
    // Handle errors silently - return logged in but failed status
    return {
      ...defaultGuestProfile,
      isLoggedIn: true,
      status: 'profile.fetchError',
    };
  }
}

export async function updateProfile(partial: Partial<ProfileData>): Promise<ProfileData> {
  // 暂时保留，后续可以实现真正的更新逻辑
  const current = await fetchProfile();
  return { ...current, ...partial };
}

export async function fetchDietaryPreferences(): Promise<DietaryPreferences> {
  const userId = getUserId();
  const token = getAuthToken();

  // DEV_MODE 或未登录时，从 AsyncStorage 读取
  if (DEV_MODE || userId === DEFAULT_USER_ID) {
    try {
      const stored = await AsyncStorage.getItem(DIETARY_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored) as DietaryPreferences;
      }
    } catch (error) {
      console.error('读取本地饮食偏好失败:', error);
    }
    return { ...defaultDietary };
  }

  try {
    const dietaryNames = await fetchUserDietaryNames(userId, token);
    const allergyValues = await fetchUserAllergyNames(userId, token);
    const dietValue = dietaryNames.find((value) => DIET_VALUES.includes(value)) ?? null;

    return {
      diet: mapDietValueToLabel(dietValue),
      calories: await fetchUserCalorieTarget(userId, token),
      allergies: mapAllergyValuesToLabels(allergyValues),
    };
  } catch (error) {
    console.error('获取饮食偏好失败:', error);
    return { ...defaultDietary };
  }
}

export async function updateDietaryPreferences(data: DietaryPreferences): Promise<DietaryPreferences> {
  const userId = getUserId();
  const token = getAuthToken();

  // DEV_MODE 或未登录时，保存到 AsyncStorage
  if (DEV_MODE || userId === DEFAULT_USER_ID) {
    try {
      await AsyncStorage.setItem(DIETARY_STORAGE_KEY, JSON.stringify(data));
      console.log('[ProfileService] 饮食偏好已保存到本地存储');
    } catch (error) {
      console.error('保存本地饮食偏好失败:', error);
    }
    return { ...data };
  }

  const dietValue = normalizeDietValue(data.diet);
  const dietNames = dietValue ? [dietValue] : [];
  const allergyNames = mapAllergyLabelsToValues(data.allergies).map((value) => value.toLowerCase());

  const dietUrl = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/dietary-preferences`);
  const dietRes = await fetch(dietUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ names: dietNames }),
  });

  if (!dietRes.ok) {
    const text = await dietRes.text().catch(() => '');
    throw new Error(`更新饮食偏好失败: ${text || `HTTP ${dietRes.status}`}`);
  }

  const allergyUrl = buildApiUrl(`/api/users/${encodeURIComponent(userId)}/allergies`);
  const allergyRes = await fetch(allergyUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ names: allergyNames }),
  });

  if (!allergyRes.ok) {
    const text = await allergyRes.text().catch(() => '');
    throw new Error(`更新过敏清单失败: ${text || `HTTP ${allergyRes.status}`}`);
  }

  try {
    await updateUserCalorieTarget(userId, data.calories ?? '', token);
  } catch (error) {
    console.error('更新卡路里目标失败:', error);
  }

  return { ...data };
}
