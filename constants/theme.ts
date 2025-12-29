/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

const tintColorLight = '#B8860B'; // Dark Gold
const tintColorDark = '#FFD700'; // Gold

export const Colors = {
  light: {
    text: '#2C3E50', // Dark Royal Blue/Grey
    background: '#FDFBF7', // Ivory/Cream
    tint: tintColorLight,
    icon: '#2C3E50',
    tabIconDefault: '#8D6E63',
    tabIconSelected: tintColorLight,
    card: '#FFFFFF',
    border: '#ECD9BA',
    notification: '#701C1C', // Deep Red
    primary: '#B8860B',
    secondary: '#1E3A8A', // Royal Blue
    accent: '#701C1C',
  },
  dark: {
    text: '#FDFBF7', // Ivory
    background: '#0F172A', // Dark Royal Blue
    tint: tintColorDark,
    icon: '#94A3B8',
    tabIconDefault: '#64748B',
    tabIconSelected: tintColorDark,
    card: '#1E293B',
    border: '#334155',
    notification: '#FF4500',
    primary: '#FFD700',
    secondary: '#60A5FA',
    accent: '#FF4500',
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
