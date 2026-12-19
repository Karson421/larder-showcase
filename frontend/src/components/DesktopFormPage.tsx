import React, { type ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types';
import { useCopy } from './KitchenDesktop';

export type DesktopSection = 'Discover' | 'Planner' | 'AI' | 'Groceries' | 'Profile';

const NAV_ITEMS: Array<{ key: DesktopSection; en: string; zh: string; tab?: string }> = [
  { key: 'Discover', en: 'Discover', zh: '发现', tab: 'Discover' },
  { key: 'Planner', en: 'Week plan', zh: '周计划', tab: 'Planner' },
  { key: 'AI', en: '✦  AI kitchen', zh: '✦  AI 厨房' },
  { key: 'Groceries', en: 'Groceries', zh: '购物清单', tab: 'Groceries' },
  { key: 'Profile', en: 'Account', zh: '账户', tab: 'Profile' },
];

interface DesktopFormPageProps {
  title: string;
  /** Which main section this form belongs to; the sidebar keeps it highlighted. */
  active: DesktopSection;
  children: ReactNode;
}

/**
 * Desktop shell for secondary forms (account, preferences, import).
 * Keeps a persistent left sidebar with the current location highlighted and
 * constrains the form body to 640px.
 */
export function DesktopFormPage({ title, active, children }: DesktopFormPageProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const copy = useCopy();
  const { height } = useWindowDimensions();

  const goTo = (item: (typeof NAV_ITEMS)[number]) => {
    if (item.key === 'AI') {
      navigation.navigate('AIModal');
      return;
    }
    navigation.navigate('MainTabs', { screen: item.tab } as never);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.sidebar, { minHeight: height }]}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => navigation.navigate('MainTabs', { screen: active === 'AI' ? 'Discover' : active } as never)}
          style={styles.logoButton}
        >
          <Text style={styles.logo}>Tavöla</Text>
        </TouchableOpacity>
        <Text style={styles.sidebarLabel}>{copy('Workspace', '工作区')}</Text>
        {NAV_ITEMS.map((item) => {
          const selected = item.key === active;
          return (
            <TouchableOpacity
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => goTo(item)}
              style={[styles.navItem, selected && styles.navItemSelected]}
            >
              <Text style={[styles.navText, selected && styles.navTextSelected]}>
                {copy(item.en, item.zh)}
              </Text>
            </TouchableOpacity>
          );
        })}
        <View style={{ flex: 1 }} />
        <Text style={styles.sidebarNote}>
          {copy('Changes to sample recipes stay on this device.', '对示例食谱的修改只保存在本机。')}
        </Text>
      </View>

      <View style={styles.main}>
        <View style={styles.mainHeader}>
          <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={styles.backText}>{copy('← Back', '← 返回')}</Text>
          </TouchableOpacity>
          <Text style={styles.crumb} numberOfLines={1}>
            {copy(
              NAV_ITEMS.find((item) => item.key === active)?.en || '',
              NAV_ITEMS.find((item) => item.key === active)?.zh || ''
            )}
            {'  /  '}
            {title}
          </Text>
        </View>
        <View style={styles.formColumn}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#faf9f4',
    ...(Platform.OS === 'web' ? { minHeight: '100vh' as unknown as number } : null),
  },
  sidebar: {
    width: 232,
    backgroundColor: '#eef0e6',
    paddingHorizontal: 20,
    paddingVertical: 28,
    gap: 8,
    borderRightWidth: 1,
    borderRightColor: '#dfe4d6',
  },
  logoButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    marginBottom: 14,
  },
  logo: {
    fontSize: 30,
    fontFamily: 'Pacifico_400Regular',
    color: '#204938',
  },
  sidebarLabel: {
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: '#6b7d6d',
    marginBottom: 4,
    paddingHorizontal: 10,
  },
  navItem: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  navItemSelected: {
    backgroundColor: '#204938',
  },
  navText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#204938',
  },
  navTextSelected: {
    color: '#fffdf5',
  },
  sidebarNote: {
    fontSize: 13,
    lineHeight: 19,
    color: '#6a7c6c',
    paddingHorizontal: 8,
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  mainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 32,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#e7eadf',
  },
  backButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#e9ede3',
  },
  backText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#204938',
  },
  crumb: {
    flex: 1,
    fontSize: 15,
    color: '#58695d',
  },
  formColumn: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
});
