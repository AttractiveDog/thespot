import { useThemeColor } from '@/hooks/use-theme-color';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { IconSymbol } from './icon-symbol';

export type ModernInputProps = TextInputProps & {
  label?: string;
  error?: string;
  leftIcon?: string;
  rightIcon?: string;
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
            borderColor: error ? '#ef4444' : isFocused ? '#3b82f6' : borderColor,
            backgroundColor,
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
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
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
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputContainerError: {
    borderColor: '#ef4444',
    shadowColor: '#ef4444',
  },
  input: {
    fontSize: 16,
    fontWeight: '400',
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
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
});
