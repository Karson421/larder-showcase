import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
  Platform,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Colors, Spacing, BorderRadius, Typography } from '../constants';
import type { RootStackParamList } from '../types';
import { loginWithGoogle } from '../services/authService';
import { clearSession, setNeedsDiscoverRefreshOnDailyFirstLogin, setSession } from '../services/session';
import { makeRedirectUri, ResponseType } from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import Constants from 'expo-constants';
import { useCopy } from '../components/KitchenDesktop';

const { width, height } = Dimensions.get('window');
const videoSource = require('../../assets/videos/onboarding.mp4');
const googleLogo = require('../../assets/images/google-logo.png');
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const EXPO_PROXY_PROJECT = '@larder/larder';
const EXPO_PROXY_REDIRECT = `https://auth.expo.io/${EXPO_PROXY_PROJECT}`;

interface UserProfile {
  name?: string;
  email?: string;
  picture?: string;
}

export function GoogleLoginScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const copy = useCopy();
  const googleEnabled = Platform.select({
    ios: GOOGLE_IOS_CLIENT_ID,
    android: GOOGLE_ANDROID_CLIENT_ID,
    default: GOOGLE_WEB_CLIENT_ID,
  });
  const isExpoGo = Constants.appOwnership === 'expo';
  const useProxy = __DEV__ && isExpoGo;

  const player = useVideoPlayer(Platform.OS === 'web' ? null : videoSource, (player) => {
    player.loop = true;
    player.muted = Platform.OS === 'web';
    player.volume = 0.3;
  });

  // Pause video when screen loses focus, resume when focused
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      try {
        const playback = player.play() as unknown as Promise<void> | undefined;
        playback?.catch(() => {});
      } catch {}
      return () => {
        try {
          player.pause();
        } catch {}
      };
    }, [player])
  );

  const redirectUri = useMemo(
    () =>
      makeRedirectUri(
        useProxy
          ? ({
              useProxy: true,
              projectNameForProxy: EXPO_PROXY_PROJECT,
            } as any)
          : ({
              scheme: 'larder',
            } as any)
      ),
    [useProxy]
  );

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: GOOGLE_WEB_CLIENT_ID ?? '',
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    scopes: ['profile', 'email'],
    selectAccount: true,
    responseType: ResponseType.IdToken,
    usePKCE: false,
    redirectUri,
  });

  useEffect(() => {
    if (!response || response.type !== 'success') return;
    const idToken = response.params?.id_token ?? response.authentication?.idToken;
    if (!idToken) {
      const errorMessage =
        typeof response.params?.error === 'string'
          ? response.params.error
          : '無法取得 Google idToken，請稍後再試。';
      Alert.alert('登入失敗', errorMessage);
      return;
    }

    setLoading(true);
    (async () => {
      try {
        const result = await loginWithGoogle(idToken);
        setSession(result.userId, result.token, result.googleIdentifier ?? undefined);
        await setNeedsDiscoverRefreshOnDailyFirstLogin(result.userId);

        // Set profile for display
        setProfile({
          name: result.name ?? undefined,
          email: result.email ?? undefined,
        });

        if (result.isNewUser) {
          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'UserRegistration',
                params: {
                  profile: {
                    name: result.name ?? undefined,
                    email: result.email ?? undefined,
                  },
                },
              },
            ],
          });
        } else {
          navigation.reset({
            index: 0,
            routes: [{ name: 'MainTabs' }],
          });
        }
      } catch (error) {
        Alert.alert('登入失敗', error instanceof Error ? error.message : '請再試一次');
      } finally {
        setLoading(false);
      }
    })();
  }, [response, navigation]);

  const handleLogin = () => {
    if (!request) return;
    if (!GOOGLE_WEB_CLIENT_ID) {
      Alert.alert('設定缺失', '請在 Expo 環境變數裡填寫 EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID。');
      return;
    }
    if (useProxy) {
      (async () => {
        try {
          const authUrl = await request.makeAuthUrlAsync(Google.discovery);
          const authUrlWithProxyRedirect = authUrl.replace(
            /redirect_uri=[^&]*/i,
            `redirect_uri=${encodeURIComponent(EXPO_PROXY_REDIRECT)}`
          );
          const startUrl = `${EXPO_PROXY_REDIRECT}/start?authUrl=${encodeURIComponent(
            authUrlWithProxyRedirect
          )}&returnUrl=${encodeURIComponent(redirectUri)}`;
          await promptAsync({ url: startUrl });
        } catch (error) {
          Alert.alert('登入失敗', error instanceof Error ? error.message : '請再試一次');
        }
      })();
      return;
    }
    promptAsync();
  };

  const handleLogout = useCallback(() => {
    clearSession();
    setProfile(null);
  }, []);

  const handleEnterApp = useCallback(() => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs' }],
    });
  }, [navigation]);

  return (
    <View style={styles.container}>
      {/* Video Background */}
      {Platform.OS === 'web' ? <video autoPlay muted loop playsInline
        src={typeof videoSource === "string" ? videoSource : videoSource.uri}
        style={{position:'absolute',width:'100%',height:'100%',objectFit:'cover'}}/> : <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />}

      {/* Gradient Overlay */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.8)']}
        locations={[0, 0.5, 1]}
        style={styles.overlay}
      />

      {/* Top Header */}
      <View style={[styles.topHeader, { top: insets.top + Spacing.sm }]}>
        {/* Larder Logo */}
        <Text style={styles.logoText}>Larder</Text>

        {googleEnabled && (
<TouchableOpacity
          onPress={handleEnterApp}
          activeOpacity={0.7}
          style={styles.skipButton}
        >
          <Text style={styles.skipButtonText}>{copy('Try sample recipes', '试用示例食谱')}</Text>
        </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      <View style={[styles.content, { paddingBottom: insets.bottom + Spacing.lg }]}>
        {profile ? (
          <View style={styles.profileSection}>
            <BlurView intensity={40} tint="dark" style={styles.profileCard}>
              {profile.picture ? (
                <Image source={{ uri: profile.picture }} style={styles.avatar} />
              ) : null}
              <Text style={styles.profileName}>{profile.name ?? 'Google 用户'}</Text>
              {profile.email ? <Text style={styles.profileEmail}>{profile.email}</Text> : null}
              <View style={styles.profileActions}>
                <TouchableOpacity
                  onPress={handleEnterApp}
                  style={styles.primaryButton}
                  activeOpacity={0.8}
                >
                  <Text style={styles.primaryButtonLabel}>Continue</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleLogout}
                  style={styles.secondaryButton}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryButtonLabel}>Sign out</Text>
                </TouchableOpacity>
              </View>
            </BlurView>
          </View>
        ) : (
          <>
            {googleEnabled ? (
            <TouchableOpacity
              style={[styles.googleButton, (loading || !request) && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading || !request}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={Colors.text} size={20} />
              ) : (
                <Image
                  source={googleLogo}
                  style={styles.googleIcon}
                />
              )}
              <Text style={styles.googleButtonLabel}>Continue with Google</Text>
            </TouchableOpacity>
            ) : (
              <TouchableOpacity accessibilityRole="button" style={styles.googleButton} onPress={handleEnterApp}>
                <Text style={styles.googleButtonLabel}>{copy('Explore the demo →', '进入演示 →')}</Text>
              </TouchableOpacity>
            )}
            <Text style={styles.termsText}>
              {copy(
                'Trying sample recipes? Favorites, plans, groceries and edits are saved only on this device.',
                '试用示例食谱时，收藏、计划、购物清单和修改只保存在本机。'
              )}
            </Text>
            <Text style={styles.termsText}>
              By continuing you agree to our{'\n'}
              <Text style={styles.termsLink}>Privacy Policy</Text> and <Text style={styles.termsLink}>Terms of Use</Text>
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    width,
    height,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topHeader: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 38,
    fontFamily: 'Pacifico_400Regular',
    color: 'white',
  },
  skipButton: {
    padding: 10,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  skipButtonText: {
    ...Typography.subhead,
    color: 'white',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  googleButtonLabel: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  termsText: {
    ...Typography.subhead,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: Spacing.md,
  },
  termsLink: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  profileSection: {
    marginBottom: Spacing.lg,
  },
  profileCard: {
    borderRadius: BorderRadius.lg,
    borderCurve: 'continuous',
    padding: Spacing.lg,
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: Spacing.md,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  profileName: {
    ...Typography.title2,
    color: 'white',
    marginBottom: Spacing.xs,
  },
  profileEmail: {
    ...Typography.body,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: Spacing.lg,
  },
  profileActions: {
    width: '100%',
    gap: Spacing.sm,
  },
  primaryButton: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  secondaryButton: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: BorderRadius.md,
    borderCurve: 'continuous',
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  secondaryButtonLabel: {
    ...Typography.bodyBold,
    color: 'white',
  },
});
