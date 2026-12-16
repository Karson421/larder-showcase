import React, { useCallback, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, Link, X } from 'lucide-react-native';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { DesktopFormPage } from '../components/DesktopFormPage';
import { useDesktop } from '../components/KitchenDesktop';
import { ConfirmationBottomSheet } from '../components/ConfirmationBottomSheet';
import { Colors, Spacing, BorderRadius, Typography, ComponentSize } from '../constants';
import { importRecipeFromUrl } from '../services/api/recipeApi';
import type { RootStackParamList } from '../types';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface ExtractedRecipe {
    title: string;
    ingredients: string[];
    steps: string[];
    image?: string;
    description?: string;
    prepTime?: number;
    cookTime?: number;
    calories?: number;
    servings?: number;
}

const toNumberOrUndefined = (value: unknown): number | undefined => {
    if (value === null || value === undefined) {
        return undefined;
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }

    const parsed = Number(String(value).replace(/[^0-9.]/g, ''));
    return Number.isFinite(parsed) ? parsed : undefined;
};

const parseDurationMinutes = (value: unknown): number | undefined => {
    if (typeof value !== 'string') {
        return undefined;
    }

    const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
    if (!match) {
        return undefined;
    }

    const hours = match[1] ? parseInt(match[1], 10) : 0;
    const minutes = match[2] ? parseInt(match[2], 10) : 0;
    const total = hours * 60 + minutes;
    return total > 0 ? total : undefined;
};

const toArray = <T,>(value: T | T[] | undefined | null): T[] => {
    if (value === null || value === undefined) {
        return [];
    }

    return Array.isArray(value) ? value : [value];
};

const normalizeStep = (step: unknown): string | null => {
    if (!step) {
        return null;
    }

    if (typeof step === 'string') {
        const trimmed = step.trim();
        return trimmed.length > 0 ? trimmed : null;
    }

    if (typeof step === 'object' && step !== null) {
        const maybeText = (step as { text?: string; name?: string }).text ?? (step as { name?: string }).name;
        if (typeof maybeText === 'string') {
            const trimmed = maybeText.trim();
            return trimmed.length > 0 ? trimmed : null;
        }

        const list = (step as { itemListElement?: unknown[] }).itemListElement;
        if (Array.isArray(list)) {
            const nested = list
                .map((item) => normalizeStep(item))
                .filter((s): s is string => Boolean(s));
            if (nested.length > 0) {
                return nested.join('\n');
            }
        }
    }

    return null;
};

const findRecipeCandidate = (data: unknown): any | null => {
    if (!data) {
        return null;
    }

    const visit = (node: unknown): any | null => {
        if (!node) {
            return null;
        }

        if (Array.isArray(node)) {
            for (const item of node) {
                const found = visit(item);
                if (found) {
                    return found;
                }
            }
            return null;
        }

        if (typeof node === 'object') {
            const record = node as Record<string, unknown>;
            const types = toArray(record['@type'] ?? record.type).map((value) =>
                typeof value === 'string' ? value.toLowerCase() : '',
            );

            if (types.includes('recipe')) {
                return record;
            }

            if (record['@graph']) {
                const fromGraph = visit(record['@graph']);
                if (fromGraph) {
                    return fromGraph;
                }
            }

            if (record.mainEntity) {
                const fromMainEntity = visit(record.mainEntity);
                if (fromMainEntity) {
                    return fromMainEntity;
                }
            }
        }

        return null;
    };

    return visit(data);
};

const selectImage = (source: unknown): string | undefined => {
    if (!source) {
        return undefined;
    }

    if (typeof source === 'string') {
        return source;
    }

    if (Array.isArray(source) && source.length > 0) {
        return typeof source[0] === 'string' ? source[0] : undefined;
    }

    if (typeof source === 'object' && source !== null) {
        const candidate = (source as { url?: string }).url;
        return typeof candidate === 'string' ? candidate : undefined;
    }

    return undefined;
};

const parseRecipeFromJsonLd = (recipe: Record<string, unknown>): ExtractedRecipe | null => {
    const titleCandidate = recipe.name ?? recipe.headline ?? recipe.alternateName ?? recipe.title;
    const title = typeof titleCandidate === 'string' ? titleCandidate.trim() : '';

    if (!title) {
        return null;
    }

    const ingredients = toArray(recipe.recipeIngredient ?? recipe.ingredients)
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0);

    const stepsSource = recipe.recipeInstructions ?? recipe.instructions;
    const steps = toArray(stepsSource)
        .map((entry) => normalizeStep(entry))
        .filter((entry): entry is string => Boolean(entry))
        .flatMap((entry) => entry.split('\n').map((line) => line.trim()).filter(Boolean));

    const nutrition = recipe.nutrition as Record<string, unknown> | undefined;

    return {
        title,
        ingredients,
        steps,
        image: selectImage(recipe.image ?? recipe.imageUrl ?? recipe.thumbnailUrl),
        description: typeof recipe.description === 'string' ? recipe.description : undefined,
        prepTime: parseDurationMinutes(recipe.prepTime),
        cookTime: parseDurationMinutes(recipe.cookTime),
        calories: toNumberOrUndefined(nutrition?.calories),
        servings: toNumberOrUndefined(recipe.recipeYield),
    };
};

const extractRecipeFromHtml = (html: string): ExtractedRecipe => {
    const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    let match: RegExpExecArray | null;

    while ((match = scriptRegex.exec(html)) !== null) {
        const raw = match[1]?.trim();
        if (!raw) {
            continue;
        }

        const sanitized = raw.replace(/<!--|-->/g, '').trim();

        try {
            const parsed = JSON.parse(sanitized);
            const candidate = findRecipeCandidate(parsed);
            if (candidate) {
                const recipe = parseRecipeFromJsonLd(candidate);
                if (recipe) {
                    return recipe;
                }
            }
        } catch (error) {
            // Ignore JSON parse errors and continue searching other scripts.
        }
    }

    throw new Error('No recipe content detected.');
};

export function UrlImportScreen() {
    const navigation = useNavigation<NavigationProp>();
    const insets = useSafeAreaInsets();
    const headerHeight = useBlurHeaderHeight();
    const desktop = useDesktop();
    const accentColor = useMemo(() => '#F7945F', []);

    const [url, setUrl] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isConfirmSheetVisible, setIsConfirmSheetVisible] = useState(false);

    const validateUrl = useCallback((value: string) => {
        try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
            return false;
        }
    }, []);

    const handleExtract = useCallback(() => {
        const trimmed = url.trim();

        if (!trimmed) {
            setError('Please enter a recipe URL.');
            return;
        }

        if (!validateUrl(trimmed)) {
            setError('Use a full URL that begins with http:// or https://.');
            return;
        }

        setError(null);
        // 显示确认弹窗
        setIsConfirmSheetVisible(true);
    }, [url, validateUrl]);

    const handleConfirmImport = useCallback(async () => {
        const trimmed = url.trim();
        setIsConfirmSheetVisible(false);
        setIsLoading(true);

        try {
            // 调用后端 API 导入食谱（已自动保存到 ImportedRecipes 表）
            // 后端会自动使用当前登录用户的ID（通过 GetCurrentUserId()）
            const importedRecipe = await importRecipeFromUrl(trimmed);

            setIsLoading(false);

            Alert.alert(
                'Recipe imported successfully',
                `Title: ${importedRecipe.title}\nIngredients: ${importedRecipe.ingredients.length} types\nSteps: ${importedRecipe.steps.length} steps\n\nRecipe has been saved to your imported recipes.`,
                [
                    {
                        text: 'Done',
                        onPress: () => navigation.goBack(),
                    },
                ],
            );
        } catch (importError: any) {
            console.error('Recipe import failed:', importError);
            setError(importError?.message || 'We could not extract this page. Please confirm it is a public recipe.');
            setIsLoading(false);
        }
    }, [navigation, url]);

    const handleCancelImport = useCallback(() => {
        setIsConfirmSheetVisible(false);
    }, []);

    const formScroll = (
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    {
                        paddingTop: desktop ? Spacing.lg : headerHeight + Spacing.md,
                        paddingBottom: desktop ? 48 : ComponentSize.listItemMinHeight + insets.bottom,
                    },
                ]}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.heroCard}>
                    <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']} style={styles.heroGradient} />
                    <View style={styles.heroContent}>
                        <Text style={[styles.heroLabel, { color: accentColor }]}>Discover sync</Text>
                        <Text style={styles.heroTitle}>Bring web recipes into Larder</Text>
                        <Text style={styles.heroSubtitle}>
                            Paste a public recipe link. We capture the cover image, ingredients, steps, and timings in one pass.
                        </Text>
                    </View>
                </View>

                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>Recipe URL</Text>
                    <Text style={styles.panelSubtitle}>
                        Works best with sites that expose Schema.org recipe metadata. Make sure the page is publicly accessible.
                    </Text>
                    <View style={styles.inputContainer}>
                        <Link size={18} color={Colors.textSecondary} />
                        <TextInput
                            style={styles.input}
                            placeholder="https://example.com/your-favourite-recipe"
                            placeholderTextColor={Colors.textSecondary}
                            value={url}
                            onChangeText={(text) => {
                                setUrl(text);
                                setError(null);
                            }}
                            autoCapitalize="none"
                            autoCorrect={false}
                            keyboardType="url"
                            editable={!isLoading}
                        />
                        {url.length > 0 && (
                            <TouchableOpacity style={styles.clearButton} onPress={() => setUrl('')} disabled={isLoading}>
                                <X size={16} color={Colors.textSecondary} />
                            </TouchableOpacity>
                        )}
                    </View>
                    {error && (
                        <View style={styles.errorContainer}>
                            <AlertCircle size={16} color={Colors.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}
                    <TouchableOpacity
                        style={[styles.primaryButton, isLoading && styles.buttonDisabled, { backgroundColor: accentColor }]}
                        onPress={handleExtract}
                        disabled={isLoading}
                    >
                        {isLoading ? <ActivityIndicator color={Colors.surface} /> : <Text style={styles.primaryLabel}>Import recipe</Text>}
                    </TouchableOpacity>
                </View>

                <View style={styles.panel}>
                    <Text style={styles.panelTitle}>Helpful tips</Text>
                    <Text style={styles.panelSubtitle}>
                        {'- Supports most major recipe publishers including AllRecipes, Food52, and BBC Good Food.\n'}
                        {'- If a site blocks scripts, try importing the print view instead.\n'}
                        {'- Extraction can take a few seconds while we process the page.'}
                    </Text>
                </View>
            </ScrollView>
    );

    return (
        <>
            {desktop ? (
                <DesktopFormPage title="Import Recipe" active="Discover">
                    {formScroll}
                </DesktopFormPage>
            ) : (
                <BlurScreenWrapper title="Import Recipe" showBackButton>
                    {formScroll}
                </BlurScreenWrapper>
            )}
            <ConfirmationBottomSheet
                isVisible={isConfirmSheetVisible}
                title="Import Recipe"
                subtitle="This recipe will be imported and saved to your imported recipes. Continue?"
                confirmButtonText="Import"
                cancelButtonText="Cancel"
                onClose={handleCancelImport}
                onConfirm={handleConfirmImport}
            />
        </>
    );
}

export default UrlImportScreen;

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
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.background,
        borderRadius: BorderRadius.lg,
        borderCurve: 'continuous',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: Colors.border,
        paddingHorizontal: Spacing.md,
    },
    input: {
        flex: 1,
        ...Typography.body,
        color: Colors.text,
        paddingVertical: Spacing.md,
    },
    clearButton: {
        width: ComponentSize.iconContainer,
        height: ComponentSize.iconContainer,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
    },
    errorText: {
        ...Typography.footnote,
        color: Colors.error,
    },
    primaryButton: {
        borderRadius: BorderRadius.md,
        paddingVertical: Spacing.md,
        alignItems: 'center',
    },
    primaryLabel: {
        ...Typography.bodyBold,
        color: Colors.surface,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
});
