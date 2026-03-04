import { CameraScreen } from "@/components/camera-screen";
import { StoryEditScreen } from "@/components/story-edit-screen";
import { StoryViewerScreen } from "@/components/story-viewer-screen";
import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
    Event,
    getBaseUrl,
    getEvents,
    getNotifications,
    getStoryFeed,
    StoryGroup,
} from "@/lib/api";
import * as Location from "expo-location";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    FadeIn,
    runOnJS,
    SlideInUp,
    SlideOutUp,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Swipe distance threshold to trigger camera open
const SWIPE_THRESHOLD = 60;

export default function HomeScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const navigation = useNavigation();

  // ── Camera state ──────────────────────────────────────────────────────────
  const [cameraOpen, setCameraOpen] = useState(false);
  const [storyDraft, setStoryDraft] = useState<string | null>(null);
  const [storyFeed, setStoryFeed] = useState<StoryGroup[]>([]);
  const [activeStoryGroup, setActiveStoryGroup] = useState<StoryGroup | null>(
    null,
  );

  // Hide tab bar when camera or story viewer is open
  useEffect(() => {
    navigation.setOptions({
      tabBarStyle: {
        display: cameraOpen || activeStoryGroup ? "none" : "flex",
      },
    });
  }, [cameraOpen, activeStoryGroup, navigation]);

  // Swipe-right on the home screen opens the camera (like Instagram)
  const panGesture = Gesture.Pan()
    .activeOffsetX([SWIPE_THRESHOLD, 9999]) // only trigger on rightward swipes
    .failOffsetY([-5, 5]) // fail immediately on vertical scroll so ScrollView can take over
    .onEnd((e) => {
      if (e.translationX > SWIPE_THRESHOLD) {
        runOnJS(setCameraOpen)(true);
      }
    });

  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [radius, setRadius] = useState(10); // Default 10km
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  // Temp state — only applied when user taps "Apply"
  const [tempRadius, setTempRadius] = useState("10");
  const [tempTags, setTempTags] = useState("");
  const [tempSelectedTags, setTempSelectedTags] = useState<string[]>([]);

  const radiusInputRef = useRef<TextInput>(null);
  const tagsInputRef = useRef<TextInput>(null);

  // Notification alert floater
  const [newNotifCount, setNewNotifCount] = useState(0);
  const [showNotifAlert, setShowNotifAlert] = useState(false);
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const prevUnreadRef = useRef<number | null>(null);
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const dismissAlert = useCallback(() => {
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    setShowNotifAlert(false);
  }, []);

  const pollNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getNotifications(token);
      const unreadCount = res.notifications.filter((n) => !n.read).length;
      setHasUnreadNotifications(unreadCount > 0);
      if (
        prevUnreadRef.current !== null &&
        unreadCount > prevUnreadRef.current
      ) {
        const diff = unreadCount - prevUnreadRef.current;
        setNewNotifCount(diff);
        setShowNotifAlert(true);
        if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
        alertTimerRef.current = setTimeout(
          () => setShowNotifAlert(false),
          4000,
        );
      }
      prevUnreadRef.current = unreadCount;
    } catch {
      // silent
    }
  }, [token]);

  // Start polling on mount, stop on unmount
  useEffect(() => {
    pollNotifications();
    pollIntervalRef.current = setInterval(pollNotifications, 30_000);
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, [pollNotifications]);

  // Common tags
  const commonTags = [
    "sports",
    "music",
    "food",
    "tech",
    "art",
    "gaming",
    "networking",
    "outdoor",
  ];

  // Request location permission and get current location
  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError(
          "Location permission denied. Please enable location to see nearby events.",
        );
        setLoading(false);
        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };
      setLocation(coords);
      return coords;
    } catch (err) {
      console.error("Error getting location:", err);
      setError("Failed to get your location. Please try again.");
      setLoading(false);
      return null;
    }
  };

  // Fetch events based on location and filters
  const fetchEvents = async (coords?: {
    latitude: number;
    longitude: number;
  }) => {
    try {
      const locationToUse = coords || location;
      if (!locationToUse) {
        setError("Location not available");
        return;
      }

      const response = await getEvents({
        latitude: locationToUse.latitude,
        longitude: locationToUse.longitude,
        radius,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
        limit: 50,
      });

      setEvents(response.events);
      setError(null);
    } catch (err: any) {
      console.error("Error fetching events:", err);
      setError(err.message || "Failed to fetch events");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchStories = async () => {
    if (!token) return;
    try {
      const res = await getStoryFeed(token);
      setStoryFeed(res.feed);
    } catch (err: any) {
      console.log("Failed to fetch stories:", err);
    }
  };

  // Initial load
  useEffect(() => {
    (async () => {
      const coords = await getLocation();
      if (coords) {
        await fetchEvents(coords);
      }
      fetchStories();
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      pollNotifications();
      if (location) {
        setLoading(true);
        fetchEvents();
      }
      fetchStories();
    }, [radius, selectedTags, location, pollNotifications]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const coords = await getLocation();
    if (coords) {
      await fetchEvents(coords);
    }
    fetchStories();
  }, [radius, selectedTags]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const openFilterModal = () => {
    setTempRadius(radius.toString());
    setTempTags(selectedTags.filter((t) => !commonTags.includes(t)).join(", "));
    setTempSelectedTags([...selectedTags]);
    setFilterModalVisible(true);
  };

  const applyFilters = () => {
    Keyboard.dismiss();
    let finalRadius = parseInt(tempRadius, 10);
    if (isNaN(finalRadius) || finalRadius < 1) finalRadius = 10;
    if (finalRadius > 100) finalRadius = 100;
    setRadius(finalRadius);

    // Merge common tag selections with any custom typed tags
    const customTagList = tempTags
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t);
    const merged = Array.from(new Set([...tempSelectedTags, ...customTagList]));
    setSelectedTags(merged);
    setFilterModalVisible(false);
  };

  const resetFilters = () => {
    Keyboard.dismiss();
    setTempRadius("10");
    setTempTags("");
    setTempSelectedTags([]);
    setRadius(10);
    setSelectedTags([]);
    setFilterModalVisible(false);
  };

  const toggleTempTag = (tag: string) => {
    setTempSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  return (
    <>
      {/* ── Camera Layer (full-screen, covers tab bar when hidden) ── */}
      {cameraOpen && (
        <View
          style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}
        >
          <CameraScreen
            onClose={() => setCameraOpen(false)}
            onPhoto={(uri) => {
              setCameraOpen(false);
              setStoryDraft(uri);
            }}
          />
        </View>
      )}

      {/* ── Story Edit Layer ── */}
      {storyDraft && (
        <StoryEditScreen
          uri={storyDraft}
          onCancel={() => setStoryDraft(null)}
          onUploadSuccess={() => {
            setStoryDraft(null);
            fetchStories();
          }}
        />
      )}

      {/* ── Story Viewer Layer ── */}
      {activeStoryGroup && (
        <StoryViewerScreen
          storyGroup={activeStoryGroup}
          onClose={() => setActiveStoryGroup(null)}
          onDeleted={() => {
            setActiveStoryGroup(null);
            fetchStories();
          }}
        />
      )}

      {/* ── Home screen with swipe-right gesture ── */}
      <GestureDetector gesture={panGesture}>
        <Animated.View
          entering={FadeIn.duration(800)}
          style={[styles.container, { backgroundColor: colors.background }]}
        >
          {/* New Notification Alert Floater */}
          {showNotifAlert && (
            <Animated.View
              entering={SlideInUp.duration(350).springify()}
              exiting={SlideOutUp.duration(300)}
              style={[styles.notifFloater, { top: insets.top + 12 }]}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.notifFloaterInner}
                onPress={() => {
                  dismissAlert();
                  router.push("/notifications");
                }}
              >
                <View style={styles.notifFloaterDot} />
                <ThemedText style={styles.notifFloaterText}>
                  {newNotifCount === 1
                    ? "1 new notification"
                    : `${newNotifCount} new notifications`}
                </ThemedText>
                <IconSymbol name="xmark" size={12} color="#fff" />
              </TouchableOpacity>
            </Animated.View>
          )}
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: colors.card,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View
              style={[styles.headerAccent, { backgroundColor: colors.primary }]}
            />
            <View style={{ flex: 1 }}>
              <ThemedText style={styles.headerTitle}>Nearby Events</ThemedText>
              <ThemedText
                style={[
                  styles.headerSubtitle,
                  { color: colors.tabIconDefault },
                ]}
              >
                {location
                  ? `Within ${radius}km of you`
                  : "Getting your location…"}
              </ThemedText>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  { backgroundColor: colors.primary + "20" },
                ]}
                onPress={() => router.push("/notifications")}
              >
                <IconSymbol name="bell.fill" size={18} color={colors.primary} />
                {hasUnreadNotifications && (
                  <View style={[styles.badge, { borderColor: colors.card }]} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  { backgroundColor: colors.primary + "20" },
                ]}
                onPress={openFilterModal}
              >
                <IconSymbol
                  name="slider.horizontal.3"
                  size={18}
                  color={colors.primary}
                />
                {selectedTags.length > 0 && (
                  <View
                    style={[
                      styles.filterDot,
                      { backgroundColor: colors.primary },
                    ]}
                  />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Active Filters */}
          {selectedTags.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={[
                styles.tagsContainer,
                {
                  backgroundColor: colors.card,
                  borderBottomColor: colors.border,
                },
              ]}
              contentContainerStyle={styles.tagsContent}
            >
              {selectedTags.map((tag) => (
                <View
                  key={tag}
                  style={[styles.tag, { backgroundColor: colors.primary }]}
                >
                  <ThemedText
                    style={[styles.tagText, { color: colors.background }]}
                  >
                    {tag}
                  </ThemedText>
                  <TouchableOpacity onPress={() => toggleTag(tag)}>
                    <IconSymbol
                      name="xmark.circle.fill"
                      size={16}
                      color={colors.background}
                    />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {/* Events List */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
              />
            }
          >
            {/* Story Feed */}
            {/* We always render this horizontal scrollview now to house the 'Your Story' button */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={[
                styles.storyFeedContainer,
                { borderBottomColor: colors.border },
              ]}
              contentContainerStyle={styles.storyFeedContent}
            >
              {(() => {
                const currentUserStoryGroup = storyFeed.find(
                  (g) => g.user._id === user?.id,
                );
                const otherStories = storyFeed.filter(
                  (g) => g.user._id !== user?.id,
                );

                return (
                  <>
                    {/* ALWAYS show 'Your Story' button */}
                    <TouchableOpacity
                      style={styles.storyCircleContainer}
                      onPress={() => {
                        if (currentUserStoryGroup) {
                          setActiveStoryGroup(currentUserStoryGroup);
                        } else {
                          // open camera
                          setCameraOpen(true);
                        }
                      }}
                    >
                      <View
                        style={[
                          styles.storyCircleRing,
                          currentUserStoryGroup
                            ? { borderColor: colors.primary }
                            : {
                                borderColor: "transparent",
                                borderWidth: 0,
                                width: 58,
                                height: 58,
                              },
                        ]}
                      >
                        <Image
                          source={{
                            uri:
                              user?.profilePicture ||
                              "https://ui-avatars.com/api/?name=" +
                                (user?.username || "You"),
                          }}
                          style={[
                            styles.storyAvatar,
                            !currentUserStoryGroup && {
                              width: 58,
                              height: 58,
                              borderRadius: 29,
                            },
                          ]}
                        />
                        {!currentUserStoryGroup && (
                          <View style={styles.addStoryBadge}>
                            <IconSymbol name="plus" size={12} color="#fff" />
                          </View>
                        )}
                      </View>
                      <ThemedText
                        style={[
                          styles.storyUsername,
                          { opacity: currentUserStoryGroup ? 1 : 0.6 },
                        ]}
                        numberOfLines={1}
                      >
                        Your Story
                      </ThemedText>
                    </TouchableOpacity>

                    {/* Other users' stories */}
                    {otherStories.map((group) => (
                      <TouchableOpacity
                        key={group.user._id}
                        style={styles.storyCircleContainer}
                        onPress={() => {
                          setActiveStoryGroup(group);
                        }}
                      >
                        <View
                          style={[
                            styles.storyCircleRing,
                            { borderColor: colors.primary }, // Or a gradient if possible
                          ]}
                        >
                          <Image
                            source={{
                              uri:
                                group.user.profilePicture ||
                                "https://ui-avatars.com/api/?name=" +
                                  group.user.username,
                            }}
                            style={styles.storyAvatar}
                          />
                        </View>
                        <ThemedText
                          style={styles.storyUsername}
                          numberOfLines={1}
                        >
                          {group.user.username}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </>
                );
              })()}
            </ScrollView>

            {loading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <ThemedText style={styles.loadingText}>
                  Finding events near you...
                </ThemedText>
              </View>
            ) : error ? (
              <View style={styles.centerContainer}>
                <IconSymbol
                  name="exclamationmark.triangle.fill"
                  size={48}
                  color={colors.notification}
                />
                <ThemedText
                  style={[styles.errorText, { color: colors.notification }]}
                >
                  {error}
                </ThemedText>
                <ModernButton
                  title="Try Again"
                  onPress={onRefresh}
                  style={styles.retryButton}
                />
              </View>
            ) : events.length === 0 ? (
              <View style={styles.centerContainer}>
                <IconSymbol
                  name="calendar.badge.exclamationmark"
                  size={48}
                  color={colors.icon}
                />
                <ThemedText style={styles.emptyText}>
                  No events found nearby
                </ThemedText>
                <ThemedText style={styles.emptySubtext}>
                  Try adjusting your radius or filters
                </ThemedText>
              </View>
            ) : (
              events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  colors={colors}
                  router={router}
                />
              ))
            )}
          </ScrollView>

          {/* Filter Modal */}
          <Modal
            visible={filterModalVisible}
            animationType="slide"
            transparent={true}
            statusBarTranslucent
            onRequestClose={() => {
              Keyboard.dismiss();
              setFilterModalVisible(false);
            }}
          >
            <View style={styles.modalOverlay}>
              {/* Tapping the dark backdrop closes the modal */}
              <TouchableOpacity
                style={StyleSheet.absoluteFillObject}
                activeOpacity={1}
                onPress={() => {
                  Keyboard.dismiss();
                  setFilterModalVisible(false);
                }}
              />

              {/* Sheet */}
              <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.modalKAV}
              >
                <View
                  style={[
                    styles.modalContent,
                    { backgroundColor: colors.card },
                  ]}
                >
                  {/* Handle bar */}
                  <View style={styles.handleBar} />

                  {/* Header */}
                  <View style={styles.modalHeader}>
                    <ThemedText style={styles.modalTitle} type="title">
                      Filters
                    </ThemedText>
                    <TouchableOpacity
                      onPress={() => {
                        Keyboard.dismiss();
                        setFilterModalVisible(false);
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <IconSymbol
                        name="xmark.circle.fill"
                        size={28}
                        color={colors.icon}
                      />
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                    contentContainerStyle={styles.modalScrollContent}
                  >
                    {/* Radius */}
                    <View style={styles.filterSection}>
                      <ThemedText
                        style={styles.filterLabel}
                        type="defaultSemiBold"
                      >
                        Radius (km)
                      </ThemedText>
                      <View
                        style={[
                          styles.rawInputContainer,
                          {
                            borderColor: colors.border,
                            backgroundColor: colors.background,
                          },
                        ]}
                      >
                        <TextInput
                          ref={radiusInputRef}
                          style={[styles.rawInput, { color: colors.text }]}
                          value={tempRadius}
                          onChangeText={(text) =>
                            setTempRadius(text.replace(/[^0-9]/g, ""))
                          }
                          keyboardType="number-pad"
                          returnKeyType="done"
                          onSubmitEditing={Keyboard.dismiss}
                          placeholderTextColor={colors.icon}
                          placeholder="10"
                          maxLength={3}
                          selectTextOnFocus
                        />
                        <ThemedText
                          style={[
                            styles.rawInputSuffix,
                            { color: colors.icon },
                          ]}
                        >
                          km
                        </ThemedText>
                      </View>

                      <View style={styles.radiusOptions}>
                        {[5, 10, 20, 50].map((r) => (
                          <TouchableOpacity
                            key={r}
                            style={[
                              styles.radiusOption,
                              { backgroundColor: colors.background },
                              tempRadius === r.toString() && {
                                backgroundColor: colors.primary,
                              },
                            ]}
                            onPress={() => {
                              Keyboard.dismiss();
                              setTempRadius(r.toString());
                            }}
                          >
                            <ThemedText
                              style={[
                                styles.radiusOptionText,
                                {
                                  color:
                                    tempRadius === r.toString()
                                      ? colors.background
                                      : colors.text,
                                },
                              ]}
                            >
                              {r}km
                            </ThemedText>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Common Tags */}
                    <View style={styles.filterSection}>
                      <ThemedText
                        style={styles.filterLabel}
                        type="defaultSemiBold"
                      >
                        Common Tags
                      </ThemedText>
                      <View style={styles.commonTags}>
                        {commonTags.map((tag) => (
                          <TouchableOpacity
                            key={tag}
                            style={[
                              styles.commonTag,
                              { backgroundColor: colors.background },
                              tempSelectedTags.includes(tag) && {
                                backgroundColor: colors.primary,
                              },
                            ]}
                            onPress={() => toggleTempTag(tag)}
                          >
                            <ThemedText
                              style={[
                                styles.commonTagText,
                                {
                                  color: tempSelectedTags.includes(tag)
                                    ? colors.background
                                    : colors.text,
                                },
                              ]}
                            >
                              {tag}
                            </ThemedText>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Custom Tags */}
                    <View style={styles.filterSection}>
                      <ThemedText
                        style={styles.filterLabel}
                        type="defaultSemiBold"
                      >
                        Custom Tags (comma-separated)
                      </ThemedText>
                      <View
                        style={[
                          styles.rawInputContainer,
                          {
                            borderColor: colors.border,
                            backgroundColor: colors.background,
                          },
                        ]}
                      >
                        <TextInput
                          ref={tagsInputRef}
                          style={[
                            styles.rawInput,
                            { color: colors.text, flex: 1 },
                          ]}
                          value={tempTags}
                          onChangeText={setTempTags}
                          placeholder="e.g., hiking, concert, party"
                          placeholderTextColor={colors.icon}
                          returnKeyType="done"
                          onSubmitEditing={Keyboard.dismiss}
                          autoCorrect={false}
                          autoCapitalize="none"
                        />
                      </View>
                    </View>
                  </ScrollView>

                  {/* Action buttons pinned OUTSIDE ScrollView — always visible */}
                  <View
                    style={[
                      styles.modalActions,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <ModernButton
                      title="Reset"
                      onPress={resetFilters}
                      variant="outline"
                      style={styles.modalButton}
                    />
                    <ModernButton
                      title="Apply"
                      onPress={applyFilters}
                      style={styles.modalButton}
                    />
                  </View>
                </View>
              </KeyboardAvoidingView>

              {/* Gap-filler: card color extending to screen bottom edge */}
              <View
                style={{
                  backgroundColor: colors.card,
                  height: Math.max(insets.bottom, 20),
                }}
              />
            </View>
          </Modal>
        </Animated.View>
      </GestureDetector>
    </>
  );
}

function EventCard({
  event,
  colors,
  router,
}: {
  event: Event;
  colors: any;
  router: any;
}) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <TouchableOpacity
      style={[
        styles.eventCard,
        { backgroundColor: colors.card, shadowColor: colors.text },
      ]}
      onPress={() =>
        router.push({
          pathname: "/event-detail",
          params: { eventId: event.id },
        })
      }
      activeOpacity={0.7}
    >
      <View style={styles.eventHeader}>
        <View style={styles.eventHeaderLeft}>
          <ThemedText
            style={styles.eventTitle}
            numberOfLines={1}
            type="defaultSemiBold"
          >
            {event.title}
          </ThemedText>
          <View style={styles.eventMeta}>
            <IconSymbol name="calendar" size={14} color={colors.icon} />
            <ThemedText style={[styles.eventMetaText, { color: colors.icon }]}>
              {formatDate(event.date)} • {event.time}
            </ThemedText>
          </View>
        </View>
        {event.distance !== undefined && (
          <View
            style={[styles.distanceBadge, { backgroundColor: colors.primary }]}
          >
            <ThemedText
              style={[styles.distanceText, { color: colors.background }]}
            >
              {event.distance}km
            </ThemedText>
          </View>
        )}
      </View>

      <ThemedText style={styles.eventDescription} numberOfLines={2}>
        {event.description}
      </ThemedText>

      <View style={styles.eventLocation}>
        <IconSymbol name="location.fill" size={14} color={colors.secondary} />
        <ThemedText
          style={[styles.eventLocationText, { color: colors.secondary }]}
          numberOfLines={1}
        >
          {event.location}
        </ThemedText>
      </View>

      {event.tags && event.tags.length > 0 && (
        <View style={styles.eventTags}>
          {event.tags.slice(0, 3).map((tag, index) => (
            <View
              key={index}
              style={[styles.eventTag, { backgroundColor: colors.background }]}
            >
              <ThemedText style={[styles.eventTagText, { color: colors.text }]}>
                {tag}
              </ThemedText>
            </View>
          ))}
          {event.tags.length > 3 && (
            <ThemedText style={[styles.eventTagMore, { color: colors.icon }]}>
              +{event.tags.length - 3}
            </ThemedText>
          )}
        </View>
      )}

      <View style={[styles.eventFooter, { borderTopColor: colors.border }]}>
        <View style={styles.eventAttendees}>
          <IconSymbol name="person.2.fill" size={14} color={colors.icon} />
          <ThemedText
            style={[styles.eventAttendeesText, { color: colors.icon }]}
          >
            {event.attendees?.length || 0}
            {event.maxAttendees ? `/${event.maxAttendees}` : ""} attending
          </ThemedText>
        </View>
        <View style={styles.eventCreatorContainer}>
          {event.createdBy?.profilePicture ? (
            <Image
              source={{
                uri: event.createdBy.profilePicture.startsWith("/")
                  ? `${getBaseUrl()}${event.createdBy.profilePicture}`
                  : event.createdBy.profilePicture,
              }}
              style={styles.creatorAvatar}
            />
          ) : (
            <View
              style={[
                styles.creatorAvatarPlaceholder,
                { backgroundColor: colors.border },
              ]}
            >
              <IconSymbol name="person.fill" size={10} color={colors.icon} />
            </View>
          )}
          <ThemedText style={styles.eventCreator}>
            by {event.createdBy?.displayName || event.createdBy?.username}
          </ThemedText>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  storyFeedContainer: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  storyFeedContent: {
    paddingHorizontal: 12,
    gap: 16,
  },
  storyCircleContainer: {
    alignItems: "center",
    width: 68,
    gap: 4,
  },
  storyCircleRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  storyAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#ccc",
  },
  storyUsername: {
    fontSize: 11,
    textAlign: "center",
  },
  addStoryBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#0095f6", // Instagram blue
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#fff", // We'll assume white background for the border, or we could use the card color. Let's make it fixed solid #fff for now.
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flex: 1,
  },
  // ── Notification floater ────────────────────────────────────────────────
  notifFloater: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 999,
    alignItems: "center",
  },
  notifFloaterInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#E0222A",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 100,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  notifFloaterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#fff",
  },
  notifFloaterText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerAccent: {
    width: 4,
    height: 28,
    borderRadius: 2,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: Fonts.displayRegular,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  headerRight: {
    flexDirection: "row",
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#E0222A",
    borderWidth: 2,
  },
  filterDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  filterButton: {
    padding: 10,
    borderRadius: 12,
  },
  tagsContainer: {
    borderBottomWidth: 1,
  },
  tagsContent: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
    gap: 6,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    opacity: 0.6,
  },
  errorText: {
    marginTop: 16,
    textAlign: "center",
    fontSize: 16,
  },
  retryButton: {
    marginTop: 16,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "600",
  },
  emptySubtext: {
    marginTop: 8,
    opacity: 0.6,
    textAlign: "center",
  },
  eventCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  eventHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  eventHeaderLeft: {
    flex: 1,
    marginRight: 12,
  },
  eventTitle: {
    fontSize: 18,
    marginBottom: 4,
  },
  eventMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  eventMetaText: {
    fontSize: 12,
  },
  distanceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: "600",
  },
  eventDescription: {
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 12,
    lineHeight: 20,
  },
  eventLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 12,
  },
  eventLocationText: {
    fontSize: 14,
    flex: 1,
  },
  eventTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  eventTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  eventTagText: {
    fontSize: 11,
  },
  eventTagMore: {
    fontSize: 11,
    paddingVertical: 4,
  },
  eventFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
  },
  eventAttendees: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  eventAttendeesText: {
    fontSize: 12,
  },
  eventCreatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  creatorAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  creatorAvatarPlaceholder: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  eventCreator: {
    fontSize: 12,
    opacity: 0.6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalKAV: {
    width: "100%",
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(0,0,0,0.15)",
    alignSelf: "center",
    marginBottom: 16,
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    maxHeight: "85%",
  },
  rawInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
  },
  rawInput: {
    fontSize: 16,
    padding: 0,
    margin: 0,
  },
  rawInputSuffix: {
    fontSize: 16,
    marginLeft: 4,
    opacity: 0.5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "bold",
  },
  filterSection: {
    marginBottom: 24,
  },
  filterLabel: {
    fontSize: 16,
    marginBottom: 12,
  },
  radiusOptions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  radiusOption: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  radiusOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  commonTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  commonTag: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  commonTagText: {
    fontSize: 14,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 16,
    paddingBottom: 4,
    borderTopWidth: 1,
    marginTop: 4,
  },
  modalScrollContent: {
    paddingBottom: 8,
  },
  modalButton: {
    flex: 1,
  },
});
