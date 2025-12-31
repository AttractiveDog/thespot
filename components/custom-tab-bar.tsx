import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
    const colorScheme = useColorScheme();
    const colors = Colors[colorScheme];
    const insets = useSafeAreaInsets();

    // Animated value for the floating indicator position
    const indicatorPosition = useRef(new Animated.Value(0)).current;
    const [tabBarWidth, setTabBarWidth] = React.useState(0);
    const numTabs = state.routes.length;

    useEffect(() => {
        if (tabBarWidth > 0) {
            const tabWidth = tabBarWidth / numTabs;
            const indicatorWidth = tabWidth * 0.6; // 60% of tab width
            const targetPosition = state.index * tabWidth + (tabWidth - indicatorWidth) / 2;

            // Animate the indicator to the selected tab
            Animated.spring(indicatorPosition, {
                toValue: targetPosition,
                useNativeDriver: true,
                tension: 68,
                friction: 12,
            }).start();
        }
    }, [state.index, tabBarWidth]);

    const onTabBarLayout = (event: any) => {
        const { width } = event.nativeEvent.layout;
        setTabBarWidth(width);
    };

    const tabWidth = tabBarWidth / numTabs;
    const indicatorWidth = tabWidth * 0.6;

    return (
        <View
            style={[
                styles.tabBarContainer,
                {
                    backgroundColor: colors.card,
                    borderTopColor: colors.border,
                    paddingBottom: insets.bottom,
                },
            ]}
            onLayout={onTabBarLayout}
        >
            {/* Floating Indicator - Pill Shape */}
            {tabBarWidth > 0 && (
                <Animated.View
                    style={[
                        styles.floatingIndicator,
                        {
                            backgroundColor: colors.primary,
                            width: indicatorWidth,
                            transform: [
                                {
                                    translateX: indicatorPosition,
                                },
                            ],
                        },
                    ]}
                />
            )}

            {/* Tab Buttons */}
            <View style={styles.tabsRow}>
                {state.routes.map((route, index) => {
                    const { options } = descriptors[route.key];
                    const isFocused = state.index === index;

                    const onPress = () => {
                        const event = navigation.emit({
                            type: 'tabPress',
                            target: route.key,
                            canPreventDefault: true,
                        });

                        if (!isFocused && !event.defaultPrevented) {
                            // Haptic feedback
                            if (process.env.EXPO_OS === 'ios') {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            }
                            navigation.navigate(route.name);
                        }
                    };

                    const onLongPress = () => {
                        navigation.emit({
                            type: 'tabLongPress',
                            target: route.key,
                        });
                    };

                    return (
                        <TouchableOpacity
                            key={route.key}
                            accessibilityRole="button"
                            accessibilityState={isFocused ? { selected: true } : {}}
                            accessibilityLabel={options.tabBarAccessibilityLabel}
                            onPress={onPress}
                            onLongPress={onLongPress}
                            style={styles.tabButton}
                        >
                            <Animated.View
                                style={[
                                    styles.iconContainer,
                                    isFocused && {
                                        transform: [{ scale: 1.1 }],
                                    },
                                ]}
                            >
                                {options.tabBarIcon?.({
                                    focused: isFocused,
                                    color: isFocused ? colors.primary : colors.tabIconDefault,
                                    size: 24,
                                })}
                            </Animated.View>

                            {/* Optional: Add label */}
                            {options.title && (
                                <Animated.Text
                                    style={[
                                        styles.tabLabel,
                                        {
                                            color: isFocused ? colors.primary : colors.tabIconDefault,
                                            opacity: isFocused ? 1 : 0.7,
                                        },
                                    ]}
                                >
                                    {options.title}
                                </Animated.Text>
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    tabBarContainer: {
        position: 'relative',
        borderTopWidth: 1,
        elevation: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        paddingTop: 8,
    },
    floatingIndicator: {
        position: 'absolute',
        top: 4,
        height: 4,
        borderRadius: 2,
        zIndex: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
    tabsRow: {
        flexDirection: 'row',
        height: 60,
        alignItems: 'center',
        paddingTop: 8,
    },
    tabButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
    },
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    tabLabel: {
        fontSize: 11,
        marginTop: 4,
        fontWeight: '600',
    },
});
