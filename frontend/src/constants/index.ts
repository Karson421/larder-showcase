export const APP_NAME = 'Larder';

export const Colors = {
  // Semantic colors
  primary: '#007AFF',
  secondary: '#5856D6',
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',

  // Surface colors
  background: '#F2F2F7',
  surface: '#FFFFFF',

  // Text colors
  text: '#000000',
  textSecondary: '#636366',
  border: '#C6C6C8',

  // Accent palette (for icons, badges, etc.)
  pink: '#FF2D55',
  teal: '#5AC8FA',
  purple: '#AF52DE',
  yellow: '#FFCC00',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  round: 999,
} as const;

// Typography scale
export const Typography = {
  // Large titles
  largeTitle: {
    fontSize: 34,
    fontWeight: '700' as const,
  },
  // Section headers
  title1: {
    fontSize: 20,
    fontWeight: '600' as const,
  },
  title2: {
    fontSize: 18,
    fontWeight: '600' as const,
  },
  // Body text
  body: {
    fontSize: 17,
    fontWeight: '400' as const,
  },
  bodyBold: {
    fontSize: 17,
    fontWeight: '600' as const,
  },
  // Secondary/smaller text
  callout: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  subhead: {
    fontSize: 15,
    fontWeight: '400' as const,
  },
  footnote: {
    fontSize: 13,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 13,
    fontWeight: '600' as const,
  },
} as const;

// Shadow presets
export const Shadows = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  textShadow: {
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
} as const;

// Common component sizes
export const ComponentSize = {
  // Icon containers
  iconContainer: 32,
  iconContainerLg: 60,

  // Buttons
  fabSize: 56,

  // List items
  listItemMinHeight: 56,
  thumbnailSm: 54,
  thumbnailMd: 72,

  // Step indicators
  stepIndicatorSm: 28,
  stepIndicatorLg: 60,
} as const;

export * from './dietaryPreferences';
