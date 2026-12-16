import React, { useEffect, useState } from 'react';
import {
  Image,
  View,
  Text,
  StyleSheet,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
  type ImageStyle,
} from 'react-native';

interface RecipeImageProps {
  source?: ImageSourcePropType | null;
  style?: StyleProp<ImageStyle>;
  placeholderStyle?: StyleProp<ViewStyle>;
  placeholderLabel?: string;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'center';
}

/**
 * Recipe image that falls back to a same-tone placeholder when there is no image
 * or the remote image fails to load.
 */
export function RecipeImage({
  source,
  style,
  placeholderStyle,
  placeholderLabel,
  resizeMode = 'cover',
}: RecipeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [source]);

  const hasSource = Boolean(source);

  if (!hasSource || failed) {
    return (
      <View style={[styles.placeholder, style as StyleProp<ViewStyle>, placeholderStyle]} accessibilityLabel={placeholderLabel}>
        <Text style={styles.placeholderGlyph}>🍽️</Text>
      </View>
    );
  }

  return <Image source={source ?? undefined} style={style} resizeMode={resizeMode} onError={() => setFailed(true)} />;
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: '#e7eadf',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  placeholderGlyph: {
    fontSize: 34,
    opacity: 0.55,
  },
});
