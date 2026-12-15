import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import {
  ALLERGY_OPTIONS,
  DIET_OPTIONS,
  Colors,
  Spacing,
  BorderRadius,
  Typography,
  ComponentSize,
  ALLERGY_NONE_LABEL,
  mapAllergyLabelsToValues,
  mapDietLabelToValue,
} from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import type { RootStackParamList } from '../types';
import { getAuthToken, getGoogleId, getUserId, setNeedsDiscoverRefresh, setNeedsRegistration } from '../services/session';
import { saveUserProfile } from '../services/userSync';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type UserRegistrationRouteProp = RouteProp<RootStackParamList, 'UserRegistration'>;

const HEIGHT_RANGE = { min: 120, max: 220 };
const WEIGHT_RANGE = { min: 35, max: 180 };
const MEAL_CALORIES_RANGE = { min: 100, max: 2000 };

export function UserRegistrationScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<UserRegistrationRouteProp>();
  const { t } = useTranslation();
  const profile = route.params?.profile;
  const insets = useSafeAreaInsets();
  const headerHeight = useBlurHeaderHeight();

  const [stepIndex, setStepIndex] = useState(0);
  const [allergyInput, setAllergyInput] = useState('');
  const [form, setForm] = useState({
    name: profile?.name ?? '',
    email: profile?.email ?? '',
    heightCm: '',
    weightKg: '',
    mealCalories: '',
    dietPreference: '',
    allergies: [] as string[],
  });

  const totalSteps = 6;
  const [saving, setSaving] = useState(false);
  const progress = useMemo(() => ((stepIndex + 1) / totalSteps) * 100, [stepIndex, totalSteps]);

  const sanitizeNumericInput = useCallback((value: string) => {
    const allowed = value.replace(/[^0-9.]/g, '');
    const [whole, ...rest] = allowed.split('.');
    if (rest.length === 0) {
      return allowed;
    }
    return `${whole}.${rest.join('').replace(/\./g, '')}`;
  }, []);

  const heightValue = useMemo(() => Number(form.heightCm), [form.heightCm]);
  const weightValue = useMemo(() => Number(form.weightKg), [form.weightKg]);
  const mealCaloriesValue = useMemo(() => Number(form.mealCalories), [form.mealCalories]);

  const isHeightValid = useMemo(() =>
    form.heightCm.trim().length > 0 &&
    !Number.isNaN(heightValue) &&
    heightValue >= HEIGHT_RANGE.min &&
    heightValue <= HEIGHT_RANGE.max,
  [form.heightCm, heightValue]);

  const isWeightValid = useMemo(() =>
    form.weightKg.trim().length > 0 &&
    !Number.isNaN(weightValue) &&
    weightValue >= WEIGHT_RANGE.min &&
    weightValue <= WEIGHT_RANGE.max,
  [form.weightKg, weightValue]);

  const isMealCaloriesValid = useMemo(() =>
    form.mealCalories.trim().length > 0 &&
    !Number.isNaN(mealCaloriesValue) &&
    mealCaloriesValue >= MEAL_CALORIES_RANGE.min &&
    mealCaloriesValue <= MEAL_CALORIES_RANGE.max,
  [form.mealCalories, mealCaloriesValue]);

  const isStepValid = useMemo(() => {
    switch (stepIndex) {
      case 0:
        return form.name.trim().length >= 2;
      case 1:
        return isHeightValid && isWeightValid;
      case 2:
        return isMealCaloriesValid;
      case 3:
        return form.dietPreference.trim().length > 0;
      case 4:
        return form.allergies.length > 0;
      default:
        return true;
    }
  }, [form, isHeightValid, isWeightValid, isMealCaloriesValid, stepIndex]);

  const handleAddAllergy = () => {
    // Custom additions disabled
  };

  const handleRemoveAllergy = (item: string) => {
    setForm((prev) => ({
      ...prev,
      allergies: prev.allergies.filter((allergy) => allergy !== item),
    }));
  };

  const toggleAllergy = useCallback((label: string) => {
    setForm((prev) => {
      const isSelected = prev.allergies.includes(label);
      if (label === ALLERGY_NONE_LABEL) {
        return { ...prev, allergies: isSelected ? [] : [ALLERGY_NONE_LABEL] };
      }
      const withoutNone = prev.allergies.filter((item) => item !== ALLERGY_NONE_LABEL);
      return {
        ...prev,
        allergies: isSelected
          ? withoutNone.filter((item) => item !== label)
          : [...withoutNone, label],
      };
    });
  }, []);

  const handleMetricChange = useCallback((key: 'heightCm' | 'weightKg') => (value: string) => {
    const sanitized = sanitizeNumericInput(value);
    setForm((prev) => ({ ...prev, [key]: sanitized }));
  }, [sanitizeNumericInput]);

  const handleMealCaloriesChange = useCallback((value: string) => {
    const sanitized = sanitizeNumericInput(value);
    setForm((prev) => ({ ...prev, mealCalories: sanitized }));
  }, [sanitizeNumericInput]);

  const handleNext = async () => {
    if (stepIndex < totalSteps - 1) {
      setStepIndex((prev) => prev + 1);
      return;
    }

    const userId = getUserId();
    const token = getAuthToken();
    const googleId = getGoogleId();
    setSaving(true);
    try {
      const mappedDietPreference = mapDietLabelToValue(form.dietPreference);
      const mappedAllergies = mapAllergyLabelsToValues(form.allergies);

      await saveUserProfile(userId, {
        name: form.name.trim(),
        email: form.email.trim() || 'demo@example.com',
        heightCm: form.heightCm ? Number(form.heightCm) : undefined,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
        dailyCalorieTarget: form.mealCalories ? Number(form.mealCalories) : undefined,
        dietPreference: mappedDietPreference ?? undefined,
        allergies: mappedAllergies,
        googleIdentifier: googleId,
        token,
      });
      setNeedsRegistration(false);
      setNeedsDiscoverRefresh(true);
      Alert.alert(t('registration.alerts.saveSuccessTitle'), t('registration.alerts.saveSuccessMessage'), [
        {
          text: t('registration.buttons.start'),
          onPress: () => navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] }),
        },
      ]);
    } catch (error) {
      console.error('Save profile failed', error);
      Alert.alert(t('registration.alerts.saveFailedTitle'), t('registration.alerts.saveFailedMessage'));
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (stepIndex === 0) {
      navigation.goBack();
      return;
    }
    setStepIndex((prev) => prev - 1);
  };

  const renderStepContent = () => {
    switch (stepIndex) {
      case 0:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.welcome.title')}</Text>
            <Text style={styles.description}>{t('registration.welcome.description')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('registration.welcome.placeholder')}
              value={form.name}
              onChangeText={(value) => setForm((prev) => ({ ...prev, name: value }))}
              autoCapitalize="words"
              returnKeyType="next"
            />
            {form.name.trim().length > 0 && form.name.trim().length < 2 && (
              <Text style={styles.validationMessage}>{t('registration.welcome.validation')}</Text>
            )}
          </View>
        );
      case 1:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.bodyMetrics.title')}</Text>
            <Text style={styles.description}>{t('registration.bodyMetrics.description')}</Text>
            <View style={styles.inlineInputs}>
              <View style={styles.inlineField}>
                <Text style={styles.label}>{t('registration.bodyMetrics.heightLabel')}</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder={t('registration.bodyMetrics.heightPlaceholder')}
                  value={form.heightCm}
                  onChangeText={handleMetricChange('heightCm')}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.label}>{t('registration.bodyMetrics.weightLabel')}</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder={t('registration.bodyMetrics.weightPlaceholder')}
                  value={form.weightKg}
                  onChangeText={handleMetricChange('weightKg')}
                />
              </View>
            </View>
            {(!isHeightValid || !isWeightValid) && (
              <View style={styles.validationMessageBlock}>
                {!isHeightValid && (
                  <Text style={styles.validationMessage}>{t('registration.bodyMetrics.heightValidation', { min: HEIGHT_RANGE.min, max: HEIGHT_RANGE.max })}</Text>
                )}
                {!isWeightValid && (
                  <Text style={styles.validationMessage}>{t('registration.bodyMetrics.weightValidation', { min: WEIGHT_RANGE.min, max: WEIGHT_RANGE.max })}</Text>
                )}
              </View>
            )}
          </View>
        );
      case 2:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.caloriesTarget.title')}</Text>
            <Text style={styles.description}>
              {t('registration.caloriesTarget.description')}
            </Text>
            <View style={styles.inlineInputs}>
              <View style={styles.inlineField}>
                <Text style={styles.label}>{t('registration.caloriesTarget.label')}</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder={t('registration.caloriesTarget.placeholder')}
                  value={form.mealCalories}
                  onChangeText={handleMealCaloriesChange}
                />
              </View>
            </View>
            {!isMealCaloriesValid && (
              <View style={styles.validationMessageBlock}>
                <Text style={styles.validationMessage}>
                  {t('registration.caloriesTarget.validation', { min: MEAL_CALORIES_RANGE.min, max: MEAL_CALORIES_RANGE.max })}
                </Text>
              </View>
            )}
          </View>
        );
      case 3:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.diningStyle.title')}</Text>
            <Text style={styles.description}>{t('registration.diningStyle.description')}</Text>
            <View style={styles.dietGrid}>
              {DIET_OPTIONS.map((option) => {
                const isSelected = form.dietPreference === option.label;
                return (
                  <TouchableOpacity
                    key={option.label}
                    style={[styles.dietChip, isSelected && styles.dietChipSelected]}
                    onPress={() => setForm((prev) => ({ ...prev, dietPreference: option.label }))}
                  >
                    <Text style={[styles.dietChipLabel, isSelected && styles.dietChipLabelSelected]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      case 4:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.allergyWatchlist.title')}</Text>
            <Text style={styles.description}>{t('registration.allergyWatchlist.description')}</Text>
            <Text style={styles.allergyNote}>{t('registration.allergyWatchlist.note')}</Text>
            <View style={styles.allergyGrid}>
              {ALLERGY_OPTIONS.map((item) => {
                const isSelected = form.allergies.includes(item.label);
                return (
                  <TouchableOpacity
                    key={item.label}
                    style={[styles.allergyChip, isSelected && styles.allergyChipSelected]}
                    onPress={() => toggleAllergy(item.label)}
                  >
                    <Text
                      style={[styles.allergyChipLabel, isSelected && styles.allergyChipLabelSelected]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      case 5:
        return (
          <View style={styles.section}>
            <Text style={styles.stepTitle}>{t('registration.review.title')}</Text>
            <Text style={styles.description}>{t('registration.review.description')}</Text>
            <View style={styles.reviewCard}>
              <Text style={styles.reviewTitle}>{t('registration.review.summaryTitle')}</Text>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{t('registration.review.nameLabel')}</Text>
                <Text style={styles.reviewValue}>{form.name || '-'}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{t('registration.review.heightLabel')}</Text>
                <Text style={styles.reviewValue}>{form.heightCm ? `${form.heightCm} cm` : '-'}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{t('registration.review.weightLabel')}</Text>
                <Text style={styles.reviewValue}>{form.weightKg ? `${form.weightKg} kg` : '-'}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{t('registration.review.caloriesLabel')}</Text>
                <Text style={styles.reviewValue}>{form.mealCalories ? `${form.mealCalories} kcal` : '-'}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={styles.reviewLabel}>{t('registration.review.diningStyleLabel')}</Text>
                <Text style={styles.reviewValue}>{form.dietPreference || '-'}</Text>
              </View>
              <View style={[styles.reviewRow, styles.reviewRowMultiline]}>
                <Text style={styles.reviewLabel}>{t('registration.review.allergiesLabel')}</Text>
                <Text style={styles.reviewValue}>
                  {form.allergies.length > 0 ? form.allergies.join(', ') : t('registration.review.noneAdded')}
                </Text>
              </View>
            </View>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <BlurScreenWrapper title={t('registration.title')} showBackButton backButtonColor={Colors.text}>
      <View style={styles.container}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: headerHeight + Spacing.md,
              paddingBottom: ComponentSize.listItemMinHeight * 2 + insets.bottom,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
        <View style={styles.progressContainer}>
            <View style={styles.progressHeaderRow}>
              <View style={styles.progressBadge}>
                <Text style={styles.progressBadgeLabel}>{t('registration.personalizeBadge')}</Text>
              </View>
              <Text style={styles.progressLabel}>{t('registration.step', { current: stepIndex + 1, total: totalSteps })}</Text>
            </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressBar, { width: `${progress}%` }]} />
          </View>
        </View>
        {renderStepContent()}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <TouchableOpacity style={styles.secondaryAction} onPress={handleBack}>
            <Text style={styles.secondaryLabel}>{stepIndex === 0 ? t('registration.buttons.cancel') : t('registration.buttons.back')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryAction, !isStepValid && styles.primaryActionDisabled]}
            onPress={handleNext}
            disabled={!isStepValid || saving}
          >
            <Text style={styles.primaryLabel}>
              {saving ? t('registration.buttons.saving') : stepIndex === totalSteps - 1 ? t('registration.buttons.finish') : t('registration.buttons.continue')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 0,
  },
  progressContainer: {
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  progressBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.round,
    backgroundColor: 'rgba(247,148,95,0.14)',
  },
  progressBadgeLabel: {
    ...Typography.footnote,
    color: '#F7945F',
    fontWeight: '600',
  },
  progressTrack: {
    height: 6,
    backgroundColor: Colors.border,
    borderRadius: BorderRadius.round,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#F7945F',
  },
  progressLabel: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    textAlign: 'right',
  },
  section: {
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  stepTitle: {
    ...Typography.title1,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  description: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  validationMessageBlock: {
    marginTop: Spacing.sm,
    gap: Spacing.xs,
  },
  validationMessage: {
    ...Typography.footnote,
    color: '#A83232',
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.body,
    color: Colors.text,
  },
  inlineInputs: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  inlineField: {
    flex: 1,
  },
  label: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  dietGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  dietChip: {
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.round,
    backgroundColor: Colors.surface,
  },
  dietChipSelected: {
    borderColor: '#F7945F',
    backgroundColor: 'rgba(247,148,95,0.16)',
  },
  dietChipLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  dietChipLabelSelected: {
    color: '#F7945F',
    fontWeight: '600',
  },
  allergyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  allergyInput: {
    flex: 1,
  },
  allergyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  allergyNote: {
    ...Typography.footnote,
    color: Colors.textSecondary,
  },
  allergyChip: {
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.round,
    backgroundColor: Colors.surface,
  },
  allergyChipSelected: {
    borderColor: '#F7945F',
    backgroundColor: 'rgba(247,148,95,0.16)',
  },
  allergyChipLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  allergyChipLabelSelected: {
  },
  allergyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.round,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  allergyLabel: {
    ...Typography.footnote,
    color: Colors.text,
  },
  reviewCard: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    gap: Spacing.sm,
  },
  reviewTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    fontSize: 18,
    marginBottom: Spacing.sm,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  reviewRowMultiline: {
    alignItems: 'flex-start',
  },
  reviewLabel: {
    ...Typography.footnote,
    color: Colors.textSecondary,
  },
  reviewValue: {
    ...Typography.body,
    color: Colors.text,
    textAlign: 'right',
    flex: 1,
    marginLeft: Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  secondaryAction: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  secondaryLabel: {
    ...Typography.body,
    color: Colors.text,
  },
  primaryAction: {
    flex: 1,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  primaryActionDisabled: {
    opacity: 0.6,
  },
  primaryLabel: {
    ...Typography.bodyBold,
    color: Colors.surface,
  },
});
