import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Globe,
  CaretRight,
  type IconProps,
} from 'phosphor-react-native';
import { SymbolView } from 'expo-symbols';
import { Colors, Spacing, Typography } from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { DesktopFormPage } from '../components/DesktopFormPage';
import { useDesktop } from '../components/KitchenDesktop';
import { useBlurTabBarHeight } from '../navigation/BlurTabBar';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';

type PhosphorIcon = React.ComponentType<IconProps>;

interface SettingItemProps {
  icon: PhosphorIcon;
  sfSymbol: string;
  title: string;
  isLast?: boolean;
  onPress?: () => void;
}

function SettingItem({ icon: Icon, sfSymbol, title, isLast, onPress }: SettingItemProps) {
  return (
    <TouchableOpacity style={styles.settingItem} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.itemContent}>
        <View style={styles.iconContainer}>
          {Platform.OS === 'ios' ? (
            <SymbolView name={sfSymbol as any} size={20} tintColor={Colors.textSecondary} />
          ) : (
            <Icon size={20} color={Colors.textSecondary} />
          )}
        </View>
        <Text style={styles.settingTitle}>{title}</Text>
        {Platform.OS === 'ios' ? (
          <SymbolView name="chevron.right" size={14} tintColor="#C7C7CC" />
        ) : (
          <CaretRight size={16} color="#C7C7CC" weight="bold" />
        )}
      </View>
      {!isLast && <View style={styles.divider} />}
    </TouchableOpacity>
  );
}

export function SettingsScreen() {
  const headerHeight = useBlurHeaderHeight();
  const desktop = useDesktop();
  const tabBarHeight = useBlurTabBarHeight();
  const { t } = useTranslation();
  const { currentLanguage, supportedLanguages } = useLanguage();
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);

  const currentLanguageName = supportedLanguages.find(l => l.code === currentLanguage)?.nativeName || currentLanguage;

  const handleLanguagePress = useCallback(() => {
    setShowLanguageSelector(true);
  }, []);

  const formScroll = (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: desktop ? 24 : headerHeight, paddingBottom: desktop ? 48 : tabBarHeight },
          ]}
        >
          <SettingItem
            icon={Globe}
            sfSymbol="globe"
            title={`${t('settings.language')}: ${currentLanguageName}`}
            onPress={handleLanguagePress}
            isLast
          />
        </ScrollView>
  );

  return (
    <>
      {desktop ? (
        <DesktopFormPage title={t('settings.title')} active="Profile">
          {formScroll}
        </DesktopFormPage>
      ) : (
        <BlurScreenWrapper title={t('settings.title')}>
          {formScroll}
        </BlurScreenWrapper>
      )}

      <LanguageSelector
        visible={showLanguageSelector}
        onClose={() => setShowLanguageSelector(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {},
  settingItem: {
    backgroundColor: Colors.background,
  },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginLeft: Spacing.md + 28 + Spacing.sm,
  },
  iconContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  settingTitle: {
    ...Typography.callout,
    fontWeight: '400',
    color: Colors.text,
    flex: 1,
  },
});
