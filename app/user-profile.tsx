import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useStory } from "@/contexts/StoryContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
    cancelFollowRequest,
    followUser,
    getBaseUrl,
    getUserEventsByUserId,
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
    TouchableOpacity,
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
  const { openStory } = useStory();

  // Created events
  const [createdEvents, setCreatedEvents] = useState<any[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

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

      // Load events if public or already following
      const canSeeEvents = !res.user.isPrivate || res.user.isFollowing;
      if (canSeeEvents) {
        loadEvents(userId as string);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
      Alert.alert("Error", "Could not load user profile");
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async (uid: string) => {
    if (!token) return;
    setEventsLoading(true);
    try {
      const res = await getUserEventsByUserId(uid, token);
      setCreatedEvents(res.events || []);
    } catch {
      // silent — events are a bonus
    } finally {
      setEventsLoading(false);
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
        setCreatedEvents([]);
      } else if (followRequestPending) {
        await cancelFollowRequest(profileUser._id, token);
        setFollowRequestPending(false);
      } else {
        const result = await followUser(profileUser._id, token);
        if (result.followRequestPending) {
          setFollowRequestPending(true);
        } else {
          setIsFollowing(true);
          setFollowersCount((prev) => prev + 1);
          // Now we can load events
          loadEvents(profileUser._id);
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

  const canSeeEvents = !isTargetPrivate || isFollowing;

  return (
    <Animated.View
      entering={FadeIn.duration(500)}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* ── Compact Header ── */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.primary + "20" }]}
        >
          <IconSymbol name="chevron.left" size={18} color={colors.primary} />
        </TouchableOpacity>
        <ThemedText
          style={[styles.headerTitle, { fontFamily: Fonts.displayRegular }]}
        >
          {profileUser.username ? `@${profileUser.username}` : "Profile"}
        </ThemedText>
        {isTargetPrivate && (
          <View
            style={[
              styles.privateBadge,
              { backgroundColor: colors.secondary + "15" },
            ]}
          >
            <IconSymbol name="lock.fill" size={11} color={colors.secondary} />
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
        {/* ── Profile Card ── */}
        <Animated.View
          entering={FadeInDown.delay(80).duration(400)}
          style={[
            styles.profileCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Avatar + Info row — horizontal like own profile */}
          <View style={styles.avatarRow}>
            <TouchableOpacity
              style={[styles.avatarWrap, { borderColor: colors.primary }]}
              onPress={() => openStory(profileUser._id)}
              activeOpacity={0.8}
            >
              {profileUser.profilePicture ? (
                <Image
                  source={{ uri: profileUser.profilePicture }}
                  style={styles.avatarImg}
                />
              ) : (
                <View
                  style={[
                    styles.avatarFallback,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <IconSymbol
                    size={32}
                    color={colors.primary}
                    name="person.fill"
                  />
                </View>
              )}
            </TouchableOpacity>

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
                <ThemedText
                  style={[styles.username, { color: colors.tabIconDefault }]}
                >
                  @{profileUser.username}
                </ThemedText>
              )}
              {profileUser.bio && (
                <ThemedText
                  style={[styles.bio, { color: colors.tabIconDefault }]}
                  numberOfLines={2}
                >
                  {profileUser.bio}
                </ThemedText>
              )}
            </View>
          </View>

          {/* Stats strip */}
          <View style={[styles.statsStrip, { borderColor: colors.border }]}>
            <Pressable
              style={styles.statCell}
              onPress={() => openList("followers")}
            >
              <ThemedText
                style={[
                  styles.statNum,
                  { fontFamily: Fonts.displayRegular, color: colors.primary },
                ]}
              >
                {followersCount}
              </ThemedText>
              <ThemedText
                style={[styles.statLbl, { color: colors.tabIconDefault }]}
              >
                Followers
              </ThemedText>
            </Pressable>

            <View
              style={[styles.statDivider, { backgroundColor: colors.border }]}
            />

            <Pressable
              style={styles.statCell}
              onPress={() => openList("following")}
            >
              <ThemedText
                style={[
                  styles.statNum,
                  { fontFamily: Fonts.displayRegular, color: colors.primary },
                ]}
              >
                {followingCount}
              </ThemedText>
              <ThemedText
                style={[styles.statLbl, { color: colors.tabIconDefault }]}
              >
                Following
              </ThemedText>
            </Pressable>

            <View
              style={[styles.statDivider, { backgroundColor: colors.border }]}
            />

            <View style={styles.statCell}>
              <ThemedText
                style={[
                  styles.statNum,
                  { fontFamily: Fonts.displayRegular, color: colors.primary },
                ]}
              >
                {createdEvents.length}
              </ThemedText>
              <ThemedText
                style={[styles.statLbl, { color: colors.tabIconDefault }]}
              >
                Events
              </ThemedText>
            </View>
          </View>

          {/* Follow button */}
          {isFollowing ? (
            <View style={styles.followRow}>
              <ModernButton
                title={updating ? "..." : "Unfollow"}
                onPress={handleFollowToggle}
                variant="secondary"
                size="large"
                disabled={updating}
                style={{ flex: 1, borderColor: colors.border, borderWidth: 1 }}
              />
              <TouchableOpacity
                style={[styles.messageBtn, { backgroundColor: colors.primary }]}
                onPress={() =>
                  router.push({
                    pathname: "/dm/[id]",
                    params: { id: profileUser._id },
                  })
                }
              >
                <IconSymbol name="message.fill" size={18} color="#fff" />
                <ThemedText style={styles.messageBtnText}>Message</ThemedText>
              </TouchableOpacity>
            </View>
          ) : (
            <ModernButton
              title={
                updating
                  ? "Updating..."
                  : followRequestPending
                    ? "Requested"
                    : "Follow"
              }
              onPress={handleFollowToggle}
              variant={followRequestPending ? "secondary" : "primary"}
              size="large"
              disabled={updating}
              leftIcon={
                followRequestPending ? (
                  <IconSymbol name="clock" size={16} color={colors.icon} />
                ) : undefined
              }
              style={{
                width: "100%",
                ...(followRequestPending
                  ? { borderColor: colors.border, borderWidth: 1 }
                  : {}),
              }}
            />
          )}
          {followRequestPending && (
            <ThemedText
              style={[styles.requestHint, { color: colors.tabIconDefault }]}
            >
              Tap to cancel the follow request
            </ThemedText>
          )}
        </Animated.View>

        {/* ── Events Section ── */}
        {canSeeEvents && (
          <Animated.View entering={FadeInDown.delay(160).duration(400)}>
            <View style={styles.sectionHeader}>
              <View
                style={[
                  styles.sectionAccent,
                  { backgroundColor: colors.primary },
                ]}
              />
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Events
              </ThemedText>
            </View>

            {eventsLoading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginTop: 16 }}
              />
            ) : createdEvents.length === 0 ? (
              <View
                style={[
                  styles.emptyInline,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <IconSymbol
                  name="calendar.badge.plus"
                  size={28}
                  color={colors.tabIconDefault}
                />
                <ThemedText
                  style={[
                    styles.emptyInlineText,
                    { color: colors.tabIconDefault },
                  ]}
                >
                  No events created yet
                </ThemedText>
              </View>
            ) : (
              createdEvents.map((evt: any, i: number) => (
                <Pressable
                  key={evt._id || i}
                  style={({ pressed }) => [
                    styles.eventCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  onPress={() =>
                    router.push(`/event-detail?eventId=${evt._id || evt.id}`)
                  }
                >
                  <View
                    style={[
                      styles.eventDateBadge,
                      { backgroundColor: colors.primary + "18" },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.eventDateDay,
                        {
                          color: colors.primary,
                          fontFamily: Fonts.displayRegular,
                        },
                      ]}
                    >
                      {new Date(evt.date).getDate()}
                    </ThemedText>
                    <ThemedText
                      style={[styles.eventDateMon, { color: colors.primary }]}
                    >
                      {new Date(evt.date)
                        .toLocaleString("en-US", { month: "short" })
                        .toUpperCase()}
                    </ThemedText>
                  </View>

                  <View style={styles.eventCardInfo}>
                    <ThemedText
                      style={[
                        styles.eventCardTitle,
                        { fontFamily: Fonts.bodyBold },
                      ]}
                      numberOfLines={1}
                    >
                      {evt.title || "Untitled Event"}
                    </ThemedText>
                    {evt.description ? (
                      <ThemedText
                        style={[
                          styles.eventCardDesc,
                          { color: colors.tabIconDefault },
                        ]}
                        numberOfLines={1}
                      >
                        {evt.description}
                      </ThemedText>
                    ) : null}
                    <View style={styles.eventCardMeta}>
                      <IconSymbol
                        name="clock.fill"
                        size={11}
                        color={colors.tabIconDefault}
                      />
                      <ThemedText
                        style={[
                          styles.eventCardMetaText,
                          { color: colors.tabIconDefault },
                        ]}
                      >
                        {evt.time}
                      </ThemedText>
                      {evt.location ? (
                        <>
                          <ThemedText
                            style={{
                              color: colors.tabIconDefault,
                              fontSize: 11,
                            }}
                          >
                            {" · "}
                          </ThemedText>
                          <IconSymbol
                            name="location.fill"
                            size={11}
                            color={colors.tabIconDefault}
                          />
                          <ThemedText
                            style={[
                              styles.eventCardMetaText,
                              { color: colors.tabIconDefault },
                            ]}
                            numberOfLines={1}
                          >
                            {evt.location}
                          </ThemedText>
                        </>
                      ) : null}
                    </View>
                  </View>

                  <IconSymbol
                    name="chevron.right"
                    size={15}
                    color={colors.tabIconDefault}
                  />
                </Pressable>
              ))
            )}
          </Animated.View>
        )}

        {/* Private locked message */}
        {isTargetPrivate && !isFollowing && !followRequestPending && (
          <View
            style={[
              styles.lockedBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <IconSymbol
              name="lock.fill"
              size={28}
              color={colors.tabIconDefault}
            />
            <ThemedText
              style={[styles.lockedText, { color: colors.tabIconDefault }]}
            >
              Follow to see this user's events
            </ThemedText>
          </View>
        )}

        <View style={{ height: 32 }} />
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
              style={[styles.modalTitle, { fontFamily: Fonts.displayRegular }]}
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

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 18, flex: 1 },

  /* Scroll */
  scrollView: { flex: 1 },
  scrollContent: { padding: 14, gap: 10, paddingBottom: 40 },

  /* Profile card */
  profileCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatarWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  profileInfo: { flex: 1, gap: 2 },
  displayName: { fontSize: 20 },
  username: { fontSize: 13 },
  bio: { fontSize: 13, marginTop: 2 },

  /* Stats */
  statsStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
  },
  statCell: { flex: 1, alignItems: "center", gap: 2 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  statNum: { fontSize: 20 },
  statLbl: { fontSize: 11 },

  requestHint: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
    opacity: 0.7,
  },

  followRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  messageBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 46,
    borderRadius: 12,
  },
  messageBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },

  /* Events section */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    marginBottom: 10,
  },
  sectionAccent: { width: 3, height: 18, borderRadius: 2 },
  sectionTitle: { fontSize: 17 },

  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
    }),
  },
  eventDateBadge: {
    width: 46,
    height: 50,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  eventDateDay: { fontSize: 20, lineHeight: 22 },
  eventDateMon: { fontSize: 10, letterSpacing: 0.5, marginTop: 1 },
  eventCardInfo: { flex: 1, gap: 2 },
  eventCardTitle: { fontSize: 15 },
  eventCardDesc: { fontSize: 12, marginTop: 1 },
  eventCardMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 3,
    marginTop: 3,
  },
  eventCardMetaText: { fontSize: 11 },

  emptyInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  emptyInlineText: { fontSize: 14 },

  lockedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  lockedText: { fontSize: 14 },

  /* Modal */
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 56 : 36,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 22 },
  closeBtn: { padding: 4 },
  listLoading: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyList: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  emptyText: { fontSize: 16 },

  /* User row */
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowAvatar: { width: 44, height: 44, borderRadius: 22 },
  rowAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  rowName: { fontSize: 14 },
  rowUsername: { fontSize: 12, marginTop: 1 },

  /* Private badge */
  privateBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  privateBadgeText: { fontSize: 11, fontWeight: "600" },
});
