import type { NavigatorScreenParams } from '@react-navigation/native';

export interface RecipeIngredient {
  name: string;
  quantity: number;
  unit: string;
}

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  image: string;
  localImage?: import('react-native').ImageSourcePropType; // 本地图片(可选)
  difficulty: 1 | 2 | 3 | 4 | 5;
  prepTime: number; // 准备时间(分钟)
  cookTime: number; // 烹饪时间(分钟)
  calories: number; // 卡路里
  servings?: number;
  rating?: number; // 评分 (0-5)
  ingredients: RecipeIngredient[];
  steps: string[];
}

export type AdminRecipe = {
  id: string;
  title: string;
  description?: string;
  imageUri?: string;
  totalTime?: number | null;
  totalCalories?: number | null;
  difficulty?: number | null;
  updatedAt?: string;
};

export interface GroceryItem {
  id: string; // 本地ID（用于前端显示）
  serverId?: string; // 服务器ID（数据库中的ID，如果已同步）
  name: string;
  quantity?: number;
  unit?: string;
  isCompleted: boolean;
  /** Recipe this entry was added from (local-only metadata for grouping/context). */
  sourceRecipe?: string;
}

export interface MealPlan {
  [date: string]: Recipe[];
}

// ---- Tab navigator (5 main tabs) ----
export type RootTabParamList = {
  Discover: undefined;
  Planner: undefined;
  AI: undefined;
  Groceries: undefined;
  Profile: undefined;
};

// ---- Root stack navigator ----
export type RootStackParamList = {
  AuthLanding: undefined;
  MainTabs: NavigatorScreenParams<RootTabParamList>;
  RecipeDetail: { recipe: Recipe };
  AdminRecipeDetail: { recipe: Recipe };
  AdminRecipeEdit: { recipe: Recipe };
  AIRecipeDetail: { recipe: Recipe };
  SectionDetail: { title: string; recipes: Recipe[]; source?: 'imported' };
  StepPlayback: { recipe: Recipe };
  AIModal: {
    recipe?: Recipe;
    images?: string[];
    autoSendPrompt?: string;
  } | undefined;
  GoogleLogin: undefined;
  Settings: undefined;
  UserProfile: undefined;
  UserProfileEdit: undefined;

  UserRegistration:
    | {
        profile?: {
          name?: string;
          email?: string;
          picture?: string;
        };
      }
    | undefined;

  PictureIdentify: undefined;
  GenerateRecipe: undefined;
  UrlImport: undefined;
  DatabaseView: undefined;

  RecipeDatabaseInspector:
    | {
        recipeId?: string;
        view?:
          | 'recipes'
          | 'ingredients'
          | 'recipeIngredients'
          | 'steps'
          | 'syncQueue'
          | 'users'
          | 'scheduledRecipes'
          | 'shoppingItems';
      }
    | undefined;

  RecipeRecognition: undefined;
  ReceiptsIdentify: undefined;
  VoiceInputTest: undefined;
  Favorites: undefined;
  BrowsingHistory: undefined;
  MonthlyStats: undefined;
  DietaryPreferences: undefined;
  UserRecipeImport: undefined;
  AdminRecipeRecommendations:
    | {
        needsRefresh?: boolean;
        updatedRecipe?: AdminRecipe;
        updatedRecipeId?: string;
      }
    | undefined;
};
