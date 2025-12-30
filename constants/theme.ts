/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

const tintColorLight = '#B8860B'; // Dark Gold
const tintColorDark = '#FFD700'; // Gold

export const Colors = {
  light: {
    text: '#1F2937', // Dark gray/black for high contrast
    background: '#FFFFFF', // Pure White
    tint: tintColorLight,
    icon: '#4B5563', // Gray-600
    tabIconDefault: '#9CA3AF',
    tabIconSelected: tintColorLight,
    card: '#F9FAFB', // Very light gray for cards/sections
    border: '#E5E7EB', // Light gray border
    notification: '#DC2626', // Red
    primary: '#B8860B', // Keep Gold branding
    secondary: '#1E3A8A', // Keep Royal Blue
    accent: '#DC2626',
  },
  dark: {
    // FORCE LIGHT THEME COLORS EVEN IN DARK MODE
    text: '#1F2937',
    background: '#FFFFFF',
    tint: tintColorLight,
    icon: '#4B5563',
    tabIconDefault: '#9CA3AF',
    tabIconSelected: tintColorLight,
    card: '#F9FAFB',
    border: '#E5E7EB',
    notification: '#DC2626',
    primary: '#B8860B',
    secondary: '#1E3A8A',
    accent: '#DC2626',
  },
};

export const Fonts = {
  display: 'PlayfairDisplay_700Bold',
  displayRegular: 'PlayfairDisplay_400Regular',
  body: 'Lato_400Regular',
  bodyBold: 'Lato_700Bold',
  ...Platform.select({
    ios: {
      sans: 'Lato_400Regular',
      serif: 'PlayfairDisplay_400Regular',
    },
    default: {
      sans: 'Lato_400Regular',
      serif: 'PlayfairDisplay_400Regular',
    },
  }),
};
