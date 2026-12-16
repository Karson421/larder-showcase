import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { SymbolView } from 'expo-symbols';
import { RadioButton, CaretRight } from 'phosphor-react-native';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { DesktopFormPage } from '../components/DesktopFormPage';
import { useDesktop } from '../components/KitchenDesktop';
import { CaloriePickerBottomSheet } from '../components/CaloriePickerBottomSheet';
import {
  ALLERGY_OPTIONS,
  ALLERGY_NONE_LABEL,
  DIET_OPTIONS,
  Colors,
  Spacing,
  Typography,
} from '../constants';
import { fetchDietaryPreferences, updateDietaryPreferences } from '../services/profileService';

type PrefsForm = {
  diet: string;
  calories: string;
  allergies: string[];
};

const DEFAULT_CALORIES = '1800';

const DEFAULT_ALLERGIES = ['Peanut', 'Shellfish'].filter((label) =>
  ALLERGY_OPTIONS.some((option) => option.label === label)
);

// Map diet labels to translation keys
const DIET_TRANSLATION_KEYS: Record<string, string> = {
  'Balanced': 'balanced',
  'Vegetarian': 'vegetarian',
  'Vegan': 'vegan',
  'Keto': 'keto',
  'Pescatarian': 'pescatarian',
};

// Map allergy labels to translation keys
const ALLERGY_TRANSLATION_KEYS: Record<string, string> = {
  'None': 'none',
  'Gluten': 'gluten',
  'Shellfish': 'shellfish',
  'Peanut': 'peanut',
  'Tree Nuts': 'treeNuts',
  'Soy': 'soy',
  'Dairy': 'dairy',
  'Eggs': 'eggs',
};

// Selection Row Component
interface SelectionRowProps {
  label: string;
  isSelected: boolean;
  isLast?: boolean;
  onPress: () => void;
}

function SelectionRow({ label, isSelected, isLast, onPress }: SelectionRowProps) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        <View style={styles.checkContainer}>
          {Platform.OS === 'ios' ? (
            <SymbolView
              name={isSelected ? "circle.inset.filled" : "circle"}
              size={24}
              tintColor={isSelected ? Colors.text : Colors.border}
            />
          ) : isSelected ? (
            <RadioButton size={24} color={Colors.text} weight="fill" />
          ) : (
            <View style={{width:24,height:24,borderRadius:12,borderWidth:1,borderColor:Colors.border}} />
          )}
        </View>
      </View>
      {!isLast && <View style={styles.divider} />}
    </TouchableOpacity>
  );
}

export function DietaryPreferencesScreen() {
  const { t } = useTranslation();
  const headerHeight = useBlurHeaderHeight();
  const insets = useSafeAreaInsets();
  const desktop = useDesktop();
  const [showCaloriePicker, setShowCaloriePicker] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const [form, setForm] = useState<PrefsForm>({
    diet: DIET_OPTIONS[0]?.label ?? '',
    calories: DEFAULT_CALORIES,
    allergies: DEFAULT_ALLERGIES,
  });

  useEffect(() => {
    fetchDietaryPreferences().then((data) => {
      setForm({
        ...data,
        calories: data.calories || DEFAULT_CALORIES,
      });
      setIsLoaded(true);
    });
  }, []);

  // 自动保存：当 form 改变时保存（传递原始 labels，service 层处理转换）
  useEffect(() => {
    if (!isLoaded) return;
    updateDietaryPreferences(form);
  }, [form, isLoaded]);

  const toggleAllergy = useCallback((value: string) => {
    setForm((prev) => {
      const isSelected = prev.allergies.includes(value);
      if (value === ALLERGY_NONE_LABEL) {
        return { ...prev, allergies: isSelected ? [] : [ALLERGY_NONE_LABEL] };
      }
      const withoutNone = prev.allergies.filter((item) => item !== ALLERGY_NONE_LABEL);
      return {
        ...prev,
        allergies: isSelected
          ? withoutNone.filter((item) => item !== value)
          : [...withoutNone, value],
      };
    });
  }, []);

  const getDietTranslation = (label: string) => {
    const key = DIET_TRANSLATION_KEYS[label];
    return key ? t(`dietary.preferences.${key}`) : label;
  };

  const getAllergyTranslation = (label: string) => {
    const key = ALLERGY_TRANSLATION_KEYS[label];
    if (label === ALLERGY_NONE_LABEL) return t('dietary.noAllergies');
    return key ? t(`dietary.allergies.${key}`) : label;
  };

  const handleCalorieSelect = useCallback((calories: number) => {
    setForm((prev) => ({ ...prev, calories: String(calories) }));
  }, []);

  // Ensure calories always has a display value
  const displayCalories = form.calories || DEFAULT_CALORIES;

  const formScroll = (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: desktop ? Spacing.lg : headerHeight + Spacing.md,
              paddingBottom: desktop ? 48 : insets.bottom + Spacing.md,
            },
          ]}
        >
          {/* Diet Style Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('dietary.labels.preference')}</Text>
            <View style={styles.sectionContent}>
              {DIET_OPTIONS.map((option, index) => (
                <SelectionRow
                  key={option.label}
                  label={getDietTranslation(option.label)}
                  isSelected={form.diet === option.label}
                  isLast={index === DIET_OPTIONS.length - 1}
                  onPress={() => setForm((prev) => ({ ...prev, diet: option.label }))}
                />
              ))}
            </View>
          </View>

          {/* Calorie Target Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('dietary.labels.calories')}</Text>
            <View style={styles.sectionContent}>
              <TouchableOpacity
                style={styles.calorieRow}
                onPress={() => setShowCaloriePicker(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.rowLabel}>{t('dietary.dailyTarget')}</Text>
                <View style={styles.calorieValueContainer}>
                  <Text style={styles.calorieValue}>{displayCalories} kcal</Text>
                  {Platform.OS === 'ios' ? (
                    <SymbolView name="chevron.right" size={14} tintColor={Colors.textSecondary} />
                  ) : (
                    <CaretRight size={16} color={Colors.textSecondary} weight="bold" />
                  )}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Allergens Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('dietary.labels.allergens')}</Text>
            <View style={styles.sectionContent}>
              {ALLERGY_OPTIONS.map((option, index) => (
                <SelectionRow
                  key={option.label}
                  label={getAllergyTranslation(option.label)}
                  isSelected={form.allergies.includes(option.label)}
                  isLast={index === ALLERGY_OPTIONS.length - 1}
                  onPress={() => toggleAllergy(option.label)}
                />
              ))}
            </View>
          </View>
        </ScrollView>
  );

  return (
    <>
      {desktop ? (
        <DesktopFormPage title={t('dietary.title')} active="Profile">
          {formScroll}
        </DesktopFormPage>
      ) : (
        <BlurScreenWrapper
          title={t('dietary.title')}
          showBackButton
          backButtonColor={Colors.text}
        >
          {formScroll}
        </BlurScreenWrapper>
      )}

      <CaloriePickerBottomSheet
        isVisible={showCaloriePicker}
        currentCalories={Number(displayCalories) || 1800}
        onClose={() => setShowCaloriePicker(false)}
        onSelect={handleCalorieSelect}
      />
    </>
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
  // Row
  row: {
    backgroundColor: Colors.background,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  rowLabel: {
    ...Typography.callout,
    color: Colors.text,
    flex: 1,
  },
  checkContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginHorizontal: Spacing.md,
  },
  // Calorie Row
  calorieRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  calorieValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  calorieValue: {
    ...Typography.callout,
    color: Colors.textSecondary,
  },
});
