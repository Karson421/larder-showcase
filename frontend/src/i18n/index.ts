import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 导入语言包
import zh from './locales/zh';
import en from './locales/en';

const LANGUAGE_KEY = '@app_language';

// 语言资源
const resources = {
  zh: { translation: zh },
  en: { translation: en },
};

// 支持的语言列表
export const SUPPORTED_LANGUAGES = [
  { code: 'zh', name: '中文', nativeName: '中文' },
  { code: 'en', name: 'English', nativeName: 'English' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

// 获取默认语言（基于系统语言）
const getDefaultLanguage = (): LanguageCode => {
  const systemLocale = Localization.getLocales()[0]?.languageCode || 'en';
  // 如果系统语言是中文，使用中文；否则使用英文
  if (systemLocale.startsWith('zh')) {
    return 'zh';
  }
  return 'en';
};

// 初始化 i18n
i18n.use(initReactI18next).init({
  resources,
  lng: getDefaultLanguage(), // 默认使用系统语言
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React 已经处理 XSS
  },
  react: {
    useSuspense: false, // 在 React Native 中禁用 Suspense
  },
});

// 异步加载保存的语言偏好
export async function loadSavedLanguage(): Promise<void> {
  try {
    const savedLanguage = await AsyncStorage.getItem(LANGUAGE_KEY);
    if (savedLanguage && (savedLanguage === 'zh' || savedLanguage === 'en')) {
      await i18n.changeLanguage(savedLanguage);
    }
  } catch (error) {
    console.warn('Failed to load saved language:', error);
  }
}

// 切换语言
export async function changeLanguage(languageCode: LanguageCode): Promise<void> {
  try {
    await i18n.changeLanguage(languageCode);
    await AsyncStorage.setItem(LANGUAGE_KEY, languageCode);
  } catch (error) {
    console.warn('Failed to change language:', error);
  }
}

// 获取当前语言
export function getCurrentLanguage(): LanguageCode {
  return (i18n.language as LanguageCode) || 'en';
}

// 获取后端 API 使用的 locale 参数
// 后端使用 'zh-CN' 格式，前端使用 'zh' 格式
export function getApiLocale(): string | undefined {
  const lang = getCurrentLanguage();
  const normalized = (lang || '').toLowerCase();
  if (normalized.startsWith('zh')) {
    return 'zh-CN';
  }
  // 英文不需要翻译，返回 undefined
  return undefined;
}

export default i18n;
