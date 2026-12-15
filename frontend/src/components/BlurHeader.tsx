import React from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import type { ColorValue } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { easeGradient } from 'react-native-easing-gradient';
import type { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { Colors } from '../constants';

const HEADER_HEIGHT = 44;
const GRADIENT_EXTRA = 25;

export function BlurHeader({ navigation, options, back }: NativeStackHeaderProps) {
  const insets = useSafeAreaInsets();
  const totalHeight = HEADER_HEIGHT + insets.top;
  const blurHeight = totalHeight + GRADIENT_EXTRA;

  // 遮罩渐变：黑色=显示，透明=隐藏（从上到下，底部淡出）
  const { colors, locations } = easeGradient({
    colorStops: {
      0: { color: 'rgba(0,0,0,0.99)' },
      0.5: { color: 'black' },
      1: { color: 'transparent' },
    },
  });

  // expo-linear-gradient 的 typings 會要求 colors/locations 至少 2 個元素的 tuple
  const maskColors = (
    colors.length >= 2 ? colors : ['black', 'transparent']
  ) as unknown as readonly [ColorValue, ColorValue, ...ColorValue[]];
  const maskLocations = (
    locations.length >= 2 ? locations : [0, 1]
  ) as unknown as readonly [number, number, ...number[]];

  const title = typeof options.title === 'string' ? options.title : options.headerTitle?.toString() || '';

  return (
    <View style={{ height: totalHeight }}>
      {/* Progressive blur background - extends beyond header */}
      <View style={[styles.blurWrapper, { height: blurHeight }]}>
        <MaskedView
          maskElement={
            <LinearGradient
              locations={maskLocations}
              colors={maskColors}
              style={StyleSheet.absoluteFill}
            />
          }
          style={StyleSheet.absoluteFill}
        >
          {/* 背景渐变层 */}
          <LinearGradient
            colors={['rgba(242,242,247,1)', 'rgba(242,242,247,0.2)'] as const}
            style={StyleSheet.absoluteFill}
          />
          {/* 模糊层 */}
          <BlurView
            intensity={15}
            tint={Platform.OS === 'ios' ? 'systemChromeMaterialLight' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </MaskedView>
      </View>

      {/* Header content */}
      <View style={[styles.headerContent, { marginTop: insets.top, height: HEADER_HEIGHT }]}>
        {back ? (
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <ChevronLeft size={28} color={Colors.primary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backButton} />
        )}
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <View style={styles.backButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  blurWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    zIndex: 2,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'center',
  },
});
