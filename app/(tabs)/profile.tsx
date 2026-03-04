import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useStory } from "@/contexts/StoryContext";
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
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

export default function ProfileScreen() {
  const { user, token, updateUser, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { openStory } = useStory();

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
    } catch {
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
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please grant permission to access your photos",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      setIsUploadingImage(true);
      const imageUri = result.assets[0].uri;
      if (!token) throw new Error("Not authenticated");
      const uploadResult = await uploadProfilePicture(imageUri, token);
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
      Alert.alert("Done!", "Profile picture updated!");
    } catch (error: any) {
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
      if (!username || !trimmedDisplayName)
        throw new Error("Missing username or display name");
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
      Alert.alert("Saved!", "Profile updated.");
      setIsEditing(false);
    } catch (error: any) {
      Alert.alert("Error", error?.message || "Failed to update profile.");
    } finally {
      setIsLoading(false);
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setDisplayName(user?.displayName || user?.email?.split("@")[0] || "");
    setBio(user?.bio || "");
    setLocationEnabled(!!user?.locationEnabled);
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  const avatarUri = user?.profilePicture
    ? user.profilePicture.startsWith("/")
      ? `${getBaseUrl()}${user.profilePicture}`
      : user.profilePicture
    : null;

  return (
    <Animated.View
      entering={FadeIn.duration(500)}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* ─── Header ─── */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[styles.headerAccent, { backgroundColor: colors.primary }]}
        />
        <ThemedText style={styles.headerTitle}>Profile</ThemedText>
        <View style={{ flex: 1 }} />
        {isEditing && (
          <TouchableOpacity
            onPress={cancelEdit}
            style={[styles.headerBtn, { backgroundColor: colors.background }]}
          >
            <IconSymbol name="xmark" size={17} color={colors.text} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => setShowMenu(true)}
          style={[styles.headerBtn, { backgroundColor: colors.primary + "20" }]}
        >
          <IconSymbol
            name="line.3.horizontal"
            size={17}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── Profile Card ─── */}
        <Animated.View
          entering={FadeInDown.delay(80).duration(400)}
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Avatar + Info row */}
          <View style={styles.avatarRow}>
            <Pressable
              onPress={
                isEditing
                  ? handlePickImage
                  : () => user?.id && openStory(user.id)
              }
              disabled={isUploadingImage}
            >
              <View style={[styles.avatar, { borderColor: colors.primary }]}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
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
                {isEditing && (
                  <View style={styles.avatarOverlay}>
                    {isUploadingImage ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <IconSymbol name="pencil" size={16} color="#fff" />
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
                <ThemedText
                  style={[styles.username, { color: colors.tabIconDefault }]}
                >
                  @{user.username}
                </ThemedText>
              )}
              {bio && !isEditing && (
                <ThemedText
                  style={[styles.bio, { color: colors.tabIconDefault }]}
                  numberOfLines={2}
                >
                  {bio}
                </ThemedText>
              )}
            </View>
          </View>

          {/* Stats strip (follow + events) */}
          {!isEditing && (
            <View style={[styles.statsStrip, { borderColor: colors.border }]}>
              <Pressable
                style={styles.statCell}
                onPress={() => openFollowList("followers")}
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
                onPress={() => openFollowList("following")}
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

              <Pressable
                style={styles.statCell}
                onPress={() => setActiveModal("created")}
              >
                {stats.loading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <ThemedText
                    style={[
                      styles.statNum,
                      {
                        fontFamily: Fonts.displayRegular,
                        color: colors.primary,
                      },
                    ]}
                  >
                    {stats.eventsCreated}
                  </ThemedText>
                )}
                <ThemedText
                  style={[styles.statLbl, { color: colors.tabIconDefault }]}
                >
                  Created
                </ThemedText>
              </Pressable>

              <View
                style={[styles.statDivider, { backgroundColor: colors.border }]}
              />

              <Pressable
                style={styles.statCell}
                onPress={() => setActiveModal("attending")}
              >
                {stats.loading ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <ThemedText
                    style={[
                      styles.statNum,
                      {
                        fontFamily: Fonts.displayRegular,
                        color: colors.primary,
                      },
                    ]}
                  >
                    {stats.eventsAttending}
                  </ThemedText>
                )}
                <ThemedText
                  style={[styles.statLbl, { color: colors.tabIconDefault }]}
                >
                  Going
                </ThemedText>
              </Pressable>
            </View>
          )}

          {/* Edit form — inline in the same card */}
          {isEditing && (
            <View style={styles.editForm}>
              {/* Display Name */}
              <View style={styles.fieldRow}>
                <ThemedText
                  style={[styles.fieldLabel, { color: colors.tabIconDefault }]}
                >
                  Name
                </ThemedText>
                <TextInput
                  style={[
                    styles.fieldInput,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                    },
                  ]}
                  placeholder="Display name"
                  placeholderTextColor={colors.tabIconDefault}
                  value={displayName}
                  onChangeText={setDisplayName}
                  returnKeyType="next"
                />
              </View>

              {/* Bio */}
              <View style={styles.fieldRow}>
                <ThemedText
                  style={[styles.fieldLabel, { color: colors.tabIconDefault }]}
                >
                  Bio
                </ThemedText>
                <TextInput
                  style={[
                    styles.fieldInput,
                    styles.fieldTextArea,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                    },
                  ]}
                  placeholder="Tell us about yourself…"
                  placeholderTextColor={colors.tabIconDefault}
                  value={bio}
                  onChangeText={setBio}
                  multiline
                  numberOfLines={3}
                />
              </View>

              {/* Location toggle */}
              <View style={styles.toggleRow}>
                <View style={styles.toggleLeft}>
                  <IconSymbol
                    name="location.fill"
                    size={16}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[styles.toggleLabel, { fontFamily: Fonts.bodyBold }]}
                  >
                    Location Services
                  </ThemedText>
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

              {/* Save / Cancel */}
              <View style={styles.editActions}>
                <Pressable
                  onPress={cancelEdit}
                  style={[
                    styles.editActBtn,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <ThemedText
                    style={[styles.editActText, { color: colors.text }]}
                  >
                    Cancel
                  </ThemedText>
                </Pressable>
                <Pressable
                  onPress={handleSaveProfile}
                  disabled={isLoading}
                  style={[
                    styles.editActBtn,
                    styles.editActPrimary,
                    {
                      backgroundColor: colors.primary,
                      opacity: isLoading ? 0.7 : 1,
                    },
                  ]}
                >
                  <ThemedText style={[styles.editActText, { color: "#fff" }]}>
                    {isLoading ? "Saving…" : "Save"}
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          )}
        </Animated.View>

        {/* ─── My Events ─── */}
        {!isEditing && (
          <Animated.View entering={FadeInDown.delay(160).duration(400)}>
            {/* Section header */}
            <View style={styles.sectionHeader}>
              <View style={styles.sectionAccent} />
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                My Events
              </ThemedText>
              <View style={{ flex: 1 }} />
              <Pressable
                onPress={() => setActiveModal("created")}
                style={[styles.sectionBtn, { borderColor: colors.border }]}
              >
                <ThemedText
                  style={[
                    styles.sectionBtnText,
                    { color: colors.tabIconDefault },
                  ]}
                >
                  See all
                </ThemedText>
              </Pressable>
            </View>

            {stats.loading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={{ marginTop: 20 }}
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
                  size={32}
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
                  {/* Date badge */}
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

                  {/* Info */}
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

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ─── Dropdown menu ─── */}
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
              styles.menuBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {[
              {
                icon: "pencil" as const,
                label: "Edit Profile",
                color: colors.primary,
                onPress: () => {
                  setShowMenu(false);
                  setIsEditing(true);
                },
              },
              {
                icon: "gear" as const,
                label: "Settings",
                color: colors.primary,
                onPress: () => {
                  setShowMenu(false);
                  router.push("/settings");
                },
              },
              {
                icon: "rectangle.portrait.and.arrow.right" as const,
                label: "Sign Out",
                color: "#EF4444",
                onPress: () => {
                  setShowMenu(false);
                  handleSignOut();
                },
              },
            ].map((item, i, arr) => (
              <View key={item.label}>
                <Pressable style={styles.menuItem} onPress={item.onPress}>
                  <View
                    style={[
                      styles.menuIcon,
                      { backgroundColor: item.color + "20" },
                    ]}
                  >
                    <IconSymbol name={item.icon} size={16} color={item.color} />
                  </View>
                  <ThemedText
                    style={[
                      styles.menuText,
                      {
                        color:
                          item.label === "Sign Out" ? "#EF4444" : colors.text,
                      },
                    ]}
                  >
                    {item.label}
                  </ThemedText>
                </Pressable>
                {i < arr.length - 1 && (
                  <View
                    style={[
                      styles.menuDivider,
                      { backgroundColor: colors.border },
                    ]}
                  />
                )}
              </View>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* ─── Events Modal (created / attending) ─── */}
      <Modal
        visible={activeModal === "created" || activeModal === "attending"}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveModal(null)}
      >
        <View
          style={[
            styles.sheetContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <View
            style={[styles.sheetHeader, { borderBottomColor: colors.border }]}
          >
            <ThemedText
              style={[styles.sheetTitle, { fontFamily: Fonts.displayRegular }]}
            >
              {activeModal === "created"
                ? "Events Created"
                : "Events Attending"}
            </ThemedText>
            <Pressable
              onPress={() => setActiveModal(null)}
              style={styles.sheetClose}
            >
              <IconSymbol
                name="xmark.circle.fill"
                size={26}
                color={colors.tabIconDefault}
              />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.sheetBody}
            showsVerticalScrollIndicator={false}
          >
            {(activeModal === "created" ? createdEvents : attendingEvents)
              .length > 0 ? (
              (activeModal === "created" ? createdEvents : attendingEvents).map(
                (evt: any, i: number) => (
                  <Pressable
                    key={i}
                    style={[
                      styles.eventRow,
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
                          styles.eventTitle,
                          { fontFamily: Fonts.bodyBold },
                        ]}
                        numberOfLines={1}
                      >
                        {evt.title || "Untitled Event"}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.eventMeta,
                          { color: colors.tabIconDefault },
                        ]}
                      >
                        {new Date(evt.date).toLocaleDateString()} · {evt.time}
                      </ThemedText>
                      {evt.location && (
                        <View style={styles.eventLocRow}>
                          <IconSymbol
                            name="location.fill"
                            size={11}
                            color={colors.tabIconDefault}
                          />
                          <ThemedText
                            style={[
                              styles.eventLoc,
                              { color: colors.tabIconDefault },
                            ]}
                            numberOfLines={1}
                          >
                            {evt.location}
                          </ThemedText>
                        </View>
                      )}
                    </View>
                    <IconSymbol
                      name="chevron.right"
                      size={16}
                      color={colors.tabIconDefault}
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
                  size={40}
                  color={colors.tabIconDefault}
                />
                <ThemedText
                  style={[styles.emptyText, { color: colors.tabIconDefault }]}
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

      {/* ─── Follow List Modal ─── */}
      <Modal
        visible={activeModal === "followers" || activeModal === "following"}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setActiveModal(null)}
      >
        <View
          style={[
            styles.sheetContainer,
            { backgroundColor: colors.background },
          ]}
        >
          <View
            style={[styles.sheetHeader, { borderBottomColor: colors.border }]}
          >
            <ThemedText
              style={[styles.sheetTitle, { fontFamily: Fonts.displayRegular }]}
            >
              {activeModal === "followers" ? "Followers" : "Following"}
            </ThemedText>
            <Pressable
              onPress={() => setActiveModal(null)}
              style={styles.sheetClose}
            >
              <IconSymbol
                name="xmark.circle.fill"
                size={26}
                color={colors.tabIconDefault}
              />
            </Pressable>
          </View>

          {listLoading ? (
            <View style={styles.sheetLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : listUsers.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol
                name="person.2"
                size={40}
                color={colors.tabIconDefault}
              />
              <ThemedText
                style={[styles.emptyText, { color: colors.tabIconDefault }]}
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
                          styles.rowAvatarFallback,
                          { backgroundColor: colors.primary + "20" },
                        ]}
                      >
                        <ThemedText
                          style={{
                            color: colors.primary,
                            fontWeight: "700",
                            fontSize: 15,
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
                          style={[
                            styles.rowUsername,
                            { color: colors.tabIconDefault },
                          ]}
                        >
                          @{u.username}
                        </ThemedText>
                      )}
                    </View>
                    <IconSymbol
                      name="chevron.right"
                      size={16}
                      color={colors.tabIconDefault}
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

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerAccent: { width: 4, height: 22, borderRadius: 2 },
  headerTitle: { fontSize: 20, fontFamily: Fonts.displayRegular },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Scroll */
  scroll: { flex: 1 },
  scrollContent: { padding: 14, gap: 10 },

  /* Profile card */
  card: {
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

  /* Avatar row */
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
    overflow: "hidden",
  },
  avatarImg: { width: "100%", height: "100%" },
  avatarFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.48)",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 36,
  },
  profileInfo: { flex: 1, gap: 2 },
  displayName: { fontSize: 18, fontWeight: "600" },
  username: { fontSize: 13 },
  bio: { fontSize: 12, marginTop: 3, lineHeight: 17 },

  /* Stats strip */
  statsStrip: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statCell: { flex: 1, alignItems: "center", gap: 2 },
  statNum: { fontSize: 18, fontWeight: "700" },
  statLbl: { fontSize: 11 },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28 },

  /* Edit form (inline) */
  editForm: { gap: 10, paddingTop: 4 },
  fieldRow: { gap: 4 },
  fieldLabel: {
    fontSize: 11,
    fontFamily: Fonts.bodyBold,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: Fonts.body,
  },
  fieldTextArea: { minHeight: 70, textAlignVertical: "top" },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  toggleLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  toggleLabel: { fontSize: 14 },
  editActions: { flexDirection: "row", gap: 10, marginTop: 2 },
  editActBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  editActPrimary: { borderWidth: 0 },
  editActText: { fontSize: 14, fontFamily: Fonts.bodyBold },

  /* Menu */
  menuOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.25)" },
  menuBox: {
    position: "absolute",
    top: Platform.OS === "ios" ? 98 : 78,
    right: 16,
    width: 200,
    borderRadius: 14,
    padding: 6,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: { elevation: 5 },
    }),
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 10,
    borderRadius: 8,
  },
  menuIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  menuText: { fontSize: 14, fontFamily: Fonts.body },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 8,
    marginVertical: 2,
  },

  /* Sheets */
  sheetContainer: { flex: 1 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: Platform.OS === "ios" ? 56 : 36,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 20 },
  sheetClose: { padding: 4 },
  sheetBody: { padding: 14, gap: 10, paddingBottom: 40 },
  sheetLoading: { flex: 1, justifyContent: "center", alignItems: "center" },

  /* Event rows */
  eventRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  eventInfo: { flex: 1, gap: 3 },
  eventTitle: { fontSize: 15 },
  eventMeta: { fontSize: 12 },
  eventLocRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  eventLoc: { fontSize: 12, flex: 1 },

  /* Empty state */
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: { fontSize: 15 },

  /* Follow list rows */
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowAvatar: { width: 44, height: 44, borderRadius: 22 },
  rowAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  rowName: { fontSize: 14 },
  rowUsername: { fontSize: 12, marginTop: 1 },

  /* ─── My Events inline section ─── */
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
  },
  sectionAccent: {
    width: 3,
    height: 18,
    borderRadius: 2,
    backgroundColor: "#EAB308", // primary yellow – matches app accent
  },
  sectionTitle: { fontSize: 17 },
  sectionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  sectionBtnText: { fontSize: 12 },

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
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  emptyInlineText: { fontSize: 14 },
});
