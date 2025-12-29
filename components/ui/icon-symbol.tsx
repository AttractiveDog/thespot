// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolViewProps, SymbolWeight } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type IconMapping = Record<SymbolViewProps['name'], ComponentProps<typeof MaterialIcons>['name']>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  // Existing
  'house.fill': 'home',
  'paperplane.fill': 'email', // Changed mapping to 'email' which fits login context better, or keep 'send' if preferred. Let's trust user intent, but for login/email input 'email' (Material: email) is better than 'send'. Actually, let's just stick to 'send' if it was there or change if needed. 'email' is 'email'.
  'lock.fill': 'lock',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-right',

  // Added mappings used across the app
  'slider.horizontal.3': 'tune',
  'xmark.circle.fill': 'cancel',
  'exclamationmark.triangle.fill': 'warning',
  'calendar.badge.exclamationmark': 'event-busy',
  'calendar': 'event',
  'location.fill': 'place',
  'location': 'place',
  'person.2.fill': 'group',
  'sparkles': 'auto-awesome',
  'person.circle.fill': 'account-circle',
  'clock': 'schedule',
  'info.circle': 'info',
  'plus.circle': 'add-circle',
  'lightbulb': 'lightbulb',
  'tag': 'label',
  'gear': 'settings',
  'bell': 'notifications',
  'questionmark.circle': 'help-outline',
  'rectangle.portrait.and.arrow.right': 'exit-to-app',
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  const materialName = MAPPING[name] || 'help-outline';
  return <MaterialIcons color={color as any} size={size} name={materialName} style={style} />;
}
