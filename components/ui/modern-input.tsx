import { Colors, Fonts } from '@/constants/theme';
import { useThemeColor } from '@/hooks/use-theme-color';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, useColorScheme } from 'react-native';
import { IconSymbol } from './icon-symbol';

export type ModernInputProps = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: React.ComponentProps<typeof IconSymbol>['name'];
  rightIcon?: React.ComponentProps<typeof IconSymbol>['name'];
  onRightIconPress?: () => void;
  lightColor?: string;
  darkColor?: string;
};

export function ModernInput({
  label,
  error,
  leftIcon,
  rightIcon,
  onRightIconPress,
  lightColor,
  darkColor,
  style,
  ...props
}: ModernInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];

  const textColor = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');
  const placeholderColor = useThemeColor({}, 'tabIconDefault');

  return (
    <View style={styles.container}>
      {label && <Text style={[styles.label, { color: textColor }]}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          {
            borderColor: error ? colors.notification : isFocused ? colors.primary : borderColor,
            backgroundColor,
            shadowColor: error ? colors.notification : isFocused ? colors.primary : 'transparent',
          },
          isFocused && styles.inputContainerFocused,
          error && styles.inputContainerError,
        ]}
        pointerEvents="box-none"
      >
        {leftIcon && (
          <IconSymbol
            name={leftIcon}
            size={20}
            color={placeholderColor}
            style={styles.leftIcon}
          />
        )}
        <TextInput
          style={[
            styles.input,
            { color: textColor, flex: 1 },
            leftIcon && styles.inputWithLeftIcon,
            rightIcon && styles.inputWithRightIcon,
            style,
          ]}
          placeholderTextColor={placeholderColor}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoCorrect={false}
          spellCheck={false}
          blurOnSubmit={false}
          {...props}
        />
        {rightIcon && (
          <Pressable onPress={onRightIconPress} style={styles.rightIcon}>
            <IconSymbol name={rightIcon} size={20} color={placeholderColor} />
          </Pressable>
        )}
      </View>
      {error && <Text style={[styles.errorText, { color: colors.notification }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontFamily: Fonts.bodyBold,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
  },
  inputContainerFocused: {
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputContainerError: {
  },
  input: {
    fontSize: 16,
    fontFamily: Fonts.body,
  },
  inputWithLeftIcon: {
    marginLeft: 12,
  },
  inputWithRightIcon: {
    marginRight: 12,
  },
  leftIcon: {
    marginRight: 0,
  },
  rightIcon: {
    padding: 4,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});
