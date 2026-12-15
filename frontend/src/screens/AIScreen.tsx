import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Bot } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, Typography } from '../constants';
import { BlurScreenWrapper } from '../components/BlurScreenWrapper';

export function AIScreen() {
  const { t } = useTranslation();
  
  return (
    <BlurScreenWrapper title={t('navigation.tabs.ai')}>
      <View style={styles.content}>
        <Bot size={64} color={Colors.textSecondary} />
        <Text style={styles.title}>{t('ai.title')}</Text>
        <Text style={styles.subtitle}>{t('ai.subtitle')}</Text>
      </View>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.title1,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
});
