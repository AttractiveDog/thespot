import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Fonts } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

export default function AppearanceScreen() {
    const { colorScheme, setColorScheme } = useTheme();
    const colors = Colors[colorScheme];
    const isDarkMode = colorScheme === 'dark';

    const toggleDarkMode = (value: boolean) => {
        setColorScheme(value ? 'dark' : 'light');
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <Animated.View entering={FadeIn.duration(800)} style={[styles.container, { backgroundColor: colors.background }]}>
                {/* Header */}
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <Pressable
                        onPress={() => router.back()}
                        style={[styles.backButton, { backgroundColor: colors.primary + '20' }]}
                    >
                        <IconSymbol name="chevron.left" size={20} color={colors.primary} />
                    </Pressable>
                    <View style={styles.headerTextContainer}>
                        <ThemedText style={styles.headerTitle} type="title">Appearance</ThemedText>
                        <ThemedText style={styles.headerSubtitle}>
                            Customize how the app looks
                        </ThemedText>
                    </View>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Theme Section */}
                    <Animated.View
                        entering={FadeInDown.delay(100).duration(600)}
                        style={[styles.section, { backgroundColor: colors.card }]}
                    >
                        <View style={styles.sectionHeader}>
                            <IconSymbol name="moon.fill" size={20} color={colors.primary} />
                            <ThemedText style={[styles.sectionTitle, { fontFamily: Fonts.displayRegular }]}>
                                Theme
                            </ThemedText>
                        </View>

                        <View style={[styles.settingItem, { borderBottomColor: colors.border }]}>
                            <View style={styles.settingLeft}>
                                <View style={[styles.settingIcon, { backgroundColor: colors.accent + '20' }]}>
                                    <IconSymbol
                                        name={isDarkMode ? "moon.stars.fill" : "sun.max.fill"}
                                        size={18}
                                        color={colors.accent}
                                    />
                                </View>
                                <View>
                                    <ThemedText style={[styles.settingText, { fontFamily: Fonts.body }]}>
                                        Dark Mode
                                    </ThemedText>
                                    <ThemedText style={[styles.settingDescription, { fontFamily: Fonts.body }]}>
                                        Use dark theme throughout the app
                                    </ThemedText>
                                </View>
                            </View>
                            <Switch
                                value={isDarkMode}
                                onValueChange={toggleDarkMode}
                                trackColor={{ false: colors.border, true: colors.primary }}
                                thumbColor={isDarkMode ? '#FFFFFF' : '#F4F3F4'}
                                ios_backgroundColor={colors.border}
                            />
                        </View>
                    </Animated.View>

                    {/* Coming Soon Section */}
                    <Animated.View
                        entering={FadeInDown.delay(200).duration(600)}
                        style={[styles.section, { backgroundColor: colors.card }]}
                    >
                        <View style={styles.sectionHeader}>
                            <IconSymbol name="sparkles" size={20} color={colors.secondary} />
                            <ThemedText style={[styles.sectionTitle, { fontFamily: Fonts.displayRegular }]}>
                                Coming Soon
                            </ThemedText>
                        </View>

                        <View style={styles.comingSoonContainer}>
                            <ThemedText style={[styles.comingSoonText, { fontFamily: Fonts.body }]}>
                                • Custom accent colors
                            </ThemedText>
                            <ThemedText style={[styles.comingSoonText, { fontFamily: Fonts.body }]}>
                                • Font size options
                            </ThemedText>
                            <ThemedText style={[styles.comingSoonText, { fontFamily: Fonts.body }]}>
                                • High contrast mode
                            </ThemedText>
                        </View>
                    </Animated.View>
                </ScrollView>
            </Animated.View>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        paddingTop: 60,
        borderBottomWidth: 1,
        gap: 12,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 28,
    },
    headerSubtitle: {
        fontSize: 14,
        opacity: 0.6,
        marginTop: 4,
    },
    headerSpacer: {
        width: 44,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
        gap: 16,
        paddingBottom: 40,
    },
    section: {
        borderRadius: 16,
        padding: 20,
        gap: 16,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 4,
    },
    sectionTitle: {
        fontSize: 18,
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
    },
    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    settingIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    settingText: {
        fontSize: 15,
    },
    settingDescription: {
        fontSize: 12,
        opacity: 0.6,
        marginTop: 2,
    },
    comingSoonContainer: {
        gap: 8,
        paddingLeft: 8,
    },
    comingSoonText: {
        fontSize: 14,
        opacity: 0.7,
        lineHeight: 20,
    },
});
