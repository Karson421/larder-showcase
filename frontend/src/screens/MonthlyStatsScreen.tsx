import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { Colors, Spacing, Typography } from '../constants';
import { useTranslation } from 'react-i18next';

// Stat Row Component - matches MenuItem style from Profile
function StatRow({
  label,
  value,
  isLast,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <View style={styles.statRow}>
      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
      {!isLast && <View style={styles.divider} />}
    </View>
  );
}

// Section Component - matches Profile Section style
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );
}

export function MonthlyStatsScreen() {
  const { t } = useTranslation();
  const headerHeight = useBlurHeaderHeight();
  const insets = useSafeAreaInsets();

  return (
    <BlurScreenWrapper
      title={t('stats.title', { defaultValue: 'Statistics' })}
      showBackButton
      backButtonColor={Colors.text}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + Spacing.md, paddingBottom: insets.bottom + Spacing.md },
        ]}
      >
        <Section title={t('stats.thisMonth', { defaultValue: 'This Month' })}>
          <StatRow
            label={t('stats.recipesCooked', { defaultValue: 'Recipes cooked' })}
            value="18"
          />
          <StatRow
            label={t('stats.avgCookTime', { defaultValue: 'Average cook time' })}
            value="32 min"
          />
          <StatRow
            label={t('stats.totalCookTime', { defaultValue: 'Total cook time' })}
            value="9.6 hrs"
            isLast
          />
        </Section>

        <Section title={t('stats.groceries', { defaultValue: 'Groceries' })}>
          <StatRow
            label={t('stats.itemsBought', { defaultValue: 'Items bought' })}
            value="45"
          />
          <StatRow
            label={t('stats.wasteReduction', { defaultValue: 'Waste reduction' })}
            value="12%"
            isLast
          />
        </Section>

        <Section title={t('stats.allTime', { defaultValue: 'All Time' })}>
          <StatRow
            label={t('stats.totalRecipes', { defaultValue: 'Total recipes' })}
            value="156"
          />
          <StatRow
            label={t('stats.favoriteRecipes', { defaultValue: 'Favorite recipes' })}
            value="23"
          />
          <StatRow
            label={t('stats.memberSince', { defaultValue: 'Member since' })}
            value="Jan 2024"
            isLast
          />
        </Section>
      </ScrollView>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {},
  // Section
  section: {
    marginTop: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.footnote,
    color: '#8E8E93',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionContent: {
    backgroundColor: Colors.background,
  },
  // Stat Row
  statRow: {
    backgroundColor: Colors.background,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  rowLabel: {
    ...Typography.callout,
    color: Colors.text,
  },
  rowValue: {
    ...Typography.callout,
    color: Colors.textSecondary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginHorizontal: Spacing.md,
  },
});
