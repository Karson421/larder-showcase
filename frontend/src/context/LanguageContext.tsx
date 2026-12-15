import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  loadSavedLanguage,
  changeLanguage as i18nChangeLanguage,
  getCurrentLanguage,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from '../i18n';

interface LanguageContextType {
  currentLanguage: LanguageCode;
  changeLanguage: (code: LanguageCode) => Promise<void>;
  supportedLanguages: typeof SUPPORTED_LANGUAGES;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation();
  const [currentLanguage, setCurrentLanguage] = useState<LanguageCode>(getCurrentLanguage());
  const [isLoading, setIsLoading] = useState(true);

  // 初始化时加载保存的语言
  useEffect(() => {
    async function init() {
      await loadSavedLanguage();
      setCurrentLanguage(getCurrentLanguage());
      setIsLoading(false);
    }
    init();
  }, []);

  // 监听 i18n 语言变化
  useEffect(() => {
    const handleLanguageChange = (lng: string) => {
      setCurrentLanguage(lng as LanguageCode);
    };

    i18n.on('languageChanged', handleLanguageChange);
    return () => {
      i18n.off('languageChanged', handleLanguageChange);
    };
  }, [i18n]);

  const changeLanguage = useCallback(async (code: LanguageCode) => {
    setIsLoading(true);
    await i18nChangeLanguage(code);
    setIsLoading(false);
  }, []);

  return (
    <LanguageContext.Provider
      value={{
        currentLanguage,
        changeLanguage,
        supportedLanguages: SUPPORTED_LANGUAGES,
        isLoading,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
