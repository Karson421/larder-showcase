import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  useImperativeHandle,
  forwardRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { SymbolView } from 'expo-symbols';
import { X, Play, ArrowCounterClockwise, Hand, Sun } from 'phosphor-react-native';
import { deactivateKeepAwake, activateKeepAwake } from 'expo-keep-awake';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCameraPermissions } from 'expo-camera';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import type { RootStackParamList } from '../types';
import { GestureRecognitionService } from '../services/gestureRecognition/GestureRecognitionService';
import { GestureType } from '../services/gestureRecognition/types';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

const CARD_GAP = Spacing.lg;
const CARD_BG_UNFOCUSED = '#E5E5EA';
const CARD_BG_FOCUSED = '#3A3A3C';
const TEXT_COLOR_UNFOCUSED = '#8E8E93';
const TEXT_COLOR_FOCUSED = '#FFFFFF';
const GESTURE_GUIDE_COUNT_KEY = 'stepPlayback.gestureGuideShownCount';
const GESTURE_GUIDE_HIDE_KEY = 'stepPlayback.gestureGuideHide';
const STEP_PROGRESS_KEY_PREFIX = 'stepPlayback.progress.';

// Parse time duration from step text (e.g., "5 minutes", "10 mins", "2-3 min")
function parseTimeFromStep(step: string): number | null {
  // Match patterns like "5 minutes", "10 mins", "2 min", "30 seconds", "1 hour"
  const patterns = [
    /(\d+)\s*-\s*\d+\s*(?:minutes?|mins?)/i,  // "2-3 minutes" -> use first number
    /(\d+)\s*(?:minutes?|mins?)/i,             // "5 minutes", "10 mins"
    /(\d+)\s*(?:hours?|hrs?)/i,                // "1 hour"
    /(\d+)\s*(?:seconds?|secs?)/i,             // "30 seconds"
  ];

  for (const pattern of patterns) {
    const match = step.match(pattern);
    if (match) {
      const value = parseInt(match[1], 10);
      if (pattern.source.includes('hour')) {
        return value * 60; // Convert hours to minutes
      } else if (pattern.source.includes('second')) {
        return Math.ceil(value / 60); // Convert seconds to minutes (min 1)
      }
      return value; // Already in minutes
    }
  }
  return null;
}

// Format seconds to MM:SS (always two digits for both)
function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

interface TimerWidgetHandle {
  startOrResume: () => void;
  reset: () => void;
}

interface TimerWidgetProps {
  minutes: number;
}

const TimerWidget = forwardRef<TimerWidgetHandle, TimerWidgetProps>(({ minutes }, ref) => {
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(minutes * 60);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setHasStarted(false);
    setIsRunning(false);
    setTimeLeft(minutes * 60);
  }, [minutes]);

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            if (intervalRef.current) clearInterval(intervalRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  useImperativeHandle(
    ref,
    () => ({
      startOrResume: () => {
        setHasStarted(true);
        setIsRunning(true);
      },
      reset: () => {
        setHasStarted(false);
        setIsRunning(false);
        setTimeLeft(minutes * 60);
      },
    }),
    [minutes],
  );

  const handlePress = () => {
    if (!hasStarted) {
      // First press: start timer
      setHasStarted(true);
      setIsRunning(true);
    } else {
      // Subsequent press: restart timer
      setTimeLeft(minutes * 60);
      setIsRunning(true);
    }
  };

  return (
    <TouchableOpacity
      style={styles.timerWidget}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {Platform.OS === 'ios' ? (
        <SymbolView
          name={hasStarted ? 'arrow.counterclockwise' : 'play.fill'}
          size={14}
          tintColor={Colors.surface}
        />
      ) : (
        hasStarted ? (
          <ArrowCounterClockwise size={14} color={Colors.surface} weight="bold" />
        ) : (
          <Play size={14} color={Colors.surface} weight="fill" />
        )
      )}
      <Text style={styles.timerText}>
        {formatTime(hasStarted ? timeLeft : minutes * 60)}
      </Text>
    </TouchableOpacity>
  );
});

interface StepCardProps {
  step: string;
  isFocused: boolean;
  rotation: number;
  onPress: () => void;
  onLayout: (y: number, height: number) => void;
  timerRef?: React.Ref<TimerWidgetHandle>;
}

function StepCard({
  step,
  isFocused,
  rotation,
  onPress,
  onLayout,
  timerRef,
}: StepCardProps) {
  const rotationValue = useSharedValue(rotation);
  const timerMinutes = parseTimeFromStep(step);

  useEffect(() => {
    rotationValue.value = withTiming(rotation, { duration: 300 });
  }, [rotation]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotationValue.value}deg` }],
  }));

  return (
    <AnimatedTouchable
      activeOpacity={0.8}
      onPress={onPress}
      onLayout={(e) => onLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
      style={[
        styles.stepCard,
        animatedCardStyle,
        { backgroundColor: isFocused ? CARD_BG_FOCUSED : CARD_BG_UNFOCUSED },
      ]}
    >
      <Text style={[styles.stepText, { color: isFocused ? TEXT_COLOR_FOCUSED : TEXT_COLOR_UNFOCUSED }]}>{step}</Text>
      {isFocused && timerMinutes !== null && (
        <TimerWidget minutes={timerMinutes} ref={timerRef} />
      )}
      <View style={styles.cardInnerBorder} pointerEvents="none" />
    </AnimatedTouchable>
  );
}

type PlaybackRouteProp = RouteProp<RootStackParamList, 'StepPlayback'>;

export function StepPlaybackScreen() {
  const navigation = useNavigation();
  const route = useRoute<PlaybackRouteProp>();
  const { recipe } = route.params;
  const totalSteps = recipe.steps.length;
  const [currentStep, setCurrentStep] = useState(0);
  // 使用 ref 保存最新的 currentStep，避免闭包问题
  const currentStepRef = useRef(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const cardPositions = useRef<{ y: number; height: number }[]>([]);
  const [cardHeights, setCardHeights] = useState<number[]>([]);
  const [scrollViewHeight, setScrollViewHeight] = useState(0);
  const headerHeight = useBlurHeaderHeight();
  const insets = useSafeAreaInsets();

  // 手势识别相关状态
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  // WebView 方案不再需要 cameraRef，WebView 内部处理相机
  const gestureServiceRef = useRef<GestureRecognitionService | null>(null);
  const [gestureServiceInstance, setGestureServiceInstance] =
    useState<GestureRecognitionService | null>(null);
  const timerWidgetRef = useRef<TimerWidgetHandle | null>(null);
  const [isGestureInitialized, setIsGestureInitialized] = useState(false);
  const [showGestureGuide, setShowGestureGuide] = useState(false);
  const [showGuideOptOut, setShowGuideOptOut] = useState(false);
  const [keepAwakeEnabled, setKeepAwakeEnabled] = useState(true); // Default on for cooking
  const contentTopPadding = headerHeight + Spacing.md;
  const defaultBottomPadding = insets.bottom + Spacing.xl;
  const contentBottomPadding = useMemo(() => {
    if (!scrollViewHeight || totalSteps < 2) return defaultBottomPadding;

    const prevHeight = cardHeights[totalSteps - 2];
    const currentHeight = cardHeights[totalSteps - 1];
    if (prevHeight == null || currentHeight == null) return defaultBottomPadding;

    // Ensure there is enough tail space for the last steps to align like earlier ones
    const needed = scrollViewHeight - contentTopPadding - prevHeight - currentHeight - CARD_GAP;
    return Math.max(defaultBottomPadding, needed);
  }, [cardHeights, contentTopPadding, defaultBottomPadding, scrollViewHeight, totalSteps]);

  const progress = (currentStep + 1) / totalSteps;

  // Generate random rotations for each card (-2 to +2 degrees)
  const generateRandomRotation = () => (Math.random() - 0.5) * 4;
  const [cardRotations, setCardRotations] = useState(() =>
    recipe.steps.map(() => generateRandomRotation())
  );
  const progressStorageKey = `${STEP_PROGRESS_KEY_PREFIX}${recipe.id}`;
  const progressHydratedRef = useRef(false);

  // Restore the last step this recipe was left on.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(progressStorageKey)
      .then((stored) => {
        if (cancelled) return;
        const saved = stored ? Number.parseInt(stored, 10) : 0;
        if (Number.isInteger(saved) && saved > 0 && saved < totalSteps) {
          setCurrentStep(saved);
          currentStepRef.current = saved;
        }
      })
      .catch(() => {
        // Ignore storage errors; start from step 1.
      })
      .finally(() => {
        if (!cancelled) progressHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [progressStorageKey, totalSteps]);

  // Save progress whenever the focused step changes.
  useEffect(() => {
    if (!progressHydratedRef.current) return;
    AsyncStorage.setItem(progressStorageKey, String(currentStep)).catch(() => {
      // Ignore storage errors; progress still works in memory.
    });
  }, [currentStep, progressStorageKey]);

  // Only update rotation for the newly focused card
  useEffect(() => {
    setCardRotations((prev) => {
      const next = [...prev];
      next[currentStep] = generateRandomRotation();
      return next;
    });
    // 同步更新 ref，确保手势回调能获取到最新的 currentStep
    currentStepRef.current = currentStep;
  }, [currentStep]);

  const handleCardLayout = (index: number, y: number, height: number) => {
    cardPositions.current[index] = { y, height };
    setCardHeights((prev) => {
      if (prev[index] === height) return prev;
      const next = [...prev];
      next[index] = height;
      return next;
    });
  };

  const focusStep = (index: number) => {
    if (index < 0 || index >= totalSteps) return;
    setCurrentStep(index);
    currentStepRef.current = index; // 同步更新 ref

    // Wait for the next frame so layout values are ready before scrolling
    requestAnimationFrame(() => {
      if (index === 0) {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }

      const prevCard = cardPositions.current[index - 1];
      if (prevCard) {
        // Keep the previous card just under the header and the focused card second
        const targetY = Math.max(0, prevCard.y - contentTopPadding);
        scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
      }
    });
  };

  const handleCardPress = (index: number) => {
    // Clicking a card focuses the next one
    if (index === currentStep && index < totalSteps - 1) {
      focusStep(index + 1);
    } else {
      focusStep(index);
    }
  };

  // Desktop keyboard shortcuts: arrows move between steps, Esc exits.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault();
        if (currentStepRef.current < totalSteps - 1) focusStep(currentStepRef.current + 1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault();
        if (currentStepRef.current > 0) focusStep(currentStepRef.current - 1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        navigation.goBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigation, totalSteps]);

  // 初始化手势识别服务（WebView + MediaPipe 方案）
  useEffect(() => {
    if (!gestureEnabled || !permission?.granted) {
      return;
    }

    const initGestureRecognition = async () => {
      try {
        const service = new GestureRecognitionService();
        gestureServiceRef.current = service;
        setGestureServiceInstance(service);

        // 设置手势回调
        service.setOnGestureDetected((gesture: GestureType) => {
          handleGesture(gesture);
        });

        service.setOnError((error: string) => {
          console.error('[StepPlayback] 手势识别服务错误:', error);
          Alert.alert(
            '手势识别错误',
            `手势识别功能遇到问题：${error}\n\n建议关闭手势功能或检查网络连接。`,
            [{ text: '确定', onPress: () => setGestureEnabled(false) }]
          );
        });

        // 初始化服务（不再需要 cameraRef，WebView 内部处理相机）
        const success = await service.initialize();
        if (gestureServiceRef.current !== service) return;
        if (success) {
          setIsGestureInitialized(true);
          console.log('[StepPlayback] 手势识别已启动（WebView + MediaPipe）');

        } else {
          Alert.alert(
            'Gesture Control Unavailable',
            'Unable to initialize gesture recognition.\n\nThis may be due to:\n• Network connection issues\n• Camera permission not granted\n\nYou can still use touch controls to navigate.',
            [{ text: 'OK', onPress: () => setGestureEnabled(false) }]
          );
          setGestureServiceInstance(null);
          gestureServiceRef.current = null;
        }
      } catch {
        setGestureEnabled(false);
      }
    };

    initGestureRecognition();

    // 清理函数
    return () => {
      if (gestureServiceRef.current) {
        gestureServiceRef.current.cleanup();
        gestureServiceRef.current = null;
        setIsGestureInitialized(false);
        setGestureServiceInstance(null);
      }
    };
  }, [gestureEnabled, permission?.granted]);

  // Gesture guide is hidden by default - users can tap info icon to show it
  useEffect(() => {
    setShowGestureGuide(false);
    setShowGuideOptOut(true);
  }, []);

  // Keep screen awake while cooking
  useEffect(() => {
    if (keepAwakeEnabled) {
      activateKeepAwake('cooking');
    } else {
      deactivateKeepAwake('cooking');
    }
    return () => {
      deactivateKeepAwake('cooking');
    };
  }, [keepAwakeEnabled]);

  // 处理手势识别结果
  const handleGesture = (gesture: GestureType) => {
    // 使用 ref 获取最新的 currentStep，避免闭包问题
    const step = currentStepRef.current;
    switch (gesture) {
      case 'index_only':
        // 只伸出食指 → 下一步
        if (step < totalSteps - 1) {
          focusStep(step + 1);
        }
        break;
      case 'index_middle':
        // 伸出食指和中指 → 上一步
        if (step > 0) {
          focusStep(step - 1);
        }
        break;
      case 'fist':
        // 握拳 → 开始计时
        timerWidgetRef.current?.startOrResume();
        break;
      case 'open_palm':
        // 手掌张开 → 重置计时
        timerWidgetRef.current?.reset();
        break;
      default:
        // 其他手势不处理
        break;
    }
  };

  // 切换手势识别
  const toggleGestureRecognition = async () => {
    if (!gestureEnabled) {
      // 开启手势识别
      if (!permission?.granted) {
        const result = await requestPermission();
        if (!result.granted) {
          Alert.alert('需要相机权限', '请允许访问相机以使用手势识别功能');
          return;
        }
      }
      setGestureEnabled(true);
    } else {
      // 关闭手势识别
      if (gestureServiceRef.current) {
        gestureServiceRef.current.pause();
      }
      setGestureEnabled(false);
    }
  };

  const headerLeft = (
    <View style={styles.headerLeftContainer}>
      <TouchableOpacity onPress={() => navigation.goBack()}>
        {Platform.OS === 'ios' ? (
          <SymbolView name="xmark" size={20} tintColor={Colors.text} />
        ) : (
          <X size={20} color={Colors.text} weight="bold" />
        )}
      </TouchableOpacity>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {recipe.title}
      </Text>
      <Text accessibilityLabel={`Step ${currentStep + 1} of ${totalSteps}`} style={styles.stepCounter}>
        {currentStep + 1} / {totalSteps}
      </Text>
    </View>
  );

  const ringSize = 22;
  const strokeWidth = 3;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const animatedProgress = useSharedValue(progress);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, { duration: 300 });
  }, [progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value),
  }));

  const headerRight = (
    <View style={styles.headerRightContainer}>
      {Platform.OS === 'web' && (
        <>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Previous step"
            disabled={currentStep <= 0}
            onPress={() => focusStep(currentStep - 1)}
            style={{paddingHorizontal: 8, opacity: currentStep <= 0 ? 0.3 : 1}}
          >
            <Text style={styles.stepNavButton}>‹</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Next step"
            disabled={currentStep >= totalSteps - 1}
            onPress={() => focusStep(currentStep + 1)}
            style={{paddingHorizontal: 8, opacity: currentStep >= totalSteps - 1 ? 0.3 : 1}}
          >
            <Text style={styles.stepNavButton}>›</Text>
          </TouchableOpacity>
        </>
      )}
      {/* Gesture recognition toggle */}
      <TouchableOpacity onPress={toggleGestureRecognition} activeOpacity={0.7}>
        {Platform.OS === 'ios' ? (
          <SymbolView
            name="hand.raised.fill"
            size={22}
            tintColor={gestureEnabled ? Colors.text : Colors.border}
          />
        ) : (
          <Hand
            size={22}
            color={gestureEnabled ? Colors.text : Colors.border}
            weight="fill"
          />
        )}
      </TouchableOpacity>
      {/* Always-on display toggle */}
      <TouchableOpacity
        onPress={() => setKeepAwakeEnabled(!keepAwakeEnabled)}
        activeOpacity={0.7}
      >
        {Platform.OS === 'ios' ? (
          <SymbolView
            name="sun.max.fill"
            size={22}
            tintColor={keepAwakeEnabled ? Colors.text : Colors.border}
          />
        ) : (
          <Sun
            size={22}
            color={keepAwakeEnabled ? Colors.text : Colors.border}
            weight="fill"
          />
        )}
      </TouchableOpacity>

      {/* Progress ring */}
      <TouchableOpacity
        style={styles.progressRingContainer}
        onPress={() => focusStep(currentStep + 1)}
        activeOpacity={0.7}
      >
        <Svg width={ringSize} height={ringSize}>
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            stroke={Colors.border}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <AnimatedCircle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            stroke={Colors.text}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            animatedProps={animatedProps}
            strokeLinecap="round"
            rotation={-90}
            origin={`${ringSize / 2}, ${ringSize / 2}`}
          />
        </Svg>
      </TouchableOpacity>
    </View>
  );

  return (
    <BlurScreenWrapper
      headerLeft={headerLeft}
      headerRight={headerRight}
    >
      {showGestureGuide && (
        <View style={styles.guideOverlay} pointerEvents="auto">
          <View style={styles.guideCard}>
            <View style={styles.guideHeader}>
              {Platform.OS === 'ios' ? (
                <SymbolView
                  name="hand.raised.fill"
                  size={22}
                  tintColor={Colors.text}
                />
              ) : (
                <Hand size={22} color={Colors.text} weight="fill" />
              )}
              <Text style={styles.guideTitle}>Gesture Guide</Text>
            </View>
            <Text style={styles.guideSubtitle}>
              The hand icon in the top-right toggles gesture control.
            </Text>
            <View style={styles.guideList}>
              <View style={styles.guideRow}>
                <Text style={styles.guideIcon}>☝️</Text>
                <Text style={styles.guideItem}>Index only: Next step</Text>
              </View>
              <View style={styles.guideRow}>
                <Text style={styles.guideIcon}>✌️</Text>
                <Text style={styles.guideItem}>Index + middle: Previous step</Text>
              </View>
              <View style={styles.guideRow}>
                <Text style={styles.guideIcon}>✊</Text>
                <Text style={styles.guideItem}>Fist: Start timer</Text>
              </View>
              <View style={styles.guideRow}>
                <Text style={styles.guideIcon}>🖐️</Text>
                <Text style={styles.guideItem}>Open palm: Reset timer</Text>
              </View>
              <Text style={styles.guideNote}>
                Hold your hand steady. Lower it before repeating the same gesture.
              </Text>
              <Text style={styles.guideNote}>
                Tap the info icon next to the hand toggle to open this guide anytime.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.guideButton}
              onPress={async () => {
                setShowGestureGuide(false);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.guideButtonText}>Got it</Text>
            </TouchableOpacity>
            {showGuideOptOut && (
              <TouchableOpacity
                style={styles.guideSecondaryButton}
                onPress={async () => {
                  setShowGestureGuide(false);
                  try {
                    await AsyncStorage.setItem(GESTURE_GUIDE_HIDE_KEY, '1');
                  } catch {
                    // ignore
                  }
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.guideSecondaryText}>Don’t show again</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
      {/* 隐藏的 WebView（用于手势识别，WebView 内部处理相机） */}
      {gestureEnabled &&
        permission?.granted &&
        gestureServiceInstance &&
        gestureServiceInstance.getWebViewComponent()}

      <ScrollView
        ref={scrollViewRef}
        style={styles.container}
        onLayout={(e) => setScrollViewHeight(e.nativeEvent.layout.height)}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: contentTopPadding, paddingBottom: contentBottomPadding }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {recipe.steps.map((step, index) => (
          <StepCard
            key={index}
            step={step}
            isFocused={index === currentStep}
            rotation={cardRotations[index]}
            onPress={() => handleCardPress(index)}
            onLayout={(y, height) => handleCardLayout(index, y, height)}
            timerRef={index === currentStep ? timerWidgetRef : undefined}
          />
        ))}
      </ScrollView>
    </BlurScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: Spacing.md,
    gap: CARD_GAP,
  },
  headerLeftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  stepCounter: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  stepNavButton: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '600',
    color: Colors.text,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  progressRingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCard: {
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    padding: Spacing.md,
  },
  stepText: {
    fontSize: 18,
    lineHeight: 26,
  },
  cardInnerBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  timerWidget: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.round,
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  timerText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.surface,
    fontVariant: ['tabular-nums'],
  },
  guideOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 30,
  },
  guideCard: {
    width: '85%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  guideTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  guideSubtitle: {
    ...Typography.callout,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  guideList: {
    marginBottom: Spacing.lg,
  },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  guideIcon: {
    width: 28,
    textAlign: 'center',
    marginRight: Spacing.sm,
    fontSize: 18,
  },
  guideItem: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  guideButton: {
    alignSelf: 'center',
    backgroundColor: Colors.text,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.round,
  },
  guideButtonText: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.surface,
  },
  guideSecondaryButton: {
    alignSelf: 'center',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  guideSecondaryText: {
    ...Typography.footnote,
    color: Colors.textSecondary,
  },
  guideNote: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  });
