import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { togglePrivacy } from "@/lib/api";
import { router, Stack } from "expo-router";
import { useState } from "react";
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

export default function SettingsScreen() {
  const { colorScheme } = useTheme();
  const colors = Colors[colorScheme];
  const { user, token, updateUser } = useAuth();

  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [isPrivate, setIsPrivate] = useState(!!user?.isPrivate);
  const [privacyLoading, setPrivacyLoading] = useState(false);

  const handlePrivacyToggle = async (newValue: boolean) => {
    if (!token) return;

    if (newValue && !isPrivate) {
      // Confirm before making private
      Alert.alert(
        "Make Account Private?",
        "When your account is private, only approved followers can see your followers and following lists. When someone tries to follow you, you'll receive a request you can accept or decline.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Make Private",
            onPress: () => applyPrivacyChange(true),
          },
        ],
      );
    } else if (!newValue && isPrivate) {
      Alert.alert(
        "Make Account Public?",
        "Your account will become public. All pending follow requests will be automatically accepted.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Make Public",
            onPress: () => applyPrivacyChange(false),
          },
        ],
      );
    }
  };

  const applyPrivacyChange = async (newValue: boolean) => {
    if (!token) return;
    setPrivacyLoading(true);
    try {
      await togglePrivacy(newValue, token);
      setIsPrivate(newValue);
      updateUser({ isPrivate: newValue });
      Alert.alert(
        "Privacy Updated",
        `Your account is now ${newValue ? "private" : "public"}.`,
      );
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.message || "Failed to update privacy settings",
      );
    } finally {
      setPrivacyLoading(false);
    }
  };

  const settingsOptions = [
    {
      id: "notifications",
      title: "Notifications",
      icon: "bell.fill",
      iconColor: colors.primary,
      backgroundColor: colors.primary + "20",
      onPress: () => {
        // TODO: Navigate to notifications settings
      },
    },
    {
      id: "privacy",
      title: "Privacy",
      icon: "lock.fill",
      iconColor: colors.secondary,
      backgroundColor: colors.secondary + "20",
      onPress: () => setShowPrivacyModal(true),
    },
    {
      id: "appearance",
      title: "Appearance",
      icon: "paintbrush.fill",
      iconColor: colors.accent,
      backgroundColor: colors.accent + "20",
      onPress: () => {
        router.push("/appearance");
      },
    },
    {
      id: "help",
      title: "Help & Support",
      icon: "questionmark.circle.fill",
      iconColor: "#F59E0B",
      backgroundColor: "#F59E0B" + "20",
      onPress: () => {
        // TODO: Navigate to help & support
      },
    },
    {
      id: "about",
      title: "About",
      icon: "info.circle.fill",
      iconColor: "#8B5CF6",
      backgroundColor: "#8B5CF6" + "20",
      onPress: () => {
        // TODO: Navigate to about page
      },
    },
  ];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Animated.View
        entering={FadeIn.duration(800)}
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: colors.card, borderBottomColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.backButton,
              { backgroundColor: colors.primary + "20" },
            ]}
          >
            <IconSymbol name="chevron.left" size={20} color={colors.primary} />
          </Pressable>
          <View style={styles.headerTextContainer}>
            <ThemedText style={styles.headerTitle} type="title">
              Settings
            </ThemedText>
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
                  <View
                    style={[
                      styles.settingIcon,
                      { backgroundColor: option.backgroundColor },
                    ]}
                  >
                    <IconSymbol
                      name={option.icon as any}
                      size={18}
                      color={option.iconColor}
                    />
                  </View>
                  <ThemedText
                    style={[styles.settingText, { fontFamily: Fonts.body }]}
                  >
                    {option.title}
                  </ThemedText>
                </View>
                <View style={styles.settingRight}>
                  {option.id === "privacy" && (
                    <View
                      style={[
                        styles.privacyBadge,
                        {
                          backgroundColor: isPrivate
                            ? colors.secondary + "20"
                            : colors.primary + "15",
                        },
                      ]}
                    >
                      <IconSymbol
                        name={isPrivate ? "lock.fill" : "globe"}
                        size={10}
                        color={isPrivate ? colors.secondary : colors.primary}
                      />
                      <ThemedText
                        style={[
                          styles.privacyBadgeText,
                          {
                            color: isPrivate
                              ? colors.secondary
                              : colors.primary,
                          },
                        ]}
                      >
                        {isPrivate ? "Private" : "Public"}
                      </ThemedText>
                    </View>
                  )}
                  <IconSymbol
                    name="chevron.right"
                    size={16}
                    color={colors.icon}
                  />
                </View>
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
              <ThemedText
                style={[styles.infoTitle, { fontFamily: Fonts.displayRegular }]}
              >
                App Information
              </ThemedText>
            </View>

            <View style={styles.infoRow}>
              <ThemedText
                style={[styles.infoLabel, { fontFamily: Fonts.body }]}
              >
                Version
              </ThemedText>
              <ThemedText
                style={[styles.infoValue, { fontFamily: Fonts.bodyBold }]}
              >
                1.0.0
              </ThemedText>
            </View>

            <View style={styles.infoRow}>
              <ThemedText
                style={[styles.infoLabel, { fontFamily: Fonts.body }]}
              >
                Build Number
              </ThemedText>
              <ThemedText
                style={[styles.infoValue, { fontFamily: Fonts.bodyBold }]}
              >
                100
              </ThemedText>
            </View>
          </Animated.View>

          {/* Danger Zone */}
          <Animated.View
            entering={FadeInDown.delay(300).duration(600)}
            style={[
              styles.dangerCard,
              { backgroundColor: colors.card, borderColor: "#EF4444" },
            ]}
          >
            <View style={styles.dangerHeader}>
              <IconSymbol
                name="exclamationmark.triangle.fill"
                size={20}
                color="#EF4444"
              />
              <ThemedText
                style={[
                  styles.dangerTitle,
                  { fontFamily: Fonts.displayRegular, color: "#EF4444" },
                ]}
              >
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
              leftIcon={
                <IconSymbol name="trash.fill" size={18} color="#EF4444" />
              }
              style={[styles.dangerButton, { borderColor: "#EF4444" }]}
            />

            <ThemedText
              style={[styles.dangerWarning, { fontFamily: Fonts.body }]}
            >
              This action is permanent and cannot be undone. All your data will
              be deleted.
            </ThemedText>
          </Animated.View>
        </ScrollView>
      </Animated.View>

      {/* Privacy Modal */}
      <Modal
        visible={showPrivacyModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowPrivacyModal(false)}
      >
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: colors.background },
          ]}
        >
          {/* Modal Header */}
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: colors.card,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Pressable
              onPress={() => setShowPrivacyModal(false)}
              style={[
                styles.modalBackButton,
                { backgroundColor: colors.primary + "20" },
              ]}
            >
              <IconSymbol
                name="chevron.left"
                size={20}
                color={colors.primary}
              />
            </Pressable>
            <View style={styles.modalHeaderText}>
              <ThemedText style={styles.modalTitle} type="title">
                Privacy
              </ThemedText>
              <ThemedText style={styles.modalSubtitle}>
                Control who can see your content
              </ThemedText>
            </View>
            <View style={{ width: 44 }} />
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Account Visibility Card */}
            <View
              style={[styles.privacyCard, { backgroundColor: colors.card }]}
            >
              <View style={styles.privacyCardHeader}>
                <View
                  style={[
                    styles.privacyIconWrap,
                    {
                      backgroundColor: isPrivate
                        ? colors.secondary + "20"
                        : colors.primary + "20",
                    },
                  ]}
                >
                  <IconSymbol
                    name={isPrivate ? "lock.fill" : "globe"}
                    size={22}
                    color={isPrivate ? colors.secondary : colors.primary}
                  />
                </View>
                <View style={styles.privacyCardTitleWrap}>
                  <ThemedText
                    style={[
                      styles.privacyCardTitle,
                      { fontFamily: Fonts.bodyBold },
                    ]}
                  >
                    Account Visibility
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.privacyCardStatus,
                      {
                        color: isPrivate ? colors.secondary : colors.primary,
                        fontFamily: Fonts.bodyBold,
                      },
                    ]}
                  >
                    {isPrivate ? "🔒 Private" : "🌐 Public"}
                  </ThemedText>
                </View>
                <Switch
                  value={isPrivate}
                  onValueChange={handlePrivacyToggle}
                  disabled={privacyLoading}
                  trackColor={{
                    false: colors.border,
                    true: colors.secondary + "80",
                  }}
                  thumbColor={
                    isPrivate ? colors.secondary : colors.tabIconDefault
                  }
                />
              </View>
            </View>

            {/* What this means */}
            <View
              style={[styles.infoSection, { backgroundColor: colors.card }]}
            >
              <ThemedText
                style={[
                  styles.infoSectionTitle,
                  { fontFamily: Fonts.bodyBold },
                ]}
              >
                {isPrivate ? "Private Account" : "Public Account"}
              </ThemedText>

              {isPrivate ? (
                <>
                  <PrivacyInfoRow
                    icon="checkmark.circle.fill"
                    color="#10B981"
                    text="Only approved followers can see your followers and following lists"
                    colors={colors}
                  />
                  <PrivacyInfoRow
                    icon="checkmark.circle.fill"
                    color="#10B981"
                    text="When someone tries to follow you, you receive a follow request"
                    colors={colors}
                  />
                  <PrivacyInfoRow
                    icon="checkmark.circle.fill"
                    color="#10B981"
                    text="You can accept or decline each request individually"
                    colors={colors}
                  />
                  <PrivacyInfoRow
                    icon="checkmark.circle.fill"
                    color="#10B981"
                    text="Follow requests appear in your notifications"
                    colors={colors}
                  />
                </>
              ) : (
                <>
                  <PrivacyInfoRow
                    icon="globe"
                    color={colors.primary}
                    text="Anyone can follow you without approval"
                    colors={colors}
                  />
                  <PrivacyInfoRow
                    icon="globe"
                    color={colors.primary}
                    text="Your followers and following lists are visible to everyone"
                    colors={colors}
                  />
                  <PrivacyInfoRow
                    icon="globe"
                    color={colors.primary}
                    text="Switching to private will require approval for new followers"
                    colors={colors}
                  />
                </>
              )}
            </View>

            {/* Action button */}
            <ModernButton
              title={
                privacyLoading
                  ? "Updating..."
                  : isPrivate
                    ? "Switch to Public Account"
                    : "Switch to Private Account"
              }
              onPress={() => handlePrivacyToggle(!isPrivate)}
              variant={isPrivate ? "secondary" : "primary"}
              size="large"
              disabled={privacyLoading}
              leftIcon={
                <IconSymbol
                  name={isPrivate ? "globe" : "lock.fill"}
                  size={18}
                  color="#fff"
                />
              }
              style={{ marginTop: 8 }}
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

function PrivacyInfoRow({
  icon,
  color,
  text,
  colors,
}: {
  icon: string;
  color: string;
  text: string;
  colors: any;
}) {
  return (
    <View style={privacyRowStyles.row}>
      <IconSymbol name={icon as any} size={16} color={color} />
      <ThemedText
        style={[
          privacyRowStyles.text,
          { fontFamily: Fonts.body, color: colors.text + "cc" },
        ]}
      >
        {text}
      </ThemedText>
    </View>
  );
}

const privacyRowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 6,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    gap: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  settingRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  settingText: {
    fontSize: 15,
  },
  privacyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  privacyBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  infoCard: {
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  infoTitle: {
    fontSize: 18,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
    flexDirection: "row",
    alignItems: "center",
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
    textAlign: "center",
    lineHeight: 18,
  },
  // Privacy Modal
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    gap: 12,
  },
  modalBackButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeaderText: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 28,
  },
  modalSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 4,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  privacyCard: {
    borderRadius: 16,
    padding: 20,
  },
  privacyCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  privacyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  privacyCardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  privacyCardTitle: {
    fontSize: 16,
  },
  privacyCardStatus: {
    fontSize: 13,
  },
  infoSection: {
    borderRadius: 16,
    padding: 20,
    gap: 4,
  },
  infoSectionTitle: {
    fontSize: 16,
    marginBottom: 8,
  },
});
