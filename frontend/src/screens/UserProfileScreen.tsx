import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Image,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SymbolView } from 'expo-symbols';
import {
  UserCircle,
  Leaf,
  SignOut,
  CaretRight,
  Globe,
  Heart,
  ClockCounterClockwise,
  ChartBar,
  ShieldCheck,
  type IconProps,
} from 'phosphor-react-native';
import { getAuthTokenAsync, getUserId, clearSession, consumeNeedsProfileRefresh } from '../services/session';
import { useTranslation } from 'react-i18next';
import { DEV_MODE } from '../config/devMode';
import { BlurScreenWrapper, useBlurHeaderHeight } from '../components/BlurScreenWrapper';
import { useBlurTabBarHeight } from '../navigation/BlurTabBar';
import { LanguageSelector } from '../components/LanguageSelector';
import { useLanguage } from '../context/LanguageContext';
import { ConfirmationBottomSheet } from '../components/ConfirmationBottomSheet';
import { Colors, Spacing, Typography } from '../constants';
import type { RootStackParamList } from '../types';
import { fetchProfileFromBackend, type ProfileData } from '../services/profileService';

const devModeAvatar = require('../../assets/avatar.jpeg');

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type PhosphorIcon = React.ComponentType<IconProps>;

// Skeleton component
function Skeleton({ width, height, borderRadius = 4, style }: {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: object;
}) {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(animatedValue, { toValue: 0, duration: 1000, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [animatedValue]);

  const opacity = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[{ width, height, borderRadius, backgroundColor: '#E5E5EA', opacity }, style]}
    />
  );
}

// Profile Header Skeleton
function ProfileSkeleton() {
  return (
    <>
      <View style={styles.profileHeader}>
        <Skeleton width={80} height={80} borderRadius={40} />
        <View style={styles.profileInfo}>
          <Skeleton width={120} height={24} borderRadius={6} />
          <Skeleton width={180} height={16} borderRadius={4} style={{ marginTop: 6 }} />
        </View>
        <Skeleton width={16} height={16} borderRadius={4} />
      </View>
      <View style={styles.section}>
        <Skeleton width={80} height={18} borderRadius={4} style={{ marginLeft: Spacing.md, marginBottom: Spacing.sm }} />
        {[1, 2, 3].map((i) => (
          <View key={i} style={styles.itemContent}>
            <Skeleton width={28} height={28} borderRadius={6} />
            <Skeleton width={150} height={18} borderRadius={4} style={{ marginLeft: Spacing.sm }} />
          </View>
        ))}
      </View>
    </>
  );
}

// Menu Item Component (Settings style)
interface MenuItemProps {
  icon: PhosphorIcon;
  sfSymbol: string;
  title: string;
  subtitle?: string;
  isLast?: boolean;
  isDestructive?: boolean;
  onPress?: () => void;
}

function MenuItem({ icon: Icon, sfSymbol, title, subtitle, isLast, isDestructive, onPress }: MenuItemProps) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.itemContent}>
        <View style={styles.iconContainer}>
          {Platform.OS === 'ios' ? (
            <SymbolView name={sfSymbol as any} size={20} tintColor={isDestructive ? '#FF3B30' : Colors.textSecondary} />
          ) : (
            <Icon size={20} color={isDestructive ? '#FF3B30' : Colors.textSecondary} />
          )}
        </View>
        <View style={styles.menuTextContainer}>
          <Text style={[styles.menuTitle, isDestructive && styles.destructiveText]}>{title}</Text>
          {subtitle && <Text style={styles.menuSubtitle}>{subtitle}</Text>}
        </View>
        {Platform.OS === 'ios' ? (
          <SymbolView name="chevron.right" size={14} tintColor="#C7C7CC" />
        ) : (
          <CaretRight size={16} color="#C7C7CC" weight="bold" />
        )}
      </View>
      {!isLast && <View style={styles.divider} />}
    </TouchableOpacity>
  );
}

// Section Component
function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {title && <Text style={styles.sectionTitle}>{title}</Text>}
      {children}
    </View>
  );
}

export function UserProfileScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp>();
  const headerHeight = useBlurHeaderHeight();
  const tabBarHeight = useBlurTabBarHeight();
  const insets = useSafeAreaInsets();
  const { currentLanguage, supportedLanguages } = useLanguage();
  const [showLanguageSelector, setShowLanguageSelector] = useState(false);

  const currentLanguageName = supportedLanguages.find(l => l.code === currentLanguage)?.nativeName || currentLanguage;

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData>(() => ({
    name: '',
    email: '',
    status: '',
    heightCm: 0,
    weightKg: 0,
    isLoggedIn: false,
    isNewUser: false,
    isAdmin: false,
    preferences: [],
    stats: [],
  }));
  const [isSignOutSheetVisible, setIsSignOutSheetVisible] = useState(false);
  const isLoadingRef = useRef(false);

  const loadProfile = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    setLoading(true);

    const token = await getAuthTokenAsync();
    if (!token) {
      if (DEV_MODE) {
        setProfile({
          name: 'Marlin',
          email: 'demo@example.com',
          heightCm: 175,
          weightKg: 70,
          status: 'profile.synced',
          isLoggedIn: true,
          isNewUser: false,
          isAdmin: false,
          localAvatar: devModeAvatar,
          preferences: [],
          stats: [],
        });
        setLoading(false);
        isLoadingRef.current = false;
        return;
      }
      setProfile({
        name: 'profile.guest',
        email: 'profile.signInPrompt',
        heightCm: 0,
        weightKg: 0,
        status: 'profile.notSignedIn',
        isLoggedIn: false,
        isNewUser: false,
        preferences: [],
        stats: [],
      });
      setLoading(false);
      isLoadingRef.current = false;
      return;
    }

    try {
      const backendProfile = await fetchProfileFromBackend(getUserId(), token);
      setProfile({
        ...backendProfile,
        isLoggedIn: true,
        picture: backendProfile.picture ?? undefined,
      });
      if (backendProfile.isNewUser) {
        navigation.navigate('UserRegistration', {
          profile: { name: backendProfile.name ?? undefined, email: backendProfile.email ?? undefined },
        });
      }
    } catch (error) {
      console.error('[UserProfile] fetchProfileFromBackend failed', error);
      setProfile({
        name: 'profile.guest',
        email: 'profile.signInPrompt',
        heightCm: 0,
        weightKg: 0,
        status: 'profile.fetchError',
        isLoggedIn: false,
        isNewUser: false,
        preferences: [],
        stats: [],
      });
    } finally {
      setLoading(false);
      isLoadingRef.current = false;
    }
  }, [navigation]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  useFocusEffect(
    useCallback(() => {
      if (consumeNeedsProfileRefresh()) loadProfile();
    }, [loadProfile])
  );

  const handleSignOutPress = useCallback(() => setIsSignOutSheetVisible(true), []);

  const handleConfirmSignOut = useCallback(async () => {
    setIsSignOutSheetVisible(false);
    try {
      await AsyncStorage.multiRemove(['mealPlan.queue', 'mealPlan.scheduledDeletes']);
      clearSession();
      navigation.reset({ index: 0, routes: [{ name: 'GoogleLogin' }] });
    } catch (err) {
      console.error('登出失败:', err);
    }
  }, [navigation]);

  const handleCancelSignOut = useCallback(() => setIsSignOutSheetVisible(false), []);

  return (
    <>
      <BlurScreenWrapper title={t('navigation.tabs.profile')}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: headerHeight, paddingBottom: tabBarHeight + insets.bottom },
          ]}
        >
          {loading ? (
            <ProfileSkeleton />
          ) : (
            <>
              {/* Profile Header */}
              <View style={styles.profileHeader}>
                <View style={styles.avatarContainer}>
                  {profile.localAvatar ? (
                    <Image source={profile.localAvatar} style={styles.avatar} />
                  ) : profile.picture ? (
                    <Image source={{ uri: profile.picture }} style={styles.avatar} />
                  ) : Platform.OS === 'ios' ? (
                    <SymbolView name="person.crop.circle.fill" size={64} tintColor={profile.isLoggedIn ? "#3C3C43" : "#AEAEB2"} />
                  ) : (
                    <UserCircle size={64} color={profile.isLoggedIn ? "#3C3C43" : "#AEAEB2"} weight="fill" />
                  )}
                </View>
                <View style={styles.profileInfo}>
                  <Text style={styles.profileName}>
                    {profile.isLoggedIn ? profile.name : t('profile.guest')}
                  </Text>
                  <Text style={styles.profileEmail}>
                    {profile.isLoggedIn ? profile.email : t('profile.signInPrompt')}
                  </Text>
                </View>
              </View>

              {/* Activity Section - Only for logged in users */}
              {profile.isLoggedIn && (
                <Section title={t('profile.sections.activity')}>
                  <MenuItem
                    icon={Heart}
                    sfSymbol="heart"
                    title={t('profile.quickCards.favorites')}
                    onPress={() => navigation.navigate('Favorites')}
                  />
                  <MenuItem
                    icon={ClockCounterClockwise}
                    sfSymbol="clock.arrow.circlepath"
                    title={t('profile.quickCards.history')}
                    onPress={() => navigation.navigate('BrowsingHistory')}
                  />
                  <MenuItem
                    icon={ChartBar}
                    sfSymbol="chart.bar"
                    title={t('profile.quickCards.statistic')}
                    onPress={() => navigation.navigate('MonthlyStats')}
                    isLast
                  />
                </Section>
              )}

              {/* Settings Section */}
              <Section title={t('profile.sections.settings')}>
                {profile.isLoggedIn && (
                  <MenuItem
                    icon={Leaf}
                    sfSymbol="leaf"
                    title={t('profile.dietary.title')}
                    onPress={() => navigation.navigate('DietaryPreferences')}
                  />
                )}
                <MenuItem
                  icon={Globe}
                  sfSymbol="globe"
                  title={`${t('settings.language')}: ${currentLanguageName}`}
                  onPress={() => setShowLanguageSelector(true)}
                  isLast
                />
              </Section>

              {/* Admin Section - Only for admin users */}
              {profile.isLoggedIn && profile.isAdmin && (
                <Section title={t('profile.admin.title')}>
                  <MenuItem
                    icon={ShieldCheck}
                    sfSymbol="shield.checkered"
                    title={t('profile.admin.recipeRecommendation')}
                    onPress={() => navigation.navigate('AdminRecipeRecommendations')}
                    isLast
                  />
                </Section>
              )}

              {/* Account Section - Sign Out */}
              {profile.isLoggedIn && (
                <Section title={t('profile.sections.account')}>
                  <MenuItem
                    icon={SignOut}
                    sfSymbol="rectangle.portrait.and.arrow.right"
                    title={t('profile.actions.signOutAllDevices')}
                    onPress={handleSignOutPress}
                    isDestructive
                    isLast
                  />
                </Section>
              )}
            </>
          )}
        </ScrollView>
      </BlurScreenWrapper>

      <LanguageSelector
        visible={showLanguageSelector}
        onClose={() => setShowLanguageSelector(false)}
      />

      <ConfirmationBottomSheet
        isVisible={isSignOutSheetVisible}
        title={t('profile.signOutConfirm.title')}
        subtitle={t('profile.signOutConfirm.message')}
        confirmButtonText={t('profile.signOutConfirm.confirm')}
        cancelButtonText={t('profile.signOutConfirm.cancel')}
        onClose={handleCancelSignOut}
        onConfirm={handleConfirmSignOut}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrollContent: {},
  // Profile Header
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.background,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ECECEF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  profileInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  profileName: {
    ...Typography.title1,
    color: Colors.text,
  },
  profileEmail: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  // Section
  section: {
    marginTop: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.footnote,
    color: '#8E8E93',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  // Menu Item
  menuItem: {
    backgroundColor: Colors.background,
  },
  itemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  iconContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    ...Typography.callout,
    fontWeight: '400',
    color: Colors.text,
  },
  menuSubtitle: {
    ...Typography.footnote,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  destructiveText: {
    color: '#FF3B30',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginHorizontal: Spacing.md,
  },
});
