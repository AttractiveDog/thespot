import { usePathname } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, ViewStyle } from 'react-native';

interface AnimatedTabWrapperProps {
    children: React.ReactNode;
    style?: ViewStyle;
}

export function AnimatedTabWrapper({ children, style }: AnimatedTabWrapperProps) {
    const pathname = usePathname();
    const slideAnim = useRef(new Animated.Value(0)).current;
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const prevPathname = useRef(pathname);

    useEffect(() => {
        // Only animate when pathname actually changes
        if (prevPathname.current !== pathname) {
            // Determine slide direction based on tab order
            const getTabIndex = (path: string) => {
                if (path === '/' || path === '') return 0;
                if (path.includes('post-event')) return 1;
                if (path.includes('profile')) return 2;
                return 0;
            };

            const prevIndex = getTabIndex(prevPathname.current);
            const currentIndex = getTabIndex(pathname);
            const direction = currentIndex > prevIndex ? 1 : -1;

            // Start from off-screen position
            slideAnim.setValue(direction * 100);
            fadeAnim.setValue(0);

            // Animate to center with smooth spring animation
            Animated.parallel([
                Animated.spring(slideAnim, {
                    toValue: 0,
                    useNativeDriver: true,
                    tension: 65,
                    friction: 10,
                }),
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
            ]).start();

            prevPathname.current = pathname;
        }
    }, [pathname, slideAnim, fadeAnim]);

    return (
        <Animated.View
            style={[
                styles.container,
                style,
                {
                    transform: [{ translateX: slideAnim }],
                    opacity: fadeAnim,
                },
            ]}
        >
            {children}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
});
