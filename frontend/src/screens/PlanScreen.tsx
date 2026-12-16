import {Action, desk, useDesktop, useCopy} from '../components/KitchenDesktop';
import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList, ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
  Animated as RNAnimated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  useAnimatedScrollHandler,
  interpolate,
  Extrapolation,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Trash } from 'lucide-react-native';
import { SymbolView } from 'expo-symbols';
import { BlurView } from 'expo-blur';
import { useTranslation } from 'react-i18next';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { useBlurTabBarHeight } from '../navigation/BlurTabBar';
import { useQueue, type QueueItem } from '../context/QueueContext';
import type { Recipe, RootStackParamList, RootTabParamList } from '../types';
import { isAIRecipeId } from '../services/localAIRecipes';
const IMAGE_SIZE = 80;

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function formatTime(minutes: number): string {
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;

  const date = new Date(timestamp);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatScheduledTime(timestamp: number): string {
  const now = new Date();
  const scheduled = new Date(timestamp);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const scheduledDay = new Date(scheduled.getFullYear(), scheduled.getMonth(), scheduled.getDate());

  const timeStr = scheduled.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  if (scheduledDay.getTime() === today.getTime()) {
    return `Today at ${timeStr}`;
  } else if (scheduledDay.getTime() === tomorrow.getTime()) {
    return `Tomorrow at ${timeStr}`;
  } else {
    const dateStr = scheduled.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
    return `${dateStr} at ${timeStr}`;
  }
}

// Threshold for triggering view switch (in pixels of overscroll)
const SWITCH_THRESHOLD = 80;

type ViewMode = 'upcoming' | 'past';

export function PlanScreen() {
  const { t } = useTranslation();
  const desktop = useDesktop();
  const copy = useCopy();
  const navigation = useNavigation<NavigationProp>();
  const tabNavigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const headerHeight = useBlurHeaderHeight();
  const tabBarHeight = useBlurTabBarHeight();
  const [week,setWeek] = useState(0);
  const [day,setDay] = useState((new Date().getDay()+6)%7);
  const { queue, removeFromQueueById } = useQueue();
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const pendingScrollToBottom = useRef(false);
  const listRef = useRef<FlatList<QueueItem>>(null);
  const swipeableRefs = useRef<Map<string, Swipeable | null>>(new Map());
  const openSwipeableId = useRef<string | null>(null);
  const canSwitch = useRef(true);
  // Initialize with actual value to avoid stale initial state
  const hasPastItemsRef = useRef<boolean>(false);
  const scrollY = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const layoutHeight = useSharedValue(0);
  const listOpacity = useSharedValue(1);
  const listTranslateY = useSharedValue(0);

  const closeAllSwipeables = useCallback((exceptId?: string) => {
    swipeableRefs.current.forEach((ref, id) => {
      if (id !== exceptId && ref) {
        ref.close();
      }
    });
    if (!exceptId) {
      openSwipeableId.current = null;
    }
  }, []);

  // Split queue into past and upcoming items
  const { pastItems, upcomingItems } = useMemo(() => {
    const now = Date.now();
    const past: QueueItem[] = [];
    const upcoming: QueueItem[] = [];

    queue.forEach((item) => {
      if (item.scheduledFor && item.scheduledFor < now) {
        past.push(item);
      } else {
        upcoming.push(item);
      }
    });

    // Debug: Log the split results
    if (__DEV__) {
      console.log('[PlanScreen] Queue split:', {
        total: queue.length,
        past: past.length,
        upcoming: upcoming.length,
        pastItems: past.map(p => ({ id: p.recipe.id, scheduledFor: p.scheduledFor })),
      });
    }

    return { pastItems: past, upcomingItems: upcoming };
  }, [queue]);

  // Display items based on current view mode
  const displayItems = useMemo(() => {
    return viewMode === 'upcoming' ? upcomingItems : pastItems;
  }, [viewMode, pastItems, upcomingItems]);

  // Handle scroll position when view mode changes
  useEffect(() => {
    // Reset all scroll-related values for fresh state
    // This ensures the bottom indicator doesn't flash when switching views
    scrollY.value = 0;
    contentHeight.value = 0;
    layoutHeight.value = 0;

    if (viewMode === 'past' && pastItems.length > 0) {
      // Set flag to scroll to bottom when content is ready
      pendingScrollToBottom.current = true;
    }
  }, [viewMode, pastItems.length, scrollY, contentHeight, layoutHeight]);

  const handleContentSizeChange = useCallback((_width: number, height: number) => {
    if (__DEV__) {
      console.log('[PlanScreen] handleContentSizeChange:', {
        height,
        pending: pendingScrollToBottom.current,
        layoutHeight: layoutHeight.value,
      });
    }
    if (pendingScrollToBottom.current && height > 0) {
      pendingScrollToBottom.current = false;
      // For Past view, we want to show content from the top (offset 0)
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [layoutHeight]);

  // Check if we can switch to the other view
  const canSwitchToPast = pastItems.length > 0;
  const canSwitchToUpcoming = upcomingItems.length > 0;

  // Keep ref in sync for use in callbacks (avoid stale closures)
  // Also update synchronously during render to ensure latest value
  hasPastItemsRef.current = pastItems.length > 0;

  useEffect(() => {
    hasPastItemsRef.current = pastItems.length > 0;
  }, [pastItems.length]);

  // Auto-switch back to Upcoming if user is on Past view with no items
  // This handles edge cases where past items become empty while viewing
  useEffect(() => {
    if (viewMode === 'past' && pastItems.length === 0 && !isTransitioning) {
      console.log('[PlanScreen] Auto-switching to Upcoming - Past view is empty');
      setViewMode('upcoming');
    }
  }, [viewMode, pastItems.length, isTransitioning]);

  // Animated scroll handler to track scroll position
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      contentHeight.value = event.contentSize.height;
      layoutHeight.value = event.layoutMeasurement.height;
    },
  });

  // Animated style for top indicator (pull down for past)
  const topIndicatorStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      -scrollY.value,
      [0, SWITCH_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [
        { translateY: interpolate(progress, [0, 1], [-20, 0], Extrapolation.CLAMP) },
        { scale: interpolate(progress, [0, 1], [0.8, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  // Animated style for bottom indicator (pull up for upcoming)
  const bottomIndicatorStyle = useAnimatedStyle(() => {
    // Don't show indicator if content dimensions haven't been measured yet
    // This prevents the indicator from flashing when switching views
    if (contentHeight.value === 0 || layoutHeight.value === 0) {
      return {
        opacity: 0,
        transform: [{ translateY: 20 }, { scale: 0.8 }],
      };
    }

    const maxOffset = contentHeight.value - layoutHeight.value;
    const overscroll = scrollY.value - maxOffset;
    const progress = interpolate(
      overscroll,
      [0, SWITCH_THRESHOLD],
      [0, 1],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [
        { translateY: interpolate(progress, [0, 1], [20, 0], Extrapolation.CLAMP) },
        { scale: interpolate(progress, [0, 1], [0.8, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  // Animated style for list transition (fade + slide)
  const listAnimatedStyle = useAnimatedStyle(() => ({
    opacity: listOpacity.value,
    transform: [{ translateY: listTranslateY.value }],
  }));

  // Handle scroll end to trigger view switch
  const handleScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!canSwitch.current) return;

    const offsetY = event.nativeEvent.contentOffset.y;
    const eventContentHeight = event.nativeEvent.contentSize.height;
    const eventLayoutHeight = event.nativeEvent.layoutMeasurement.height;
    const maxOffset = eventContentHeight - eventLayoutHeight;

    const SLIDE_DISTANCE = 40;
    const animConfig = { duration: 180, easing: Easing.out(Easing.cubic) };

    // Use ref to get current value (avoid stale closure)
    const canGoToPast = hasPastItemsRef.current;

    // Debug: Log key info for troubleshooting view switch issues
    if (__DEV__) {
      console.log('[PlanScreen] handleScrollEnd:', { viewMode, offsetY, canGoToPast });
    }

    // IMPORTANT: Always re-check hasPastItemsRef.current directly
    // This ensures we get the most up-to-date value
    // Only allow switching to Past if there are actually past items
    if (viewMode === 'upcoming' && hasPastItemsRef.current && offsetY < -SWITCH_THRESHOLD) {

      canSwitch.current = false;
      setIsTransitioning(true);
      // Slide down and fade out (going to Past = upward in time)
      listOpacity.value = withTiming(0, animConfig);
      listTranslateY.value = withTiming(SLIDE_DISTANCE, animConfig);
      setTimeout(() => {
        // Final check before actually switching - pastItems might have changed
        if (!hasPastItemsRef.current) {
          // Abort the switch, reset animation state
          listOpacity.value = withTiming(1, animConfig);
          listTranslateY.value = withTiming(0, animConfig);
          canSwitch.current = true;
          setIsTransitioning(false);
          console.log('[PlanScreen] Aborted switch to Past - no past items');
          return;
        }

        // Prepare initial position and change view
        listTranslateY.value = -SLIDE_DISTANCE;
        listOpacity.value = 0;

        // Change view mode first
        setViewMode('past');

        // Directly animate in after a short delay (let the FlatList re-render)
        // The previous approach of waiting for handleContentSizeChange was unreliable
        setTimeout(() => {
          listOpacity.value = withTiming(1, animConfig);
          listTranslateY.value = withTiming(0, animConfig);
          canSwitch.current = true;
          setTimeout(() => {
            setIsTransitioning(false);
          }, animConfig.duration);
        }, 50);
      }, animConfig.duration);
    } else if (viewMode === 'past') {
      const overscroll = offsetY - maxOffset;
      if (overscroll > SWITCH_THRESHOLD) {
        canSwitch.current = false;
        setIsTransitioning(true);
        // Slide up and fade out (going to Upcoming = forward in time)
        listOpacity.value = withTiming(0, animConfig);
        listTranslateY.value = withTiming(-SLIDE_DISTANCE, animConfig);
        setTimeout(() => {
          setViewMode('upcoming');
          // Prepare to slide in from bottom (scroll reset handled by useEffect)
          listTranslateY.value = SLIDE_DISTANCE;
          setTimeout(() => {
            // Slide in from bottom and fade in
            listOpacity.value = withTiming(1, animConfig);
            listTranslateY.value = withTiming(0, animConfig);
            canSwitch.current = true;
            // Wait for animation to complete before showing indicator
            setTimeout(() => {
              setIsTransitioning(false);
            }, animConfig.duration);
          }, 50);
        }, animConfig.duration);
      }
    }
  }, [viewMode, listOpacity, listTranslateY]);

  const handleRecipePress = useCallback((recipe: Recipe) => {
    if (openSwipeableId.current) {
      closeAllSwipeables();
      return;
    }
    // AI recipes should open in AIRecipeDetail (fullscreen modal)
    if (isAIRecipeId(recipe.id)) {
      navigation.navigate('AIRecipeDetail', { recipe });
    } else {
      navigation.navigate('RecipeDetail', { recipe });
    }
  }, [navigation, closeAllSwipeables]);

  const handlePlayPress = useCallback((recipe: Recipe) => {
    closeAllSwipeables();
    navigation.navigate('StepPlayback', { recipe });
  }, [navigation, closeAllSwipeables]);

  const handleDeleteItem = useCallback((itemId: string, recipeId: string, addedAt: number) => {
    swipeableRefs.current.get(itemId)?.close();
    removeFromQueueById(recipeId, addedAt);
  }, [removeFromQueueById]);

  const renderRightActions = useCallback((
    _progress: RNAnimated.AnimatedInterpolation<number>,
    dragX: RNAnimated.AnimatedInterpolation<number>,
    itemId: string,
    recipeId: string,
    addedAt: number
  ) => {
    const translateX = dragX.interpolate({
      inputRange: [-80, 0],
      outputRange: [0, 80],
      extrapolate: 'clamp',
    });

    return (
      <RNAnimated.View style={[styles.deleteActionContainer, { transform: [{ translateX }] }]}>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => handleDeleteItem(itemId, recipeId, addedAt)}
        >
          {Platform.OS === 'ios' ? (
            <SymbolView name="trash.fill" size={22} tintColor={Colors.surface} />
          ) : (
            <Trash size={22} color={Colors.surface} />
          )}
        </TouchableOpacity>
      </RNAnimated.View>
    );
  }, [handleDeleteItem]);

  const renderItem = ({ item, index }: { item: QueueItem; index: number }) => {
    const { recipe, addedAt, scheduledFor } = item;
    const totalTime = recipe.prepTime + recipe.cookTime;
    const isLast = index === displayItems.length - 1;
    const isPast = viewMode === 'past';
    const itemId = `${recipe.id}-${addedAt}`;

    // Show scheduled time if available, otherwise show when it was added
    const timeLabel = scheduledFor
      ? formatScheduledTime(scheduledFor)
      : formatRelativeTime(addedAt);

    return (
      <Swipeable
        ref={(ref) => {
          swipeableRefs.current.set(itemId, ref);
        }}
        renderRightActions={(progress, dragX) => renderRightActions(progress, dragX, itemId, recipe.id, addedAt)}
        onSwipeableWillOpen={() => {
          closeAllSwipeables(itemId);
          openSwipeableId.current = itemId;
        }}
        onSwipeableClose={() => {
          if (openSwipeableId.current === itemId) {
            openSwipeableId.current = null;
          }
        }}
        overshootRight={false}
        friction={2}
        rightThreshold={40}
      >
        <View style={[styles.rowContainer, isPast && styles.recipeRowPast]}>
          <TouchableOpacity
            style={styles.recipeRow}
            onPress={() => handleRecipePress(recipe)}
            activeOpacity={0.7}
          >
            <Image
              source={recipe.localImage || { uri: recipe.image }}
              style={styles.recipeImage}
            />
            <View style={styles.recipeInfo}>
              <Text style={styles.addedTime}>{timeLabel}</Text>
              <Text style={styles.recipeTitle} numberOfLines={1} ellipsizeMode="middle">{recipe.title}</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.playButton}
                  onPress={() => handlePlayPress(recipe)}
                  activeOpacity={0.7}
                >
                  {Platform.OS === 'ios' ? (
                    <SymbolView name="play.fill" size={12} tintColor={Colors.text} />
                  ) : (
                    <View style={styles.playIcon} />
                  )}
                  <Text style={styles.playButtonText}>{formatTime(totalTime)}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.ellipsisButton} activeOpacity={0.7}>
                  {Platform.OS === 'ios' ? (
                    <SymbolView name="ellipsis" size={18} tintColor="#CFCFCF" />
                  ) : (
                    <Text style={styles.ellipsisText}>•••</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
          {!isLast && <View style={styles.divider} />}
        </View>
      </Swipeable>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyEmojiLarge}>{viewMode === 'upcoming' ? '🍽️' : '📋'}</Text>
      <Text style={styles.emptyTitle}>
        {viewMode === 'upcoming' ? t('queue.empty.upcomingTitle') : t('queue.empty.pastTitle')}
      </Text>
      <Text style={styles.emptySubtitle}>
        {viewMode === 'upcoming'
          ? t('queue.empty.upcomingSubtitle')
          : t('queue.empty.pastSubtitle')}
      </Text>
      {viewMode === 'upcoming' && (
        <TouchableOpacity
          style={styles.discoverButton}
          onPress={() => tabNavigation.navigate('Discover')}
          activeOpacity={0.7}
        >
          <Text style={styles.discoverButtonText}>{t('queue.browseRecipes')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (desktop) {
    const today = new Date();
    const days = Array.from({length:7},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-(today.getDay()+6)%7+week*7+i));
    const meals = days.map(date=>queue.filter(item=>item.scheduledFor && new Date(item.scheduledFor).toDateString()===date.toDateString()).sort((a,b)=>a.scheduledFor!-b.scheduledFor!));
    const list = day===7 ? queue.filter(item=>!item.scheduledFor) : meals[day];
    const label = (date:Date)=>date.toLocaleDateString(undefined,{month:'short',day:'numeric'});
    return <View style={desk.page}><View style={desk.inner}>
      <View style={desk.row}>
        <Text style={[desk.title,{flex:1}]}>{copy('Week plan','周计划')}</Text>
        <Action label="←" onPress={()=>setWeek(week-1)}/>
        <Text style={desk.text}>{label(days[0])} – {label(days[6])}</Text>
        <Action label="→" onPress={()=>setWeek(week+1)}/>
        <Action label={copy('Today','今天')} onPress={()=>{setWeek(0);setDay((today.getDay()+6)%7)}}/>
      </View>
      <View style={desk.row}>{days.map((date,i)=>
        <TouchableOpacity accessibilityRole="button" key={i} onPress={()=>setDay(i)}
          style={{flex:1,padding:16,gap:9,borderRadius:18,backgroundColor:i===day?'#183e30':'white'}}>
          <Text style={{color:i===day?'white':'#526650'}}>{date.toLocaleDateString(undefined,{weekday:'short'})}</Text>
          <Text style={{fontSize:30,fontFamily:'Georgia, serif',color:i===day?'white':'#183e30'}}>{date.getDate()}</Text>
          <Text numberOfLines={1} style={{color:i===day?'#d6e6b1':'#486352'}}>{meals[i].length || '—'}</Text>
        </TouchableOpacity>)}</View>
      <View style={desk.row}><Text style={[desk.text,{flex:1}]}>{day===7 ? copy('Unscheduled','待安排') : days[day].toLocaleDateString(undefined,{dateStyle:'full'})}</Text>
        <Action label={copy('Unscheduled','待安排')} selected={day===7} onPress={()=>setDay(7)}/>
        <Action label={copy('Browse recipes','浏览食谱')} selected onPress={()=>tabNavigation.navigate('Discover')}/></View>
      <ScrollView contentContainerStyle={{gap:12}}>
        {!list.length && <View style={desk.panel}><Text style={desk.text}>{copy('No meals here yet. Open a recipe and choose Schedule to plan a meal.','暂无餐食。打开食谱，选择安排时间即可添加。')}</Text></View>}
        {list.map(item=><View key={item.addedAt+item.recipe.id} style={[desk.panel,desk.row]}>
          <Text style={desk.text}>{item.scheduledFor ? new Date(item.scheduledFor).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : '—'}</Text>
          <TouchableOpacity style={{flex:1}} onPress={()=>handleRecipePress(item.recipe)}><Text style={desk.text}>{item.recipe.title}</Text></TouchableOpacity>
          <Action label={copy('Cook','开始烹饪')} onPress={()=>handlePlayPress(item.recipe)}/>
          <Action label={copy('Remove','移除')} onPress={()=>removeFromQueueById(item.recipe.id,item.addedAt)}/>
        </View>)}
      </ScrollView>
    </View></View>
  }

  return (
    <BlurScreenWrapper title={t('navigation.tabs.queue')}>
      {/* Top indicator - shows when pulling down in Upcoming view (only if there are past items) */}
      {viewMode === 'upcoming' && !isTransitioning && canSwitchToPast && (
        <Animated.View style={[styles.topIndicator, { top: headerHeight + Spacing.md }, topIndicatorStyle]}>
          <BlurView intensity={60} tint="light" style={styles.indicatorBlur}>
            <View style={styles.indicatorContent}>
              <Text style={styles.indicatorText}>{t('queue.past')}</Text>
            </View>
          </BlurView>
        </Animated.View>
      )}

      {/* Bottom indicator - shows when pulling up in Past view */}
      {viewMode === 'past' && !isTransitioning && (
        <Animated.View style={[styles.bottomIndicator, { bottom: tabBarHeight + Spacing.md }, bottomIndicatorStyle]}>
          <BlurView intensity={60} tint="light" style={styles.indicatorBlur}>
            <View style={styles.indicatorContent}>
              <Text style={styles.indicatorText}>{t('queue.upcoming')}</Text>
            </View>
          </BlurView>
        </Animated.View>
      )}

      <Animated.FlatList
        key={viewMode}
        ref={listRef}
        data={displayItems}
        keyExtractor={(item) => `${item.recipe.id}-${item.addedAt}`}
        renderItem={renderItem}
        ListEmptyComponent={renderEmptyState}
        scrollEnabled={true}
        bounces={viewMode === 'past' || canSwitchToPast}
        alwaysBounceVertical={viewMode === 'past' || canSwitchToPast}
        onScroll={scrollHandler}
        onScrollEndDrag={handleScrollEnd}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => closeAllSwipeables()}
        onContentSizeChange={handleContentSizeChange}
        style={listAnimatedStyle}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: headerHeight, paddingBottom: tabBarHeight },
          displayItems.length === 0 && styles.emptyListContent,
        ]}
      />
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  listContent: {
    flexGrow: 1,
  },
  emptyListContent: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  topIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  bottomIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  indicatorBlur: {
    borderRadius: BorderRadius.round,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  indicatorContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
  },
  indicatorText: {
    ...Typography.callout,
    fontWeight: '600',
    color: Colors.text,
  },
  deleteActionContainer: {
    width: 80,
  },
  deleteAction: {
    flex: 1,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowContainer: {
    backgroundColor: Colors.background,
    position: 'relative',
  },
  recipeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  recipeRowPast: {
    opacity: 0.6,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginHorizontal: Spacing.md,
  },
  recipeImage: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    marginRight: Spacing.md,
  },
  recipeInfo: {
    flex: 1,
  },
  addedTime: {
    ...Typography.footnote,
    color: '#8E8E93',
    marginBottom: Spacing.xs,
  },
  recipeTitle: {
    ...Typography.body,
    fontWeight: '500',
    color: Colors.text,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5E5EA',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.round,
    gap: 4,
  },
  playButtonText: {
    ...Typography.footnote,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  playIcon: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftColor: Colors.text,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  ellipsisButton: {
    padding: Spacing.xs,
  },
  ellipsisText: {
    fontSize: 18,
    color: '#CFCFCF',
    letterSpacing: 2,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    marginTop: -Spacing.xl * 2,
  },
  emptyEmojiLarge: {
    fontSize: 56,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    ...Typography.callout,
    color: '#AEAEB2',
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  discoverButton: {
    backgroundColor: Colors.text,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.round,
  },
  discoverButtonText: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.surface,
  },
});
