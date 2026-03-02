import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  getBaseUrl,
  getUserAttendingEvents,
  getUserCreatedEvents,
  getUserFollowers,
  getUserFollowing,
  getUserProfile,
  updateProfile,
  uploadProfilePicture,
} from "@/lib/api";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

export default function ProfileScreen() {
  const { user, token, updateUser, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(
    user?.displayName || user?.email?.split("@")[0] || "",
  );
  const [bio, setBio] = useState(user?.bio || "");
  const [locationEnabled, setLocationEnabled] = useState<boolean>(
    !!user?.locationEnabled,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [stats, setStats] = useState({
    eventsCreated: 0,
    eventsAttending: 0,
    loading: true,
  });
  const [createdEvents, setCreatedEvents] = useState<any[]>([]);
  const [attendingEvents, setAttendingEvents] = useState<any[]>([]);
  const [activeModal, setActiveModal] = useState<
    "created" | "attending" | "followers" | "following" | null
  >(null);
  const [listUsers, setListUsers] = useState<any[]>([]);
  const [listLoading, setListLoading] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName || user?.email?.split("@")[0] || "");
    setBio(user?.bio || "");
    setLocationEnabled(!!user?.locationEnabled);
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [token]),
  );

  const loadStats = async () => {
    if (!token) return;
    try {
      const [created, attending, profile] = await Promise.all([
        getUserCreatedEvents(token),
        getUserAttendingEvents(token),
        user?.id
          ? getUserProfile(user.id, token).catch(() => null)
          : Promise.resolve(null),
      ]);
      setCreatedEvents(created.events || []);
      setAttendingEvents(attending.events || []);
      setStats({
        eventsCreated: created.events?.length || 0,
        eventsAttending: attending.events?.length || 0,
        loading: false,
      });
      if (profile?.user) {
        setFollowersCount(profile.user.followersCount || 0);
        setFollowingCount(profile.user.followingCount || 0);
      }
    } catch (error) {
      console.error("Error loading stats:", error);
      setStats({ eventsCreated: 0, eventsAttending: 0, loading: false });
    }
  };

  const openFollowList = async (type: "followers" | "following") => {
    if (!user?.id || !token) return;
    setActiveModal(type);
    setListLoading(true);
    setListUsers([]);
    try {
      if (type === "followers") {
        const res = await getUserFollowers(user.id, token);
        setListUsers(res.followers);
      } else {
        const res = await getUserFollowing(user.id, token);
        setListUsers(res.following);
      }
    } catch {
      Alert.alert("Error", "Could not load list");
    } finally {
      setListLoading(false);
    }
  };

  const handlePickImage = async () => {
    try {
      // Request permission
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please grant permission to access your photos",
        );
        return;
      }

      // Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) return;

      setIsUploadingImage(true);
      const imageUri = result.assets[0].uri;

      // Upload to server
      if (!token) throw new Error("Not authenticated");
      const uploadResult = await uploadProfilePicture(imageUri, token);

      // Update profile with new picture URL
      const fullUrl = uploadResult.url.startsWith("http")
        ? uploadResult.url
        : `${getBaseUrl()}${uploadResult.url} `;

      const resp = await updateProfile(
        {
          username: user?.username || "",
          displayName: displayName || "",
          bio: bio || null,
          interests: user?.interests || [],
          profilePicture: fullUrl,
          locationEnabled,
        },
        token,
      );

      updateUser(resp.user);
      Alert.alert("Success!", "Profile picture updated!");
    } catch (error: any) {
      console.error("Error updating profile picture:", error);
      Alert.alert("Error", error.message || "Failed to update profile picture");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsLoading(true);
    try {
      if (!token) throw new Error("You must be signed in");
      const trimmedDisplayName = (displayName || "").trim();
      const username = (user?.username || "").trim();
      if (!username || !trimmedDisplayName) {
        throw new Error("Missing username or display name");
      }
      const resp = await updateProfile(
        {
          username,
          displayName: trimmedDisplayName,
          bio: (bio || "").trim() || null,
          interests: user?.interests || [],
          profilePicture: user?.profilePicture || null,
          locationEnabled,
        },
        token,
      );
      updateUser(resp.user);
      Alert.alert("Success!", "Profile updated successfully!");
      setIsEditing(false);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.message || "Failed to update profile. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  return (
    <Animated.View
      entering={FadeIn.duration(800)}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Header - Matching other tabs */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View>
          <ThemedText style={styles.headerTitle} type="title">
            Profile
          </ThemedText>
          <ThemedText style={styles.headerSubtitle}>
            Manage your account and preferences
          </ThemedText>
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {isEditing && (
            <Pressable
              onPress={() => setIsEditing(false)}
              style={[
                styles.editIconButton,
                { backgroundColor: colors.background },
              ]}
            >
              <IconSymbol name="xmark" size={20} color={colors.text} />
            </Pressable>
          )}
          <Pressable
            onPress={() => setShowMenu(true)}
            style={[
              styles.editIconButton,
              { backgroundColor: colors.primary + "20" },
            ]}
          >
            <IconSymbol
              name="line.3.horizontal"
              size={20}
              color={colors.primary}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(600)}
          style={[styles.profileCard, { backgroundColor: colors.card }]}
        >
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <Pressable
              onPress={isEditing ? handlePickImage : undefined}
              disabled={!isEditing || isUploadingImage}
            >
              <View
                style={[
                  styles.avatarContainer,
                  { borderColor: colors.primary },
                ]}
              >
                {user?.profilePicture ? (
                  <Image
                    source={{
                      uri: (user.profilePicture || "").startsWith("/")
                        ? `${getBaseUrl()}${user.profilePicture}`
                        : user.profilePicture || "",
                    }}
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
                {/* Upload overlay - only show in edit mode */}
                {isEditing && (
                  <View
                    style={[
                      styles.avatarOverlay,
                      { backgroundColor: "rgba(0,0,0,0.5)" },
                    ]}
                  >
                    {isUploadingImage ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <IconSymbol name="pencil" size={24} color="#FFF" />
                    )}
                  </View>
                )}
              </View>
            </Pressable>

            <View style={styles.profileInfo}>
              <ThemedText
                style={[
                  styles.displayName,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                {displayName || "User"}
              </ThemedText>
              {user?.username && (
                <ThemedText style={styles.username}>
                  @{user.username}
                </ThemedText>
              )}
              {user?.email && (
                <ThemedText style={styles.email}>{user.email}</ThemedText>
              )}
            </View>
          </View>

          {/* Bio Section */}
          {!isEditing && bio && (
            <View style={styles.bioSection}>
              <ThemedText style={[styles.bio, { fontFamily: Fonts.body }]}>
                {bio}
              </ThemedText>
            </View>
          )}

          {/* Follow Stats Section */}
          {!isEditing && (
            <View
              style={[styles.followStatsGroup, { borderColor: colors.border }]}
            >
              <Pressable
                style={styles.followStatItem}
                onPress={() => openFollowList("followers")}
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
                onPress={() => openFollowList("following")}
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
          )}
        </Animated.View>

        {/* Edit Form Modal */}
        {isEditing && (
          <Animated.View
            entering={FadeInDown.delay(200).duration(600)}
            style={[
              styles.editCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.editHeader}>
              <IconSymbol
                name="pencil.circle.fill"
                size={24}
                color={colors.primary}
              />
              <ThemedText
                style={[styles.editTitle, { fontFamily: Fonts.displayRegular }]}
              >
                Edit Profile
              </ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Display Name
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    fontFamily: Fonts.body,
                  },
                ]}
                placeholder="Enter display name"
                placeholderTextColor={colors.tabIconDefault}
                value={displayName}
                onChangeText={setDisplayName}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Bio
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    fontFamily: Fonts.body,
                  },
                ]}
                placeholder="Tell us about yourself..."
                placeholderTextColor={colors.tabIconDefault}
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
              />
            </View>

            <View style={styles.toggleContainer}>
              <View style={styles.toggleLeft}>
                <IconSymbol
                  name="location.fill"
                  size={20}
                  color={colors.primary}
                />
                <View>
                  <ThemedText
                    style={[styles.toggleLabel, { fontFamily: Fonts.bodyBold }]}
                  >
                    Location Services
                  </ThemedText>
                  <ThemedText style={styles.toggleSubtext}>
                    Enable to find nearby events
                  </ThemedText>
                </View>
              </View>
              <Switch
                value={locationEnabled}
                onValueChange={setLocationEnabled}
                trackColor={{
                  false: colors.border,
                  true: colors.primary + "60",
                }}
                thumbColor={
                  locationEnabled ? colors.primary : colors.tabIconDefault
                }
              />
            </View>

            <View style={styles.editActions}>
              <ModernButton
                title="Cancel"
                onPress={() => {
                  setIsEditing(false);
                  setDisplayName(
                    user?.displayName || user?.email?.split("@")[0] || "",
                  );
                  setBio(user?.bio || "");
                  setLocationEnabled(!!user?.locationEnabled);
                }}
                variant="secondary"
                size="medium"
                style={styles.actionButton}
              />
              <ModernButton
                title={isLoading ? "Saving..." : "Save"}
                onPress={handleSaveProfile}
                variant="primary"
                size="medium"
                disabled={isLoading}
                style={[
                  styles.actionButton,
                  { backgroundColor: colors.primary },
                ]}
              />
            </View>
          </Animated.View>
        )}

        {/* Stats Section */}
        <Animated.View
          entering={FadeInDown.delay(300).duration(600)}
          style={[styles.statsCard, { backgroundColor: colors.card }]}
        >
          <View style={styles.statsHeader}>
            <IconSymbol
              name="chart.bar.fill"
              size={20}
              color={colors.primary}
            />
            <ThemedText
              style={[styles.statsTitle, { fontFamily: Fonts.displayRegular }]}
            >
              Activity
            </ThemedText>
          </View>

          {stats.loading ? (
            <View style={styles.statsLoading}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <View style={styles.statsGrid}>
              <Pressable
                style={[
                  styles.statItem,
                  { backgroundColor: colors.background },
                ]}
                onPress={() => setActiveModal("created")}
              >
                <IconSymbol
                  name="plus.circle.fill"
                  size={32}
                  color={colors.primary}
                />
                <ThemedText
                  style={[
                    styles.statValue,
                    { color: colors.primary, fontFamily: Fonts.displayRegular },
                  ]}
                >
                  {stats.eventsCreated}
                </ThemedText>
                <ThemedText
                  style={[styles.statLabel, { fontFamily: Fonts.body }]}
                >
                  Events Created
                </ThemedText>
              </Pressable>

              <Pressable
                style={[
                  styles.statItem,
                  { backgroundColor: colors.background },
                ]}
                onPress={() => setActiveModal("attending")}
              >
                <IconSymbol
                  name="checkmark.circle.fill"
                  size={32}
                  color={colors.secondary}
                />
                <ThemedText
                  style={[
                    styles.statValue,
                    {
                      color: colors.secondary,
                      fontFamily: Fonts.displayRegular,
                    },
                  ]}
                >
                  {stats.eventsAttending}
                </ThemedText>
                <ThemedText
                  style={[styles.statLabel, { fontFamily: Fonts.body }]}
                >
                  Events Attending
                </ThemedText>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Dropdown Menu Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <Pressable
          style={styles.menuOverlay}
          onPress={() => setShowMenu(false)}
        >
          <View
            style={[
              styles.menuContainer,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                setIsEditing(true);
              }}
            >
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: colors.primary + "20" },
                ]}
              >
                <IconSymbol name="pencil" size={18} color={colors.primary} />
              </View>
              <ThemedText
                style={[styles.menuItemText, { fontFamily: Fonts.body }]}
              >
                Edit Profile
              </ThemedText>
            </Pressable>

            <View
              style={[styles.menuDivider, { backgroundColor: colors.border }]}
            />

            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                router.push("/settings");
              }}
            >
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: colors.secondary + "20" },
                ]}
              >
                <IconSymbol name="gear" size={18} color={colors.secondary} />
              </View>
              <ThemedText
                style={[styles.menuItemText, { fontFamily: Fonts.body }]}
              >
                Settings
              </ThemedText>
            </Pressable>

            <View
              style={[styles.menuDivider, { backgroundColor: colors.border }]}
            />

            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                handleSignOut();
              }}
            >
              <View
                style={[styles.menuIconWrap, { backgroundColor: "#EF444420" }]}
              >
                <IconSymbol
                  name="rectangle.portrait.and.arrow.right"
                  size={18}
                  color="#EF4444"
                />
              </View>
              <ThemedText
                style={[
                  styles.menuItemText,
                  { fontFamily: Fonts.body, color: "#EF4444" },
                ]}
              >
                Sign Out
              </ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Events Modal */}
      <Modal
        visible={activeModal === "created" || activeModal === "attending"}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveModal(null)}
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
              {activeModal === "created"
                ? "Events Created"
                : "Events Attending"}
            </ThemedText>
            <Pressable
              onPress={() => setActiveModal(null)}
              style={styles.closeButton}
            >
              <IconSymbol
                name="xmark.circle.fill"
                size={28}
                color={colors.icon}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalContent}
            showsVerticalScrollIndicator={false}
          >
            {(activeModal === "created" ? createdEvents : attendingEvents)
              .length > 0 ? (
              (activeModal === "created" ? createdEvents : attendingEvents).map(
                (evt: any, index: number) => (
                  <Pressable
                    key={index}
                    style={[
                      styles.eventCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => {
                      setActiveModal(null);
                      router.push(`/event-detail?eventId=${evt._id || evt.id}`);
                    }}
                  >
                    <View style={styles.eventInfo}>
                      <ThemedText
                        style={[
                          styles.eventName,
                          { fontFamily: Fonts.bodyBold },
                        ]}
                      >
                        {evt.title || "Untitled Event"}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.eventDate,
                          { color: colors.icon, fontFamily: Fonts.body },
                        ]}
                      >
                        {new Date(evt.date).toLocaleDateString()} at {evt.time}
                      </ThemedText>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          marginTop: 4,
                          gap: 4,
                        }}
                      >
                        <IconSymbol
                          name="location.fill"
                          size={12}
                          color={colors.icon}
                        />
                        <ThemedText
                          style={[
                            styles.eventLocation,
                            { color: colors.icon, fontFamily: Fonts.body },
                          ]}
                          numberOfLines={1}
                        >
                          {evt.location}
                        </ThemedText>
                      </View>
                    </View>
                    <IconSymbol
                      name="chevron.right"
                      size={20}
                      color={colors.icon}
                    />
                  </Pressable>
                ),
              )
            ) : (
              <View style={styles.emptyState}>
                <IconSymbol
                  name={
                    activeModal === "created"
                      ? "calendar.badge.plus"
                      : "calendar.badge.checkmark"
                  }
                  size={48}
                  color={colors.icon}
                />
                <ThemedText
                  style={[
                    styles.emptyText,
                    { color: colors.icon, fontFamily: Fonts.body },
                  ]}
                >
                  {activeModal === "created"
                    ? "No events created yet"
                    : "Not attending any events"}
                </ThemedText>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Follow List Modal */}
      <Modal
        visible={activeModal === "followers" || activeModal === "following"}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveModal(null)}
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
              {activeModal === "followers" ? "Followers" : "Following"}
            </ThemedText>
            <Pressable
              onPress={() => setActiveModal(null)}
              style={styles.closeButton}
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
            <View style={styles.emptyState}>
              <IconSymbol name="person.2" size={48} color={colors.icon} />
              <ThemedText
                style={[
                  styles.emptyText,
                  { color: colors.icon, fontFamily: Fonts.body },
                ]}
              >
                {activeModal === "followers"
                  ? "No followers yet"
                  : "Not following anyone"}
              </ThemedText>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {listUsers.map((u: any, i: number) => {
                const pic = u.profilePicture?.startsWith("/")
                  ? `${getBaseUrl()}${u.profilePicture}`
                  : u.profilePicture;
                return (
                  <Pressable
                    key={u._id || i}
                    style={[
                      styles.userRow,
                      { borderBottomColor: colors.border },
                    ]}
                    onPress={() => {
                      setActiveModal(null);
                      router.push(`/user-profile?userId=${u._id}`);
                    }}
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
                          style={{
                            color: colors.primary,
                            fontWeight: "700",
                            fontSize: 16,
                          }}
                        >
                          {(u.displayName ||
                            u.username ||
                            "?")[0].toUpperCase()}
                        </ThemedText>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <ThemedText
                        style={[styles.rowName, { fontFamily: Fonts.bodyBold }]}
                      >
                        {u.displayName || u.username}
                      </ThemedText>
                      {u.username && (
                        <ThemedText
                          style={[styles.rowUsername, { color: colors.icon }]}
                        >
                          @{u.username}
                        </ThemedText>
                      )}
                    </View>
                    <IconSymbol
                      name="chevron.right"
                      size={18}
                      color={colors.icon}
                    />
                  </Pressable>
                );
              })}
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
  headerTitle: { fontSize: 28 },
  headerSubtitle: { fontSize: 14, opacity: 0.6, marginTop: 4 },
  editIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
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
  avatarOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 50,
  },
  profileInfo: { alignItems: "center", gap: 4 },
  displayName: { fontSize: 24, fontWeight: "600" },
  username: { fontSize: 14, opacity: 0.7 },
  email: { fontSize: 13, opacity: 0.5 },
  bioSection: { paddingTop: 8 },
  bio: { fontSize: 14, lineHeight: 20, textAlign: "center", opacity: 0.8 },
  followStatsGroup: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 8,
  },
  followStatItem: { alignItems: "center", flex: 1 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32 },
  followStatValue: { fontSize: 20, fontWeight: "700" },
  followStatLabel: { fontSize: 12, marginTop: 4, fontWeight: "600" },
  editCard: { borderRadius: 16, padding: 20, gap: 20, borderWidth: 1 },
  editHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  editTitle: { fontSize: 20 },
  inputGroup: { gap: 8 },
  inputLabel: { fontSize: 14 },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    minHeight: 48,
  },
  textArea: { minHeight: 100, textAlignVertical: "top", paddingTop: 12 },
  toggleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  toggleLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  toggleLabel: { fontSize: 14 },
  toggleSubtext: { fontSize: 12, opacity: 0.6, marginTop: 2 },
  editActions: { flexDirection: "row", gap: 12, marginTop: 8 },
  actionButton: { flex: 1 },
  statsCard: { borderRadius: 16, padding: 20, gap: 16 },
  statsHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  statsTitle: { fontSize: 18 },
  statsLoading: { paddingVertical: 20, alignItems: "center" },
  statsGrid: { flexDirection: "row", gap: 12 },
  statItem: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    gap: 8,
  },
  statValue: { fontSize: 28, fontWeight: "bold" },
  statLabel: { fontSize: 12, opacity: 0.7, textAlign: "center" },
  settingsSection: { marginTop: 8 },
  settingsButton: { borderWidth: 1.5 },
  signOutSection: { marginTop: 8 },
  signOutButton: { borderWidth: 1.5 },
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
  closeButton: { padding: 4 },
  modalContent: { flex: 1, padding: 20 },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    gap: 16,
  },
  emptyText: { fontSize: 16 },
  eventCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  eventInfo: { flex: 1, gap: 4 },
  eventName: { fontSize: 16 },
  eventDate: { fontSize: 14 },
  eventLocation: { fontSize: 12 },
  // follow list modal
  listLoading: { flex: 1, justifyContent: "center", alignItems: "center" },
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
  menuOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  menuContainer: {
    position: "absolute",
    top: Platform.OS === "ios" ? 100 : 80,
    right: 20,
    width: 220,
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 12,
    borderRadius: 8,
  },
  menuIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemText: {
    fontSize: 16,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
    marginHorizontal: 8,
  },
});
