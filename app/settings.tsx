import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { Colors, Fonts } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

export default function SettingsScreen() {
    const { colorScheme } = useTheme();
    const colors = Colors[colorScheme];

    const settingsOptions = [
        {
            id: 'notifications',
            title: 'Notifications',
            icon: 'bell.fill',
            iconColor: colors.primary,
            backgroundColor: colors.primary + '20',
            onPress: () => {
                // TODO: Navigate to notifications settings
            },
        },
        {
            id: 'privacy',
            title: 'Privacy',
            icon: 'lock.fill',
            iconColor: colors.secondary,
            backgroundColor: colors.secondary + '20',
            onPress: () => {
                // TODO: Navigate to privacy settings
            },
        },
        {
            id: 'appearance',
            title: 'Appearance',
            icon: 'paintbrush.fill',
            iconColor: colors.accent,
            backgroundColor: colors.accent + '20',
            onPress: () => {
                router.push('/appearance');
            },
        },
        {
            id: 'help',
            title: 'Help & Support',
            icon: 'questionmark.circle.fill',
            iconColor: '#F59E0B',
            backgroundColor: '#F59E0B' + '20',
            onPress: () => {
                // TODO: Navigate to help & support
            },
        },
        {
            id: 'about',
            title: 'About',
            icon: 'info.circle.fill',
            iconColor: '#8B5CF6',
            backgroundColor: '#8B5CF6' + '20',
            onPress: () => {
                // TODO: Navigate to about page
            },
        },
    ];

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
                        <ThemedText style={styles.headerTitle} type="title">Settings</ThemedText>
                        <ThemedText style={styles.headerSubtitle}>
                            Manage your preferences
                        </ThemedText>
                    </View>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Settings Options */}
                    <Animated.View
                        entering={FadeInDown.delay(100).duration(600)}
                        style={[styles.settingsCard, { backgroundColor: colors.card }]}
                    >
                        {settingsOptions.map((option, index) => (
                            <Pressable
                                key={option.id}
                                style={[
                                    styles.settingItem,
                                    index < settingsOptions.length - 1 && {
                                        borderBottomWidth: 1,
                                        borderBottomColor: colors.border,
                                    },
                                ]}
                                onPress={option.onPress}
                            >
                                <View style={styles.settingLeft}>
                                    <View style={[styles.settingIcon, { backgroundColor: option.backgroundColor }]}>
                                        <IconSymbol name={option.icon} size={18} color={option.iconColor} />
                                    </View>
                                    <ThemedText style={[styles.settingText, { fontFamily: Fonts.body }]}>
                                        {option.title}
                                    </ThemedText>
                                </View>
                                <IconSymbol name="chevron.right" size={16} color={colors.icon} />
                            </Pressable>
                        ))}
                    </Animated.View>

                    {/* App Information */}
                    <Animated.View
                        entering={FadeInDown.delay(200).duration(600)}
                        style={[styles.infoCard, { backgroundColor: colors.card }]}
                    >
                        <View style={styles.infoHeader}>
                            <IconSymbol name="app.badge" size={20} color={colors.primary} />
                            <ThemedText style={[styles.infoTitle, { fontFamily: Fonts.displayRegular }]}>
                                App Information
                            </ThemedText>
                        </View>

                        <View style={styles.infoRow}>
                            <ThemedText style={[styles.infoLabel, { fontFamily: Fonts.body }]}>
                                Version
                            </ThemedText>
                            <ThemedText style={[styles.infoValue, { fontFamily: Fonts.bodyBold }]}>
                                1.0.0
                            </ThemedText>
                        </View>

                        <View style={styles.infoRow}>
                            <ThemedText style={[styles.infoLabel, { fontFamily: Fonts.body }]}>
                                Build Number
                            </ThemedText>
                            <ThemedText style={[styles.infoValue, { fontFamily: Fonts.bodyBold }]}>
                                100
                            </ThemedText>
                        </View>
                    </Animated.View>

                    {/* Danger Zone */}
                    <Animated.View
                        entering={FadeInDown.delay(300).duration(600)}
                        style={[styles.dangerCard, { backgroundColor: colors.card, borderColor: '#EF4444' }]}
                    >
                        <View style={styles.dangerHeader}>
                            <IconSymbol name="exclamationmark.triangle.fill" size={20} color="#EF4444" />
                            <ThemedText style={[styles.dangerTitle, { fontFamily: Fonts.displayRegular, color: '#EF4444' }]}>
                                Danger Zone
                            </ThemedText>
                        </View>

                        <ModernButton
                            title="Delete Account"
                            onPress={() => {
                                // TODO: Implement account deletion
                            }}
                            variant="outline"
                            size="medium"
                            leftIcon={<IconSymbol name="trash.fill" size={18} color="#EF4444" />}
                            style={[styles.dangerButton, { borderColor: '#EF4444' }]}
                        />

                        <ThemedText style={[styles.dangerWarning, { fontFamily: Fonts.body }]}>
                            This action is permanent and cannot be undone. All your data will be deleted.
                        </ThemedText>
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
    settingsCard: {
        borderRadius: 16,
        padding: 20,
        gap: 0,
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
    },
    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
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
    infoCard: {
        borderRadius: 16,
        padding: 20,
        gap: 16,
    },
    infoHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 4,
    },
    infoTitle: {
        fontSize: 18,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 8,
    },
    infoLabel: {
        fontSize: 14,
        opacity: 0.7,
    },
    infoValue: {
        fontSize: 14,
    },
    dangerCard: {
        borderRadius: 16,
        padding: 20,
        gap: 16,
        borderWidth: 1.5,
    },
    dangerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    dangerTitle: {
        fontSize: 18,
    },
    dangerButton: {
        borderWidth: 1.5,
    },
    dangerWarning: {
        fontSize: 12,
        opacity: 0.7,
        textAlign: 'center',
        lineHeight: 18,
    },
});
