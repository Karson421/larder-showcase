import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { CommonActions, StackActions, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import type { AdminRecipe, RootStackParamList, Recipe } from '../types';
import { updateAdminRecipe } from '../services/adminService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type DetailRouteProp = RouteProp<RootStackParamList, 'AdminRecipeEdit'>;

type IngredientForm = { name: string; quantity: string; unit: string };
type StepForm = { stepNumber: string; description: string };

export function AdminRecipeEditScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<DetailRouteProp>();
  const headerHeight = useBlurHeaderHeight();
  const { recipe } = route.params;

  const [title, setTitle] = useState(recipe.title ?? '');
  const [description, setDescription] = useState(recipe.description ?? '');
  const [imageUri, setImageUri] = useState(recipe.image ?? '');
  const [totalTime, setTotalTime] = useState(String(recipe.cookTime ?? 0));
  const [totalCalories, setTotalCalories] = useState(String(recipe.calories ?? 0));
  const [difficulty, setDifficulty] = useState(String(recipe.difficulty ?? 3));
  const [servings, setServings] = useState(String(recipe.servings ?? 1));
  const [ingredients, setIngredients] = useState<IngredientForm[]>(
    recipe.ingredients.map((ing) => ({
      name: ing.name ?? '',
      quantity: String(ing.quantity ?? 0),
      unit: ing.unit ?? '',
    }))
  );
  const [steps, setSteps] = useState<StepForm[]>(
    recipe.steps.map((step, index) => ({
      stepNumber: String(index + 1),
      description: step ?? '',
    }))
  );
  const [isSaving, setIsSaving] = useState(false);

  const titleValid = useMemo(() => title.trim().length > 0, [title]);

  const handleAddIngredient = useCallback(() => {
    setIngredients((prev) => [...prev, { name: '', quantity: '0', unit: '' }]);
  }, []);

  const handleRemoveIngredient = useCallback((index: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleIngredientChange = useCallback((index: number, key: keyof IngredientForm, value: string) => {
    setIngredients((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [key]: value } : item))
    );
  }, []);

  const handleAddStep = useCallback(() => {
    setSteps((prev) => [...prev, { stepNumber: String(prev.length + 1), description: '' }]);
  }, []);

  const handleRemoveStep = useCallback((index: number) => {
    setSteps((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleStepChange = useCallback((index: number, key: keyof StepForm, value: string) => {
    setSteps((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [key]: value } : item))
    );
  }, []);

  const normalizeNumber = (value: string, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const handleSave = useCallback(async () => {
    if (!titleValid) {
      Alert.alert('標題必填', '請輸入食譜標題');
      return;
    }
    if (isSaving) return;

    setIsSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        servings: normalizeNumber(servings, 1),
        totalTime: normalizeNumber(totalTime, 0),
        totalCalories: normalizeNumber(totalCalories, 0),
        difficulty: normalizeNumber(difficulty, 3),
        imageUri: imageUri.trim(),
        ingredients: ingredients
          .filter((ing) => ing.name.trim().length > 0)
          .map((ing) => ({
            name: ing.name.trim(),
            quantity: normalizeNumber(ing.quantity, 0),
            unit: ing.unit.trim() || null,
          })),
        steps: steps
          .filter((step) => step.description.trim().length > 0)
          .map((step, index) => ({
            stepNumber: normalizeNumber(step.stepNumber, index + 1),
            description: step.description.trim(),
            stepMinutes: null,
          })),
      };

      const updated = await updateAdminRecipe(recipe.id, payload);
      const updatedRecipe = updated as Recipe;
      const state = navigation.getState();
      const targetRoute = [...state.routes]
        .reverse()
        .find((route) => route.name === 'AdminRecipeDetail');

      const listRoute = [...state.routes]
        .reverse()
        .find((route) => route.name === 'AdminRecipeRecommendations');

      if (listRoute?.key) {
        const updatedCard: AdminRecipe = {
          id: updatedRecipe.id,
          title: updatedRecipe.title,
          description: updatedRecipe.description,
          imageUri: updatedRecipe.image || undefined,
          totalTime: updatedRecipe.cookTime,
          totalCalories: updatedRecipe.calories,
          difficulty: updatedRecipe.difficulty,
          updatedAt: new Date().toISOString(),
        };
        navigation.dispatch({
          ...CommonActions.setParams({ params: { needsRefresh: false, updatedRecipe: updatedCard, updatedRecipeId: updatedRecipe.id } }),
          source: listRoute.key,
        });
      }

      if (targetRoute?.key) {
        navigation.dispatch({
          ...CommonActions.setParams({ params: { recipe: updatedRecipe } }),
          source: targetRoute.key,
        });
        navigation.dispatch(StackActions.pop(1));
      } else {
        navigation.navigate('AdminRecipeDetail', { recipe: updatedRecipe });
      }
    } catch (error: any) {
      Alert.alert('保存失敗', error?.message ?? '請稍後再試');
    } finally {
      setIsSaving(false);
    }
  }, [
    description,
    difficulty,
    imageUri,
    ingredients,
    isSaving,
    navigation,
    recipe.id,
    servings,
    steps,
    title,
    titleValid,
    totalCalories,
    totalTime,
  ]);

  return (
    <BlurScreenWrapper title="Edit Recipe" showBackButton>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: headerHeight + Spacing.md }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>基本資訊</Text>
          <Text style={styles.label}>標題</Text>
          <TextInput style={styles.input} value={title} onChangeText={setTitle} />
          <Text style={styles.label}>描述</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={description}
            onChangeText={setDescription}
            multiline
          />
          <Text style={styles.label}>圖片 URL</Text>
          <TextInput style={styles.input} value={imageUri} onChangeText={setImageUri} />
          <View style={styles.inlineRow}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>總時間</Text>
              <TextInput
                style={styles.input}
                value={totalTime}
                onChangeText={setTotalTime}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              />
            </View>
            <View style={styles.inlineField}>
              <Text style={styles.label}>卡路里</Text>
              <TextInput
                style={styles.input}
                value={totalCalories}
                onChangeText={setTotalCalories}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              />
            </View>
          </View>
          <View style={styles.inlineRow}>
            <View style={styles.inlineField}>
              <Text style={styles.label}>難度</Text>
              <TextInput
                style={styles.input}
                value={difficulty}
                onChangeText={setDifficulty}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              />
            </View>
            <View style={styles.inlineField}>
              <Text style={styles.label}>份量</Text>
              <TextInput
                style={styles.input}
                value={servings}
                onChangeText={setServings}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>食材</Text>
            <TouchableOpacity onPress={handleAddIngredient}>
              <Text style={styles.linkText}>新增</Text>
            </TouchableOpacity>
          </View>
          {ingredients.map((ingredient, index) => (
            <View key={`ingredient-${index}`} style={styles.row}>
              <TextInput
                style={[styles.input, styles.rowInput]}
                placeholder="名稱"
                value={ingredient.name}
                onChangeText={(value) => handleIngredientChange(index, 'name', value)}
              />
              <TextInput
                style={[styles.input, styles.rowInput]}
                placeholder="數量"
                value={ingredient.quantity}
                onChangeText={(value) => handleIngredientChange(index, 'quantity', value)}
                keyboardType={Platform.OS === 'ios' ? 'decimal-pad' : 'numeric'}
              />
              <TextInput
                style={[styles.input, styles.rowInput]}
                placeholder="單位"
                value={ingredient.unit}
                onChangeText={(value) => handleIngredientChange(index, 'unit', value)}
              />
              <TouchableOpacity onPress={() => handleRemoveIngredient(index)}>
                <Text style={styles.deleteText}>刪除</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>步驟</Text>
            <TouchableOpacity onPress={handleAddStep}>
              <Text style={styles.linkText}>新增</Text>
            </TouchableOpacity>
          </View>
          {steps.map((step, index) => (
            <View key={`step-${index}`} style={styles.row}>
              <TextInput
                style={[styles.input, styles.stepNumberInput]}
                placeholder="#"
                value={step.stepNumber}
                onChangeText={(value) => handleStepChange(index, 'stepNumber', value)}
                keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              />
              <TextInput
                style={[styles.input, styles.stepInput]}
                placeholder="步驟內容"
                value={step.description}
                onChangeText={(value) => handleStepChange(index, 'description', value)}
                multiline
              />
              <TouchableOpacity onPress={() => handleRemoveStep(index)}>
                <Text style={styles.deleteText}>刪除</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={isSaving}>
          {isSaving ? (
            <ActivityIndicator color={Colors.surface} />
          ) : (
            <Text style={styles.saveButtonText}>儲存</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.title2,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  label: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.sm,
    color: Colors.text,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  inlineField: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  rowInput: {
    flex: 1,
    marginBottom: 0,
  },
  stepNumberInput: {
    width: 64,
    marginBottom: 0,
  },
  stepInput: {
    flex: 1,
    marginBottom: 0,
    minHeight: 48,
  },
  linkText: {
    ...Typography.caption,
    color: Colors.primary,
  },
  deleteText: {
    ...Typography.caption,
    color: Colors.error,
  },
  saveButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  saveButtonText: {
    ...Typography.bodyBold,
    color: Colors.surface,
  },
});
