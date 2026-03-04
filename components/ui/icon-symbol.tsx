// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolViewProps, SymbolWeight } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<
  SymbolViewProps["name"],
  ComponentProps<typeof MaterialIcons>["name"]
>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  // Existing
  "house.fill": "home",
  "paperplane.fill": "send",
  "lock.fill": "lock",
  "chevron.left.forwardslash.chevron.right": "code",
  "chevron.right": "chevron-right",
  "line.3.horizontal": "menu",
  magnifyingglass: "search",

  // Added mappings used across the app
  "slider.horizontal.3": "tune",
  "xmark.circle.fill": "cancel",
  "exclamationmark.triangle.fill": "warning",
  "calendar.badge.exclamationmark": "event-busy",
  calendar: "event",
  "location.fill": "place",
  location: "place",
  "person.2.fill": "group",
  "person.2": "group",
  sparkles: "auto-awesome",
  "person.circle.fill": "account-circle",
  clock: "schedule",
  "clock.fill": "schedule",
  "info.circle": "info",
  "plus.circle": "add-circle",
  lightbulb: "lightbulb",
  "lightbulb.fill": "lightbulb",
  tag: "label",
  "tag.fill": "label",
  gear: "settings",
  bell: "notifications",
  "questionmark.circle": "help-outline",
  "rectangle.portrait.and.arrow.right": "exit-to-app",

  // Event detail screen icons
  "chevron.left": "chevron-left",
  "square.and.arrow.up": "share",
  "doc.text.fill": "description",
  "message.fill": "message",
  xmark: "close",

  // Profile screen icons
  "chart.bar.fill": "bar-chart",
  pencil: "edit",
  "pencil.circle.fill": "edit",
  "person.fill": "person",
  "plus.circle.fill": "add-circle",
  "checkmark.circle.fill": "check-circle",
  "bell.fill": "notifications",
  "questionmark.circle.fill": "help",
  "arrow.clockwise": "refresh",

  // Settings screen icons
  globe: "public",
  "app.badge": "apps",
  "info.circle.fill": "info",
  "paintbrush.fill": "brush",
  "trash.fill": "delete",
  "lock.circle.fill": "lock",

  // Profile & event icons
  "calendar.badge.plus": "event-available",
  "calendar.badge.checkmark": "event-available",

  // Notification icons
  checkmark: "check",
  "checkmark.circle": "check-circle-outline",
  "bell.slash": "notifications-off",
  "person.fill.badge.plus": "person-add",

  // Chat / send
  "arrow.up": "arrow-upward",
  link: "link",
  "arrow.up.forward": "open-in-new",

  // Camera screen icons
  "bolt.fill": "bolt",
  "bolt.slash.fill": "flash-off",
  "bolt.badge.automatic.fill": "flash-auto",
  "camera.fill": "camera-alt",
  "photo.fill": "photo",
  "arrow.triangle.2.circlepath.camera": "flip-camera-ios",
  "camera.rotate.fill": "flip-camera-ios",

  // DM screen icons
  phone: "phone",
  video: "videocam",
  mic: "mic",
  "face.smiling": "sentiment-satisfied",
  plus: "add",
  photo: "photo",

  // Context menu icons
  "arrowshape.turn.up.left": "reply",
  "arrowshape.turn.up.right": "forward",
  "doc.on.doc": "content-copy",
  "character.book.closed": "translate",
  "exclamationmark.bubble": "report",
} as unknown as IconMapping;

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
  const materialName = MAPPING[name] || "help-outline";
  return (
    <MaterialIcons
      color={color as any}
      size={size}
      name={materialName}
      style={style}
    />
  );
}
