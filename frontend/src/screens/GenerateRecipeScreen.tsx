import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { Colors, Spacing, BorderRadius, Typography, ComponentSize } from '../constants';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '';
const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

interface RecipeContract {
  title: string;
  serves?: string;
  ingredients: string[];
  steps: string[];
}

interface RecipeResponse {
  recipes: RecipeContract[];
}

export function GenerateRecipeScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useBlurHeaderHeight();
  const accentColor = useMemo(() => '#F7945F', []);

  const [prompt, setPrompt] = useState('');
  const [recipes, setRecipes] = useState<RecipeContract[]>([]);
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');

  const callGemini = async (fullPrompt: string): Promise<string> => {
    const response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: fullPrompt }],
          },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('Gemini error response:', text);
      throw new Error('Gemini API request failed');
    }

    const json = await response.json();
    const content = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

    return content;
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setErrorText('Please describe the recipe you would like to generate.');
      return;
    }

    setLoading(true);
    setErrorText('');
    setRecipes([]);
    setRawText('');

    try {
      const fullPrompt = `
You are a professional recipe generator.

Based on the following request, create 1–3 concrete recipes that are easy to cook at home.
Each recipe must include:
- title
- serves (number of people)
- a list of ingredients with quantities
- a list of numbered steps

Return ONLY valid JSON in this exact structure:
{
  "recipes": [
    {
      "title": "string",
      "serves": "string",
      "ingredients": ["string", "string"],
      "steps": ["string", "string"]
    }
  ]
}

Do NOT include any markdown, explanation, or extra text.
Return pure JSON only.

User request:
${prompt.trim()}
      `.trim();

      const content = await callGemini(fullPrompt);
      setRawText(content);

      try {
        const jsonStart = content.indexOf('{');
        const jsonText = jsonStart >= 0 ? content.slice(jsonStart) : content;
        const parsed: RecipeResponse = JSON.parse(jsonText);
        setRecipes(parsed.recipes || []);
      } catch (parseErr) {
        console.warn('Failed to parse Gemini JSON, falling back to raw text.', parseErr);
        setRecipes([]);
      }
    } catch (err) {
      console.error('Gemini API error:', err);
      setErrorText('We could not generate recipes. Please verify your API key and internet connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = () => {
    if (!prompt.trim()) {
      setErrorText('Please enter a request first.');
      return;
    }
    handleGenerate();
  };

  return (
    <BlurScreenWrapper title="Recipe Generator" showBackButton>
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
        <View style={styles.heroCard}>
          <LinearGradient
            colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']}
            style={styles.heroGradient}
          />
          <View style={styles.heroContent}>
            <Text style={[styles.heroLabel, { color: accentColor }]}>Chef assistant</Text>
            <Text style={styles.heroTitle}>From pantry notes to plated dishes</Text>
            <Text style={styles.heroSubtitle}>
              Describe the diners, mood, or ingredients on hand. We will tailor polished menus you can cook tonight.
            </Text>
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Recipe request</Text>
          <Text style={styles.panelSubtitle}>
            Include constraints such as servings, cuisine, appliances, or dietary notes. The more detail you share, the more tailored the dishes.
          </Text>
          <TextInput
            style={styles.input}
            multiline
            placeholder="e.g. 3 quick vegetarian dinners with seasonal vegetables under 30 minutes"
            value={prompt}
            onChangeText={setPrompt}
            textAlignVertical="top"
          />
          {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled, { backgroundColor: accentColor }]}
              onPress={handleGenerate}
              disabled={loading}
            >
              <Text style={styles.primaryLabel}>{loading ? 'Generating…' : 'Generate'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.secondaryButton, (loading || !prompt.trim()) && styles.buttonDisabled]}
              onPress={handleRegenerate}
              disabled={loading || !prompt.trim()}
            >
              <Text style={styles.secondaryLabel}>Regenerate</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading && (
          <View style={styles.panel}>
            <View style={styles.loadingRow}>
              <ActivityIndicator color={accentColor} />
              <Text style={styles.loadingText}>Crafting your menu...</Text>
            </View>
          </View>
        )}

        {recipes.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Generated recipes</Text>
            <Text style={styles.panelSubtitle}>
              Tap any recipe to copy details or save the parts you love. Regenerate for alternate spins.
            </Text>
            {recipes.map((recipe, index) => (
              <View key={index} style={styles.recipeCard}>
                <View style={styles.recipeHeader}>
                  <Text style={styles.recipeTitle}>{recipe.title || `Recipe ${index + 1}`}</Text>
                  {recipe.serves ? <Text style={styles.recipeMeta}>{recipe.serves}</Text> : null}
                </View>

                <Text style={styles.subTitle}>Ingredients</Text>
                {recipe.ingredients?.map((item, i) => (
                  <Text key={i} style={styles.bulletText}>
                    • {item}
                  </Text>
                ))}

                <Text style={styles.subTitle}>Steps</Text>
                {recipe.steps?.map((step, i) => (
                  <Text key={i} style={styles.stepText}>
                    {i + 1}. {step}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}

        {recipes.length === 0 && rawText && !loading && (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Model response</Text>
            <View style={styles.rawBox}>
              <Text style={styles.rawText}>{rawText}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </BlurScreenWrapper>
  );
}

export default GenerateRecipeScreen;

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.lg,
  },
  heroCard: {
    height: 210,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: '#2F2F2F',
    justifyContent: 'flex-end',
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroContent: {
    padding: Spacing.lg,
  },
  heroLabel: {
    ...Typography.footnote,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  heroTitle: {
    ...Typography.title1,
    color: Colors.surface,
    marginBottom: Spacing.xs,
  },
  heroSubtitle: {
    ...Typography.body,
    color: 'rgba(255,255,255,0.75)',
  },
  panel: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  panelTitle: {
    ...Typography.title2,
    color: Colors.text,
  },
  panelSubtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  input: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    backgroundColor: Colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 140,
    ...Typography.body,
    color: Colors.text,
  },
  errorText: {
    ...Typography.footnote,
    color: '#A83232',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  primaryButton: {
    flex: 1,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  primaryLabel: {
    ...Typography.bodyBold,
    color: Colors.surface,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  secondaryLabel: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  recipeCard: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  recipeTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    fontSize: 18,
  },
  recipeMeta: {
    ...Typography.footnote,
    color: Colors.textSecondary,
  },
  subTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  bulletText: {
    ...Typography.body,
    color: Colors.text,
  },
  stepText: {
    ...Typography.body,
    color: Colors.text,
  },
  rawBox: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    padding: Spacing.md,
  },
  rawText: {
    ...Typography.footnote,
    color: Colors.text,
    lineHeight: 18,
  },
});
