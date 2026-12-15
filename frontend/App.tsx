import React, { useEffect, useMemo, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Text, Linking, ScrollView, FlatList, SectionList } from 'react-native';
import { StatusBar } from 'expo-status-bar';

// 全局禁用滚动条
const scrollViewDefaultProps = ScrollView.defaultProps || {};
ScrollView.defaultProps = {
  ...scrollViewDefaultProps,
  showsVerticalScrollIndicator: false,
  showsHorizontalScrollIndicator: false,
};

const flatListDefaultProps = FlatList.defaultProps || {};
FlatList.defaultProps = {
  ...flatListDefaultProps,
  showsVerticalScrollIndicator: false,
  showsHorizontalScrollIndicator: false,
};

const sectionListDefaultProps = SectionList.defaultProps || {};
SectionList.defaultProps = {
  ...sectionListDefaultProps,
  showsVerticalScrollIndicator: false,
  showsHorizontalScrollIndicator: false,
};
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Pacifico_400Regular } from '@expo-google-fonts/pacifico';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { RootNavigator } from './src/navigation';
import { QueueProvider } from './src/context/QueueContext';
import { ToastProvider } from './src/context/ToastContext';
import { GroceryProvider } from './src/context/GroceryContext';
import { LanguageProvider } from './src/context/LanguageContext';

// i18n 配置
import i18n from './src/i18n';

// 資料庫相關
import { initializeDatabase } from './src/db';

// 食材标准化
import { loadStandardIngredients } from './src/utils/ingredientStandardizer';

// 注意：手势识别现在使用 WebView + MediaPipe 方案
// MediaPipe 在 WebView 中运行，不需要在应用启动时加载任何库

export default function App() {
  // 載入手寫字體
  const [fontsLoaded] = useFonts({
    Pacifico_400Regular,
    'Handwritten': require('./assets/fonts/Handwritten.otf'),
  });

  // 追蹤資料庫初始化狀態
  const [isDbReady, setIsDbReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // 啟動時初始化資料庫 (建立資料表)
        await initializeDatabase();
        
        // 加载标准食材表和映射表（用于前端显示优化）
        // 注意：如果后端API不可用，会使用空缓存（显示原始名称）
        await loadStandardIngredients();
      } catch (e) {
        console.warn(e);
      } finally {
        // 無論成功失敗，都標記為準備完成，讓 App 進入主畫面
        setIsDbReady(true);
      }
    }
    prepare();
  }, []);

  useEffect(() => {
    const logUrl = (url: string | null) => {
      if (!url) return;
      console.log('[Linking] initial URL:', url);
    };

    // log initial URL
    Linking.getInitialURL().then(logUrl).catch(() => {});

    const handler = ({ url }: { url: string }) => {
      console.log('[Linking] received URL event:', url);
    };

    const sub = Linking.addEventListener('url', handler as any);
    return () => {
      try {
        // @ts-ignore - remove listener for RN versions
        sub.remove();
      } catch {
        try {
          Linking.removeEventListener('url', handler as any);
        } catch {}
      }
    };
  }, []);

  // 如果資料庫或字體還沒好，顯示載入畫面
  if (!isDbReady || !fontsLoaded) {
    return (
      <I18nextProvider i18n={i18n}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={{ marginTop: 10 }}>{i18n.t('initializingDatabase')}</Text>
        </View>
      </I18nextProvider>
    );
  }

  // 資料庫準備好後，渲染主導航
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            <ToastProvider>
              <QueueProvider>
                <GroceryProvider>
                  <RootNavigator />
                </GroceryProvider>
              </QueueProvider>
            </ToastProvider>
            <StatusBar style="auto" />
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </LanguageProvider>
    </I18nextProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'white',
  },
});
