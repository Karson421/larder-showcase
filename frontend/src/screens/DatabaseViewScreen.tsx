import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  FlatList,
  Platform,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { CaretRight } from 'phosphor-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { useBlurTabBarHeight } from '../navigation/BlurTabBar';
import { getImportedRecipes, getImportedRecipeAsRecipe, convertImportedRecipeToRecipe } from '../services/api/recipeApi';
import type { Recipe } from '../types';

const { width } = Dimensions.get('window');
const ASPECT_RATIO = 1.4;
const CARD_WIDTH = 160;
const CARD_HEIGHT = CARD_WIDTH * ASPECT_RATIO;

interface RecipeItem {
  id: string;
  title: string;
  imageUri: string | null;
  createdAt: string;
  description: string | null;
  sourceUrl: string;
  qualityScore: number;
  isVerified: boolean;
  isPromoted: boolean;
  ingredientsCount?: number;
  stepsCount?: number;
}

interface DatabaseStats {
  importedRecipes: number;
}

// 将 RecipeItem 转换为 Recipe 格式用于卡片显示
function recipeItemToRecipe(item: RecipeItem): Recipe {
  return {
    id: item.id,
    title: item.title,
    image: item.imageUri || '',
    difficulty: 3 as const,
    prepTime: 0,
    cookTime: 0,
    calories: 0,
    ingredients: [],
    steps: [],
  };
}

function formatTime(minutes: number): string {
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)}d`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h${minutes > 120 ? '+' : ''}`;
  return `${minutes}m`;
}

interface RecipeCardProps {
  recipe: Recipe;
  onPress: () => void;
}

function RecipeCard({ recipe, onPress }: RecipeCardProps) {
  const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
  const cardImageSource = recipe.localImage || { uri: recipe.image };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      {recipe.image ? (
        <Image source={cardImageSource} style={styles.cardImage} />
      ) : (
        <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
          <Text style={styles.cardPlaceholderText}>📖</Text>
        </View>
      )}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.7)']}
        style={styles.cardGradient}
      />
      <View style={styles.cardContent}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {recipe.title}
        </Text>
        <View style={styles.difficultyRow}>
          <View style={styles.difficultyContainer}>
            {[1, 2, 3, 4, 5].map((level) => (
              <View
                key={level}
                style={[
                  styles.difficultyCapsule,
                  level <= recipe.difficulty && styles.difficultyCapsuleActive,
                ]}
              />
            ))}
          </View>
          {totalTime > 0 && <Text style={styles.timeText}>{formatTime(totalTime)}</Text>}
        </View>
      </View>
      <View style={styles.cardInnerBorder} pointerEvents="none" />
    </TouchableOpacity>
  );
}

interface HorizontalSectionProps {
  title: string;
  data: Recipe[];
  onRecipePress: (recipe: Recipe) => void;
}

function HorizontalSection({ title, data, onRecipePress }: HorizontalSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <FlatList
        horizontal
        data={data}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalList}
        snapToInterval={CARD_WIDTH + Spacing.sm}
        decelerationRate="fast"
        renderItem={({ item }) => (
          <RecipeCard recipe={item} onPress={() => onRecipePress(item)} />
        )}
      />
    </View>
  );
}

export function DatabaseViewScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const headerHeight = useBlurHeaderHeight();
  const tabBarHeight = useBlurTabBarHeight();
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // 从后端API获取导入食谱列表
      const importedRecipes = await getImportedRecipes();

      // 转换为前端显示格式
      const allRecipes: RecipeItem[] = importedRecipes.map((recipe) => ({
        id: recipe.id,
        title: recipe.title,
        imageUri: recipe.imageUri || null,
        createdAt: recipe.createdAt,
        description: recipe.description || null,
        sourceUrl: recipe.sourceUrl,
        qualityScore: recipe.qualityScore,
        isVerified: recipe.isVerified,
        isPromoted: recipe.isPromoted,
        ingredientsCount: recipe.ingredients.length,
        stepsCount: recipe.steps.length,
      }));

      setRecipes(allRecipes);
      setStats({
        importedRecipes: allRecipes.length,
      });
    } catch (err: any) {
      console.error('[API] Failed to load imported recipes:', err);
      setError(err.message || 'Failed to load imported recipes');
    } finally {
      setIsLoading(false);
    }
  };

  // 页面获得焦点时重新加载数据（确保使用最新的用户认证状态）
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  // 将 RecipeItem 转换为 Recipe 格式用于卡片显示
  const recipeCards = useMemo(() => {
    return recipes.map((item) => recipeItemToRecipe(item));
  }, [recipes]);


  const handleRecipePress = useCallback(async (recipe: Recipe) => {
    try {
      // 从后端获取导入食谱详情并转换为Recipe格式
      const fullRecipe: Recipe = await getImportedRecipeAsRecipe(recipe.id);
      // 导航到RecipeDetail页面
      navigation.navigate('RecipeDetail', { recipe: fullRecipe });
    } catch (error) {
      console.error('❌ 获取导入食谱详情失败:', error);
      setError(error instanceof Error ? error.message : '获取食谱详情失败');
    }
  }, [navigation]);

  return (
    <BlurScreenWrapper title="Imported Recipes" showBackButton>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: tabBarHeight }}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadData}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {stats && stats.importedRecipes > 0 && (
              <View style={styles.statsContainer}>
                <View style={styles.statsHeader}>
                  <Text style={styles.statsTitle}>Total Imported</Text>
                </View>
                <Text style={styles.statsValue}>{stats.importedRecipes}</Text>
              </View>
            )}

            {recipeCards.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No imported recipes yet</Text>
                <Text style={styles.emptySubtext}>Use the URL import to add recipes</Text>
              </View>
            ) : (
              <HorizontalSection
                title="My Imported Recipes"
                data={recipeCards}
                onRecipePress={handleRecipePress}
              />
            )}
          </>
        )}
      </ScrollView>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    minHeight: 200,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    minHeight: 200,
    paddingHorizontal: Spacing.md,
  },
  errorText: {
    ...Typography.body,
    color: Colors.error,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  retryButtonText: {
    ...Typography.bodyBold,
    color: Colors.surface,
  },
  statsContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
    alignItems: 'center',
  },
  statsHeader: {
    marginBottom: Spacing.xs,
  },
  statsTitle: {
    ...Typography.title2,
    color: Colors.text,
    fontWeight: '600',
  },
  statsValue: {
    ...Typography.largeTitle,
    color: Colors.primary,
    fontWeight: '700',
  },
  section: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  sectionTitle: {
    color: Colors.text,
    ...Typography.title2,
    fontWeight: '600',
  },
  horizontalList: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  cardImagePlaceholder: {
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPlaceholderText: {
    fontSize: 48,
  },
  cardGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
  },
  cardContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.md,
    paddingTop: Spacing.lg,
  },
  cardTitle: {
    color: Colors.surface,
    ...Typography.footnote,
    fontWeight: '600',
    marginBottom: 6,
  },
  difficultyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  difficultyContainer: {
    flexDirection: 'row',
    gap: 3,
  },
  difficultyCapsule: {
    width: 3,
    height: 8,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  difficultyCapsuleActive: {
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  timeText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '500',
    marginLeft: 6,
  },
  cardInnerBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.md,
  },
  emptyText: {
    ...Typography.title2,
    color: Colors.text,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  emptySubtext: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
