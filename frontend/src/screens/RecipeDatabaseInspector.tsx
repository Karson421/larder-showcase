import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import { getDb } from '../db';
import { X } from 'lucide-react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types';

type InspectView =
  | 'recipes'
  | 'ingredients'
  | 'recipeIngredients'
  | 'steps'
  | 'syncQueue'
  | 'users'
  | 'scheduledRecipes'
  | 'shoppingItems';

const RECIPE_LIST_LIMIT = 200;
const INGREDIENT_LIMIT = 200;
const RECIPE_ING_LIMIT = 200;
const STEP_LIMIT = 200;
const SCHEDULE_LIMIT = 200;
const SHOPPING_LIMIT = 200;
const USERS_LIMIT = 200;
const SYNC_LIMIT = 200;

const VIEW_LABEL: Record<InspectView, string> = {
  recipes: '食譜',
  ingredients: '食材',
  recipeIngredients: '關聯',
  steps: '步驟',
  syncQueue: '待同步',
  users: '使用者',
  scheduledRecipes: '排程',
  shoppingItems: '購物項目',
};

export function RecipeDatabaseInspector() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'RecipeDatabaseInspector'>>();
  const recipeId = route.params?.recipeId ? String(route.params.recipeId) : null;
  const view: InspectView = route.params?.view ?? 'recipes';

  const [rows, setRows] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const title = useMemo(() => `資料庫檢視 - ${VIEW_LABEL[view]}`, [view]);

  const getPageSize = (target: InspectView) => {
    switch (target) {
      case 'ingredients':
        return INGREDIENT_LIMIT;
      case 'recipeIngredients':
        return RECIPE_ING_LIMIT;
      case 'steps':
        return STEP_LIMIT;
      case 'syncQueue':
        return SYNC_LIMIT;
      case 'users':
        return USERS_LIMIT;
      case 'scheduledRecipes':
        return SCHEDULE_LIMIT;
      case 'shoppingItems':
        return SHOPPING_LIMIT;
      case 'recipes':
      default:
        return RECIPE_LIST_LIMIT;
    }
  };

  useEffect(() => {
    setOffset(0);
    setHasMore(true);
    setRows(null);
    loadAllRows(false, 0);
  }, [view, recipeId]);

  const loadAllRows = async (append: boolean, startOffset: number) => {
    const pageSize = getPageSize(view);
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const db = getDb();
      if (view === 'recipes' && recipeId) {
        const targetRow = await db.getFirstAsync<any>('SELECT * FROM recipes WHERE id = ?', [recipeId]);
        const list = await db.getAllAsync<any>(
          `SELECT * FROM recipes ORDER BY created_at DESC LIMIT ${pageSize} OFFSET ${startOffset}`
        );
        setRows((prev) => {
          const base = append && prev ? [...prev] : [];
          const seen = new Set(base.map((r) => String(r.id)));
          const pushIfNew = (row: any) => {
            if (!row) return;
            const id = String(row.id);
            if (seen.has(id)) return;
            seen.add(id);
            base.push(row);
          };
          pushIfNew(targetRow);
          list.forEach(pushIfNew);
          return base;
        });
        setHasMore(list.length >= pageSize);
      } else {
        const query = getQueryByView(view, pageSize, startOffset);
        const all = await db.getAllAsync<any>(query);
        setRows((prev) => {
          if (append && prev) {
            return [...prev, ...(all || [])];
          }
          return all || [];
        });
        setHasMore((all?.length || 0) >= pageSize);
      }
      setOffset(startOffset + pageSize);
    } catch (err: any) {
      console.error('[DB] loadAllRows failed', err);
      setError(err?.message || '�xȡʧ��');
      if (!append) {
        setRows([]);
      }
    } finally {
      if (append) {
        setIsLoadingMore(false);
      } else {
        setIsLoading(false);
      }
    }
  };

  const handleLoadMore = () => {
    if (isLoading || isLoadingMore || !hasMore) return;
    loadAllRows(true, offset);
  };

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 200;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
      handleLoadMore();
    }
  };

  const getQueryByView = (target: InspectView, limit: number, offsetValue: number) => {
    switch (target) {
      case 'ingredients':
        return `SELECT * FROM ingredients WHERE is_deleted = 0 ORDER BY updated_at DESC LIMIT ${limit} OFFSET ${offsetValue}`;
      case 'recipeIngredients':
        return `
          SELECT
            ri.*,
            r.title AS recipe_title,
            ing.name AS ingredient_name
          FROM recipe_ingredients ri
          LEFT JOIN recipes r ON r.id = ri.recipe_id
          LEFT JOIN ingredients ing ON ing.id = ri.ingredient_id
          WHERE ri.is_deleted = 0
          ORDER BY ri.updated_at DESC
          LIMIT ${limit} OFFSET ${offsetValue}
        `;
      case 'steps':
        return `SELECT * FROM recipe_steps WHERE is_deleted = 0 ORDER BY updated_at DESC LIMIT ${limit} OFFSET ${offsetValue}`;
      case 'syncQueue':
        return `SELECT * FROM sync_queue ORDER BY id DESC LIMIT ${limit} OFFSET ${offsetValue}`;
      case 'users':
        return `SELECT * FROM users ORDER BY updated_at DESC LIMIT ${limit} OFFSET ${offsetValue}`;
      case 'scheduledRecipes':
        return `
          SELECT
            sr.*,
            r.title AS recipe_title
          FROM scheduled_recipes sr
          LEFT JOIN recipes r ON r.id = sr.recipe_id
          ORDER BY sr.updated_at DESC
          LIMIT ${limit} OFFSET ${offsetValue}
        `;
      case 'shoppingItems':
        return `
          SELECT
            si.*,
            ing.name AS ingredient_name
          FROM shopping_items si
          LEFT JOIN ingredients ing ON ing.id = si.ingredient_id
          ORDER BY si.updated_at DESC
          LIMIT ${limit} OFFSET ${offsetValue}
        `;
      case 'recipes':
      default:
        return `SELECT * FROM recipes ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offsetValue}`;
    }
  };

  const toggle = (id: string) => {
    setExpandedId((cur) => (cur === id ? null : id));
  };

  // 若從 DatabaseView 帶入 recipeId，載入完成後自動展開該筆，方便檢查格式
  useEffect(() => {
    if (view === 'recipes' && recipeId && rows && rows.length > 0) {
      setExpandedId(recipeId);
    }
  }, [recipeId, rows, view]);

  const renderRowTitle = (row: any) => {
    switch (view) {
      case 'ingredients':
        return row.name || `ID: ${row.id}`;
      case 'recipeIngredients': {
        const recipeName = row.recipe_title || row.recipe_id || '未命名食譜';
        const ingredientName = row.ingredient_name || row.ingredient_id || '未命名食材';
        const hasQuantity = row.quantity !== undefined && row.quantity !== null;
        const quantity = hasQuantity ? ` (${row.quantity}${row.unit ? ` ${row.unit}` : ''})` : '';
        return `${recipeName} x ${ingredientName}${quantity}`;
      }
      case 'steps':
        if (row.description) return row.description;
        if (row.content) return row.content;
        return `ID: ${row.id}`;
      case 'syncQueue':
        return row.table_name ? `${row.table_name} (#${row.id})` : `ID: ${row.id}`;
      case 'users':
        if (row.name && row.email) return `${row.name} (${row.email})`;
        if (row.email) return row.email;
        return `ID: ${row.id}`;
      case 'scheduledRecipes': {
        const recipeName = row.recipe_title || row.recipe_id || '未命名食譜';
        const dateLabel = row.date ? ` @ ${row.date}` : '';
        return `${recipeName}${dateLabel}`;
      }
      case 'shoppingItems': {
        const ingredientName = row.ingredient_name || row.ingredient_id || '未命名食材';
        const qty = row.quantity !== undefined && row.quantity !== null ? row.quantity : null;
        const unit = row.unit ? ` ${row.unit}` : '';
        const qtyLabel = qty !== null ? ` (${qty}${unit})` : '';
        const status = row.is_purchased ? '已購買' : '待購買';
        return `${ingredientName}${qtyLabel} - ${status}`;
      }
      case 'recipes':
      default:
        return row.title || `ID: ${row.id}`;
    }
  };

  const renderRowMeta = (row: any) => {
    const dateValue =
      row.created_at ??
      row.updated_at ??
      row.timestamp ??
      row.enqueued_at ??
      row.synced_at ??
      null;
    if (!dateValue) return '';
    const num = Number(dateValue);
    const date = Number.isNaN(num) ? new Date(dateValue) : new Date(num);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeButton}>
          <X size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.closeButton} />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>讀取中...</Text>
        </View>
      ) : error ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {rows && rows.length > 0 ? (
            rows.map((r: any) => {
              const isFocused = view === 'recipes' && recipeId === String(r.id);
              const meta = renderRowMeta(r);
              return (
                <View key={r.id} style={[styles.rowCard, isFocused && styles.rowCardFocused]}>
                  <TouchableOpacity onPress={() => toggle(String(r.id))}>
                    <View style={styles.rowHeader}>
                      <View>
                        <Text style={styles.rowTitle}>{renderRowTitle(r)}</Text>
                        {isFocused && <Text style={styles.rowFocusHint}>來自路由 recipeId</Text>}
                      </View>
                      {meta ? <Text style={styles.rowMeta}>{meta}</Text> : null}
                    </View>
                  </TouchableOpacity>

                  {expandedId === String(r.id) && (
                    <View style={styles.rowBody}>
                      <Text style={styles.rawLabel}>原始資料</Text>
                      <Text style={styles.rawText}>{JSON.stringify(r, null, 2)}</Text>
                    </View>
                  )}
                </View>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>目前沒有資料</Text>
            </View>
          )}
          {isLoadingMore ? (
            <View style={styles.loadingMoreContainer}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingMoreText}>載入中...</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.title2, color: Colors.text },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  loadingText: { ...Typography.body, color: Colors.textSecondary, marginTop: Spacing.md },
  errorText: { ...Typography.body, color: Colors.error },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  rowCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  rowCardFocused: {
    borderColor: Colors.primary,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: Colors.background,
  },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTitle: { ...Typography.bodyBold, color: Colors.text },
  rowFocusHint: { ...Typography.caption, color: Colors.primary, marginTop: Spacing.xs },
  rowMeta: { ...Typography.caption, color: Colors.textSecondary },
  rowBody: {
    marginTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  rawLabel: { ...Typography.caption, color: Colors.textSecondary, marginBottom: Spacing.xs },
  rawText: { ...Typography.footnote, color: Colors.text, fontFamily: undefined },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  emptyText: { ...Typography.body, color: Colors.textSecondary },
  loadingMoreContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  loadingMoreText: { ...Typography.footnote, color: Colors.textSecondary, marginTop: Spacing.xs },
});
