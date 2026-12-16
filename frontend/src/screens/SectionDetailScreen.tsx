import React from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import type { RootStackParamList, Recipe } from '../types';
import { getImportedRecipeAsRecipe } from '../services/api/recipeApi';

const GRID_PADDING = Spacing.md;
const GRID_GAP = Spacing.sm;

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type SectionDetailRouteProp = RouteProp<RootStackParamList, 'SectionDetail'>;

function formatTime(minutes: number): string {
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)}d`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h${minutes > 120 ? '+' : ''}`;
  return `${minutes}m`;
}

interface GridRecipeCardProps {
  recipe: Recipe;
  onPress: () => void;
}

function GridRecipeCard({ recipe, onPress }: GridRecipeCardProps) {
  const viewport = useWindowDimensions();
  const imageSource = recipe.localImage ?? { uri: recipe.image };
  const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);

  if (Platform.OS === 'web' && viewport.width >= 900) {
    return <TouchableOpacity onPress={onPress} accessibilityRole="button" style={{gap:8,marginBottom:22}}>
      <View style={{width:'100%',aspectRatio:1.48,borderRadius:14,overflow:'hidden'}}>
        <Image source={imageSource} resizeMode="cover" style={{width:'100%',height:'100%'}}/>
      </View>
      <Text style={{fontSize:18,lineHeight:23,fontWeight:'600',color:'#203e31'}}>{recipe.title}</Text>
      <Text style={{color:'#58695d'}}>{formatTime(totalTime)}   ·   {recipe.calories} kcal</Text>
    </TouchableOpacity>
  }
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <Image source={imageSource} style={styles.cardImage} />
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
          <Text style={styles.timeText}>{formatTime(totalTime)}</Text>
        </View>
      </View>
      <View style={styles.cardInnerBorder} pointerEvents="none" />
    </TouchableOpacity>
  );
}

export function SectionDetailScreen() {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 900;
  const columns = desktop ? (width >= 1180 ? 4 : 3) : 2;
  const available = desktop ? Math.min(width - 104, 1160) : width - GRID_PADDING * 2;
  const cardWidth = (available - GRID_GAP * (columns - 1)) / columns;
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<SectionDetailRouteProp>();
  const headerHeight = useBlurHeaderHeight();

  const { title, recipes, source } = route.params;

  const handleRecipePress = async (recipe: Recipe) => {
    if (source === 'imported') {
      try {
        const fullRecipe = await getImportedRecipeAsRecipe(recipe.id);
        navigation.navigate('RecipeDetail', { recipe: fullRecipe });
        return;
      } catch (error) {
        console.warn('Failed to fetch imported recipe detail', error);
      }
    }
    navigation.navigate('RecipeDetail', { recipe });
  };

  return (
    <BlurScreenWrapper title={title} showBackButton backButtonColor={Colors.text}>
      <FlatList
        style={desktop ? {backgroundColor:'#faf9f4'} : undefined}
        data={recipes}
        keyExtractor={(item) => item.id}
        key={columns}
        numColumns={columns}
        contentContainerStyle={[
          styles.gridContainer,
          desktop && { width: available + GRID_PADDING * 2, alignSelf: 'center' },
          { paddingTop: headerHeight + Spacing.md },
        ]}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => (
          <View style={{width:cardWidth}}>
          <GridRecipeCard
            recipe={item}
            onPress={() => {
              void handleRecipePress(item);
            }}
          />
          </View>
        )}
        showsVerticalScrollIndicator={false}
      />
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    paddingHorizontal: GRID_PADDING,
    paddingBottom: Spacing.xl,
  },
  row: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  card: {
    width: '100%',
    aspectRatio: 1 / 1.4,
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
  cardGradient: {
    ...StyleSheet.absoluteFillObject,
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
});
