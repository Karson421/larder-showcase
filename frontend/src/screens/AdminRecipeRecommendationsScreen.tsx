import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, ActivityIndicator, Dimensions, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurScreenWrapper } from '../components/BlurScreenWrapper';
import { LinearGradient } from 'expo-linear-gradient';
import { fetchAdminRecipes, fetchRecipeById } from '../services/adminService';
import { Colors, Spacing, Typography, BorderRadius, Shadows } from '../constants';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CommonActions, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { AdminRecipe, RootStackParamList } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RecommendationsRouteProp = RouteProp<RootStackParamList, 'AdminRecipeRecommendations'>;

const TAG_KEYS = [
  'main dish',
  'dessert',
  'drinks',
  'salad',
  'soup',
  'sauce',
  'baking',
  'snacks',
];

const TAG_LABELS_EN: Record<string, string> = {
  'main dish': 'Main Dish',
  'dessert': 'Dessert',
  'drinks': 'Drinks',
  'salad': 'Salad & Appetizer',
  'soup': 'Soup',
  'sauce': 'Sauce',
  'baking': 'Baking & Bread',
  'snacks': 'Snacks/Side Dish',
};


export default function AdminRecipeRecommendationsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RecommendationsRouteProp>();

  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<AdminRecipe[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const load = async (
    tag?: string | null,
    options: { showLoading?: boolean; cursor?: string | null } = {}
  ) => {
    const { showLoading = true } = options;
    try {
      if (showLoading) {
        setLoading(true);
      }
      setError(null);
      const response = await fetchAdminRecipes(50, tag ?? undefined, options.cursor ?? null, true);
      setRecipes(response.items);
      setNextCursor(response.nextCursor ?? null);
    } catch (err: any) {
      console.error('Load admin recipes failed', err);
      setError(err?.message ?? '加载失败');
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    load(selectedTag);
  }, [selectedTag]);

  const applyUpdatedRecipe = React.useCallback((updated: AdminRecipe) => {
    setRecipes((prev) => {
      let found = false;
      const next = prev.map((item) => {
        if (item.id !== updated.id) return item;
        found = true;
        return { ...item, ...updated };
      });
      return found ? next : prev;
    });
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      const updated = route.params?.updatedRecipe;
      if (updated) {
        applyUpdatedRecipe(updated);
        navigation.dispatch(
          CommonActions.setParams({
            params: { updatedRecipe: undefined, updatedRecipeId: undefined, needsRefresh: false },
            source: route.key,
          })
        );
        return;
      }

      const updatedId = route.params?.updatedRecipeId;
      if (updatedId) {
        (async () => {
          try {
            const full = await fetchRecipeById(updatedId);
            applyUpdatedRecipe({
              id: full.id,
              title: full.title,
              description: full.description,
              imageUri: full.image || undefined,
              totalTime: full.cookTime,
              totalCalories: full.calories,
              difficulty: full.difficulty,
              updatedAt: new Date().toISOString(),
            });
          } catch (err) {
            console.warn('Failed to refresh updated admin recipe', err);
          } finally {
            navigation.dispatch(
              CommonActions.setParams({
                params: { updatedRecipeId: undefined, needsRefresh: false },
                source: route.key,
              })
            );
          }
        })();
        return;
      }

      if (!route.params?.needsRefresh) return;
      load(selectedTag, { showLoading: false });
      navigation.dispatch(
        CommonActions.setParams({
          params: { needsRefresh: false },
          source: route.key,
        })
      );
    }, [applyUpdatedRecipe, load, navigation, route.key, route.params?.needsRefresh, route.params?.updatedRecipe, selectedTag])
  );

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    if (nextCursor) {
      await load(selectedTag, { showLoading: false, cursor: nextCursor });
    } else {
      await load(selectedTag, { showLoading: false });
    }
    setRefreshing(false);
  };

  // Grid-style card similar to Discover/SectionDetail
  const { width } = Dimensions.get('window');
  const GRID_PADDING = Spacing.md;
  const GRID_GAP = Spacing.md;
  const CARD_WIDTH = (width - GRID_PADDING * 2 - GRID_GAP) / 2;
  const CARD_HEIGHT = CARD_WIDTH * 1.4;
  const listBottomPadding = 120 + insets.bottom + 120;

  const renderRecipe = ({ item }: { item: AdminRecipe }) => {
    const cacheBustedUri = item.imageUri
      ? `${item.imageUri}${item.imageUri.includes('?') ? '&' : '?'}v=${encodeURIComponent(item.updatedAt ?? item.id)}`
      : undefined;
    return (
    <TouchableOpacity
      style={[styles.gridCard, { width: CARD_WIDTH, height: CARD_HEIGHT }]}
      onPress={async () => {
        try {
          setLoading(true);
          const full = await fetchRecipeById(item.id);
          navigation.navigate('AdminRecipeDetail', { recipe: full });
        } catch (err) {
          console.warn('Failed to fetch recipe details', err);
        } finally {
          setLoading(false);
        }
      }}
      activeOpacity={0.9}
    >
      {cacheBustedUri ? (
        <Image key={cacheBustedUri} source={{ uri: cacheBustedUri }} style={styles.gridCardImage} />
      ) : (
        <View style={[styles.gridCardImage, styles.imagePlaceholder]} />
      )}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.7)']}
        style={styles.gridCardGradient}
      />
      <View style={styles.gridCardContent}>
        <Text numberOfLines={2} style={styles.gridCardTitle}>{item.title}</Text>
        <View style={styles.difficultyContainer}>
          {[1, 2, 3, 4, 5].map((level) => (
            <View
              key={level}
              style={[
                styles.difficultyCapsule,
                level <= (item.difficulty ?? 3) ? styles.difficultyCapsuleActive : undefined,
              ]}
            />
          ))}
        </View>
        <View style={styles.gridCardMetaRow}>
          <Text style={styles.gridCardMeta}>{item.totalTime ? `${item.totalTime}m` : ''}</Text>
          {item.totalTime && item.totalCalories ? <Text style={styles.gridCardMeta}> · </Text> : null}
          <Text style={styles.gridCardMeta}>{item.totalCalories ? `${Math.round(Number(item.totalCalories))} kcal` : ''}</Text>
        </View>
      </View>
    </TouchableOpacity>
    );
  };

  const keyExtractor = (item: AdminRecipe) => item.id;

  const tagsToI18nKey: Record<string,string> = {
    'main dish': 'mainDish',
    'dessert': 'dessert',
    'drinks': 'drinks',
    'salad': 'salad',
    'soup': 'soup',
    'sauce': 'sauce',
    'baking': 'baking',
    'snacks': 'snacks',
  };

  const TAGS = useMemo(() => TAG_KEYS.map((k) => ({ key: k, label: TAG_LABELS_EN[k] })), []);

  // map tag keys to local asset requires (filenames as present in assets/images)
  const TAG_ASSETS: Record<string, any> = {
    'main dish': require('../../assets/images/main dish.png'),
    'dessert': require('../../assets/images/desert.png'),
    'drinks': require('../../assets/images/drinks.png'),
    'salad': require('../../assets/images/salad & appetizer.png'),
    'soup': require('../../assets/images/soup.png'),
    'sauce': require('../../assets/images/sauce.png'),
    'baking': require('../../assets/images/backing & bread .png'),
    'snacks': require('../../assets/images/snacks & side dish.png'),
    // fallback for non-food (no asset present) -> use a neutral placeholder
    'non-food': require('../../assets/images/google-logo.png'),
  };

  return (
    <BlurScreenWrapper hideHeader>
      <View style={[styles.container, { paddingTop: insets.top + Spacing.sm }]}>
        {/* Top horizontal category icons */}
        <View style={styles.topTagsContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.topTagsScroll}
          >
            {TAGS.map((tag) => (
              <TouchableOpacity
                key={tag.key}
                style={styles.topTagItem}
                onPress={() => setSelectedTag(selectedTag === tag.key ? null : tag.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.topTagLabelCompact, selectedTag === tag.key ? styles.topTagLabelActive : undefined]} numberOfLines={1}>{tag.label}</Text>
                <View style={[styles.topTagOuterRing, selectedTag === tag.key ? styles.topTagOuterRingActive : undefined]}>
                  <View style={styles.topTagImageWrapperCompact}>
                    <Image source={TAG_ASSETS[tag.key] ?? TAG_ASSETS['non-food']} style={styles.topTagImage} />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <LinearGradient
            colors={['rgba(255,255,255,0.0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,1.0)']}
            locations={[0, 0.55, 1]}
            style={styles.topTagsBottomFog}
            pointerEvents="none"
          />
        </View>

        {/* pills row removed per design - tags moved to top circular icons */}

        {loading ? (
          <View style={styles.loading}><ActivityIndicator size="large" /></View>
        ) : error ? (
          <View style={styles.error}><Text style={{ color: Colors.primary }}>{error}</Text></View>
        ) : (
          <View style={styles.listWrapper}>
            <FlatList
              data={recipes}
              keyExtractor={keyExtractor}
              renderItem={renderRecipe}
              numColumns={2}
              columnWrapperStyle={{ justifyContent: 'space-between' }}
              contentContainerStyle={{ paddingBottom: listBottomPadding }}
              showsVerticalScrollIndicator={false}
              refreshing={refreshing}
              onRefresh={handleRefresh}
            />
            <LinearGradient
              colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.0)']}
              locations={[0, 1]}
              style={styles.listTopFog}
              pointerEvents="none"
            />
          </View>
        )}
        <LinearGradient
          colors={['rgba(255,255,255,0.0)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,1.0)']}
          locations={[0, 0.6, 1]}
          style={styles.containerBottomFog}
          pointerEvents="none"
        />
      </View>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    position: 'relative',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tagActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tagText: {
    ...Typography.callout,
    color: Colors.text,
  },
  tagTextActive: {
    color: Colors.surface,
    fontWeight: '700',
  },

  /* Grid card styles (match Discover / SectionDetail) */
  gridCard: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.small,
    backgroundColor: '#fff',
  },
  gridCardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  gridCardGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  gridCardContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.md,
    paddingTop: Spacing.lg,
  },
  gridCardTitle: {
    color: Colors.surface,
    ...Typography.footnote,
    fontWeight: '600',
    marginBottom: 6,
  },
  topTagsScroll: {
    paddingTop: Spacing.xs,
    paddingBottom: 0,
    paddingHorizontal: 1,
    gap: 1,
  },
  topTagsContainer: {
    position: 'relative',
    marginBottom: 0,
    backgroundColor: Colors.surface,
    borderRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  topTagsBottomFog: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -18,
    height: 56,
  },
  topTagItem: {
    alignItems: 'center',
    width: 88,
    marginRight: 2,
    paddingVertical: 2,
  },
  topTagImageWrapperCompact: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  topTagOuterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 1,
    marginBottom: 6,
    backgroundColor: 'transparent',
  },
  topTagOuterRingActive: {
    borderColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 6,
    elevation: 4,
  },
  topTagImageWrapperActive: {
    borderColor: Colors.primary,
  },
  topTagImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  topTagLabel: {
    marginTop: 6,
    ...Typography.footnote,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  topTagLabelCompact: {
    marginBottom: 6,
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  /* placeholder for recipes without an image (fix TS error and remove red box) */
  imagePlaceholder: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTagLabelActive: {
    color: Colors.text,
    fontWeight: '700',
  },
  listWrapper: {
    position: 'relative',
  },
  listTopFog: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 10,
    zIndex: 2,
  },
  containerBottomFog: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 40,
    zIndex: 2,
  },

  gridCardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gridCardMeta: {
    color: 'rgba(255,255,255,0.85)',
    ...Typography.footnote,
    fontWeight: '600',
  },
  difficultyContainer: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6,
  },
  difficultyCapsule: {
    width: 4,
    height: 10,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  difficultyCapsuleActive: {
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  loading: {
    paddingTop: 40,
    alignItems: 'center',
  },
  error: {
    paddingTop: 24,
    alignItems: 'center',
  }
});
