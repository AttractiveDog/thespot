import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
    cancelFollowRequest,
    followUser,
    getBaseUrl,
    getUserFollowers,
    getUserFollowing,
    getUserProfile,
    unfollowUser,
} from "@/lib/api";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

type ListType = "followers" | "following" | null;

function UserRow({
  u,
  onPress,
  colors,
}: {
  u: any;
  onPress: () => void;
  colors: any;
}) {
  const pic = u.profilePicture?.startsWith("/")
    ? `${getBaseUrl()}${u.profilePicture}`
    : u.profilePicture;
  return (
    <Pressable
      style={[styles.userRow, { borderBottomColor: colors.border }]}
      onPress={onPress}
    >
      {pic ? (
        <Image source={{ uri: pic }} style={styles.rowAvatar} />
      ) : (
        <View
          style={[
            styles.rowAvatarPlaceholder,
            { backgroundColor: colors.primary + "20" },
          ]}
        >
          <ThemedText
            style={{ color: colors.primary, fontWeight: "700", fontSize: 16 }}
          >
            {(u.displayName || u.username || "?")[0].toUpperCase()}
          </ThemedText>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <ThemedText style={[styles.rowName, { fontFamily: Fonts.bodyBold }]}>
          {u.displayName || u.username}
        </ThemedText>
        {u.username && (
          <ThemedText style={[styles.rowUsername, { color: colors.icon }]}>
            @{u.username}
          </ThemedText>
        )}
      </View>
      <IconSymbol name="chevron.right" size={18} color={colors.icon} />
    </Pressable>
  );
}

export default function UserProfileScreen() {
  const { userId } = useLocalSearchParams();
  const { user, token } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const [profileUser, setProfileUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followRequestPending, setFollowRequestPending] = useState(false);
  const [isTargetPrivate, setIsTargetPrivate] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [updating, setUpdating] = useState(false);

  // follow list modal
  const [listType, setListType] = useState<ListType>(null);
  const [listUsers, setListUsers] = useState<any[]>([]);
  const [listLoading, setListLoading] = useState(false);

  useEffect(() => {
    if (!userId || !token) return;
    if (userId === user?.id) {
      router.replace("/(tabs)/profile");
      return;
    }
    loadProfile();
  }, [userId, token]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const res = await getUserProfile(userId as string, token as string);
      setProfileUser(res.user);
      setIsFollowing(res.user.isFollowing);
      setFollowRequestPending(res.user.followRequestPending || false);
      setIsTargetPrivate(res.user.isPrivate || false);
      setFollowersCount(res.user.followersCount);
      setFollowingCount(res.user.followingCount);
    } catch (error) {
      console.error("Error loading profile:", error);
      Alert.alert("Error", "Could not load user profile");
    } finally {
      setLoading(false);
    }
  };

  const openList = async (type: "followers" | "following") => {
    if (!profileUser || !token) return;
    setListType(type);
    setListLoading(true);
    setListUsers([]);
    try {
      if (type === "followers") {
        const res = await getUserFollowers(profileUser._id, token);
        setListUsers(res.followers);
      } else {
        const res = await getUserFollowing(profileUser._id, token);
        setListUsers(res.following);
      }
    } catch {
      Alert.alert("Error", "Could not load list");
    } finally {
      setListLoading(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!profileUser || !token || updating) return;
    setUpdating(true);
    try {
      if (isFollowing) {
        await unfollowUser(profileUser._id, token);
        setIsFollowing(false);
        setFollowersCount((prev) => Math.max(0, prev - 1));
      } else if (followRequestPending) {
        // Cancel the pending request
        await cancelFollowRequest(profileUser._id, token);
        setFollowRequestPending(false);
      } else {
        const result = await followUser(profileUser._id, token);
        if (result.followRequestPending) {
          setFollowRequestPending(true);
        } else {
          setIsFollowing(true);
          setFollowersCount((prev) => prev + 1);
        }
      }
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update follow status");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!profileUser) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <ThemedText>User not found</ThemedText>
        <ModernButton
          title="Go Back"
          onPress={() => router.back()}
          style={{ marginTop: 20 }}
        />
      </View>
    );
  }

  return (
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
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol name="chevron.left" size={24} color={colors.text} />
        </Pressable>
        <ThemedText style={styles.headerTitle} type="title">
          {profileUser.username ? `@${profileUser.username}` : "Profile"}
        </ThemedText>
        {isTargetPrivate && (
          <View
            style={[
              styles.privateBadge,
              { backgroundColor: colors.secondary + "15" },
            ]}
          >
            <IconSymbol name="lock.fill" size={12} color={colors.secondary} />
            <ThemedText
              style={[styles.privateBadgeText, { color: colors.secondary }]}
            >
              Private
            </ThemedText>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.delay(100).duration(600)}
          style={[styles.profileCard, { backgroundColor: colors.card }]}
        >
          {/* Avatar */}
          <View style={styles.avatarSection}>
            <View
              style={[styles.avatarContainer, { borderColor: colors.primary }]}
            >
              {profileUser?.profilePicture ? (
                <Image
                  source={{ uri: profileUser.profilePicture }}
                  style={styles.avatarImage}
                />
              ) : (
                <View
                  style={[
                    styles.avatarPlaceholder,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <IconSymbol
                    size={48}
                    color={colors.primary}
                    name="person.fill"
                  />
                </View>
              )}
            </View>
            <View style={styles.profileInfo}>
              <ThemedText
                style={[
                  styles.displayName,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                {profileUser.displayName || "User"}
              </ThemedText>
              {profileUser.username && (
                <ThemedText style={styles.username}>
                  @{profileUser.username}
                </ThemedText>
              )}
            </View>
          </View>

          {/* Bio */}
          {profileUser.bio && (
            <View style={styles.bioSection}>
              <ThemedText style={[styles.bio, { fontFamily: Fonts.body }]}>
                {profileUser.bio}
              </ThemedText>
            </View>
          )}

          {/* Follow Stats — tappable */}
          <View
            style={[styles.followStatsGroup, { borderColor: colors.border }]}
          >
            <Pressable
              style={styles.followStatItem}
              onPress={() => openList("followers")}
            >
              <ThemedText
                style={[
                  styles.followStatValue,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                {followersCount}
              </ThemedText>
              <ThemedText
                style={[styles.followStatLabel, { color: colors.primary }]}
              >
                Followers
              </ThemedText>
            </Pressable>

            <View
              style={[styles.statDivider, { backgroundColor: colors.border }]}
            />

            <Pressable
              style={styles.followStatItem}
              onPress={() => openList("following")}
            >
              <ThemedText
                style={[
                  styles.followStatValue,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                {followingCount}
              </ThemedText>
              <ThemedText
                style={[styles.followStatLabel, { color: colors.primary }]}
              >
                Following
              </ThemedText>
            </Pressable>
          </View>

          {/* Follow / Unfollow / Requested */}
          <View style={styles.actionSection}>
            <ModernButton
              title={
                updating
                  ? "Updating..."
                  : isFollowing
                    ? "Unfollow"
                    : followRequestPending
                      ? "Requested"
                      : "Follow"
              }
              onPress={handleFollowToggle}
              variant={
                isFollowing
                  ? "secondary"
                  : followRequestPending
                    ? "secondary"
                    : "primary"
              }
              size="large"
              disabled={updating}
              leftIcon={
                followRequestPending ? (
                  <IconSymbol name="clock" size={16} color={colors.icon} />
                ) : undefined
              }
              rightIcon={
                followRequestPending ? (
                  <IconSymbol name="xmark" size={14} color={colors.icon} />
                ) : undefined
              }
              style={{
                width: "100%",
                ...(isFollowing || followRequestPending
                  ? { borderColor: colors.border, borderWidth: 1 }
                  : {}),
              }}
            />
            {followRequestPending && (
              <ThemedText
                style={[
                  styles.requestHint,
                  { color: colors.icon, fontFamily: Fonts.body },
                ]}
              >
                Tap to cancel the follow request
              </ThemedText>
            )}
          </View>
        </Animated.View>
      </ScrollView>

      {/* Followers / Following Modal */}
      <Modal
        visible={listType !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setListType(null)}
      >
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <View
            style={[styles.modalHeader, { borderBottomColor: colors.border }]}
          >
            <ThemedText
              style={[styles.modalTitle, { fontFamily: Fonts.display }]}
            >
              {listType === "followers" ? "Followers" : "Following"}
            </ThemedText>
            <Pressable
              onPress={() => setListType(null)}
              style={styles.closeBtn}
            >
              <IconSymbol
                name="xmark.circle.fill"
                size={28}
                color={colors.icon}
              />
            </Pressable>
          </View>

          {listLoading ? (
            <View style={styles.listLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : listUsers.length === 0 ? (
            <View style={styles.emptyList}>
              <IconSymbol name="person.2" size={48} color={colors.icon} />
              <ThemedText style={[styles.emptyText, { color: colors.icon }]}>
                {listType === "followers"
                  ? "No followers yet"
                  : "Not following anyone"}
              </ThemedText>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {listUsers.map((u: any, i: number) => (
                <UserRow
                  key={u._id || i}
                  u={u}
                  colors={colors}
                  onPress={() => {
                    setListType(null);
                    router.push(`/user-profile?userId=${u._id}`);
                  }}
                />
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 20 },
  scrollView: { flex: 1 },
  scrollContent: { padding: 20, gap: 16, paddingBottom: 40 },
  profileCard: { borderRadius: 16, padding: 24, gap: 20 },
  avatarSection: { alignItems: "center", gap: 16 },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    overflow: "hidden",
  },
  avatarImage: { width: "100%", height: "100%" },
  avatarPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  profileInfo: { alignItems: "center", gap: 4 },
  displayName: { fontSize: 24, fontWeight: "600" },
  username: { fontSize: 14, opacity: 0.7 },
  bioSection: { paddingTop: 8 },
  bio: { fontSize: 14, lineHeight: 20, textAlign: "center", opacity: 0.8 },
  followStatsGroup: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  followStatItem: { alignItems: "center", flex: 1 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  followStatValue: { fontSize: 22, fontWeight: "700" },
  followStatLabel: { fontSize: 12, marginTop: 4, fontWeight: "600" },
  actionSection: { marginTop: 10 },
  // modal
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 24 },
  closeBtn: { padding: 4 },
  listLoading: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyList: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyText: { fontSize: 16 },
  // user row
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowAvatar: { width: 48, height: 48, borderRadius: 24 },
  rowAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  rowName: { fontSize: 15 },
  rowUsername: { fontSize: 13, marginTop: 2 },
  privateBadge: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  privateBadgeText: {
    fontSize: 11,
    fontWeight: "600" as const,
  },
  requestHint: {
    fontSize: 12,
    textAlign: "center" as const,
    marginTop: 8,
    opacity: 0.7,
  },
});
