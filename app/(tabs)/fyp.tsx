import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Event, SearchUser, getEvents, searchUsers } from "@/lib/api";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

const { width } = Dimensions.get("window");
const COLUMN_COUNT = 3;
const SPACING = 1;
const TILE_SIZE = (width - (COLUMN_COUNT - 1) * SPACING) / COLUMN_COUNT;

type SearchTab = "events" | "people";

export default function FYPScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [searchQuery, setSearchQuery] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchTab, setSearchTab] = useState<SearchTab>("events");

  // People search state
  const [userResults, setUserResults] = useState<SearchUser[]>([]);
  const [userSearchLoading, setUserSearchLoading] = useState(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchInputRef = useRef<TextInput>(null);

  // Animated values
  const searchBarAnim = useRef(new Animated.Value(0)).current;
  const rippleScale = useRef(new Animated.Value(0)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;
  const resultsAnim = useRef(new Animated.Value(0)).current; // 0=hidden 1=shown

  // Animation refs for cleanup
  const rippleAnim = useRef<Animated.CompositeAnimation | null>(null);
  const barAnim = useRef<Animated.CompositeAnimation | null>(null);

  const fetchExploreEvents = async () => {
    try {
      const response = await getEvents({ limit: 30 });
      setEvents(response.events);
    } catch (err) {
      console.error("Error fetching events:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchExploreEvents();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchExploreEvents();
  }, []);

  // ── Auto-switch to People tab when query starts with '@' ────────────────
  useEffect(() => {
    if (searchQuery.startsWith("@") && searchTab !== "people") {
      setSearchTab("people");
    }
  }, [searchQuery]);

  // ── Debounced people search ───────────────────────────────────────────────
  useEffect(() => {
    if (searchTab !== "people") return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    // Strip leading '@' so the backend regex matches against plain usernames
    const rawQuery = searchQuery.startsWith("@")
      ? searchQuery.slice(1)
      : searchQuery;

    if (!rawQuery.trim()) {
      setUserResults([]);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      if (!token) return;
      setUserSearchLoading(true);
      try {
        const res = await searchUsers(rawQuery.trim(), token);
        setUserResults(res.users);
      } catch (e) {
        console.error("User search error:", e);
      } finally {
        setUserSearchLoading(false);
      }
    }, 350);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [searchQuery, searchTab, token]);

  // Reset user results when tab switches to events
  useEffect(() => {
    if (searchTab === "events") setUserResults([]);
  }, [searchTab]);

  const filteredEvents = events.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.description &&
        e.description.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  // ── Animations ───────────────────────────────────────────────────────────
  const triggerSearchFocus = () => {
    rippleAnim.current?.stop();
    barAnim.current?.stop();

    rippleScale.setValue(0);
    rippleOpacity.setValue(0.6);

    rippleAnim.current = Animated.parallel([
      Animated.timing(rippleScale, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(rippleOpacity, {
        toValue: 0,
        duration: 550,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]);
    rippleAnim.current.start();

    barAnim.current = Animated.spring(searchBarAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 7,
      tension: 80,
    });
    barAnim.current.start();

    // Slide results panel up
    Animated.spring(resultsAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 8,
      tension: 70,
    }).start();

    setIsSearchFocused(true);
  };

  const triggerSearchBlur = () => {
    barAnim.current?.stop();
    barAnim.current = Animated.spring(searchBarAnim, {
      toValue: 0,
      useNativeDriver: true,
      friction: 9,
      tension: 60,
    });
    barAnim.current.start();

    Animated.spring(resultsAnim, {
      toValue: 0,
      useNativeDriver: true,
      friction: 9,
      tension: 60,
    }).start();

    setIsSearchFocused(false);
  };

  const dismissSearch = () => {
    searchInputRef.current?.blur();
    triggerSearchBlur();
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    searchInputRef.current?.focus();
  };

  // Interpolated styles
  const searchBarTranslateY = searchBarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });
  const searchBarScale = searchBarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.02],
  });
  const searchBorderOpacity = searchBarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  // Results panel slides up from bottom
  const resultsTranslateY = resultsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [300, 0],
  });
  const resultsOpacity = resultsAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.5, 1],
  });

  const RIPPLE_SIZE = width * 1.2;

  // ── Helpers ──────────────────────────────────────────────────────────────
  const getInitials = (displayName: string, username: string) => {
    const name = displayName || username || "?";
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const AVATAR_COLORS = [
    "#6C63FF",
    "#FF6584",
    "#43A047",
    "#FB8C00",
    "#039BE5",
    "#8E24AA",
    "#E53935",
  ];
  const avatarColor = (username: string) =>
    AVATAR_COLORS[
      username.split("").reduce((a, c) => a + c.charCodeAt(0), 0) %
        AVATAR_COLORS.length
    ];

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[styles.headerAccent, { backgroundColor: colors.primary }]}
        />
        <ThemedText style={styles.headerTitle}>For You</ThemedText>
      </View>

      {/* Transparent backdrop — tap to dismiss search */}
      {isSearchFocused && (
        <Pressable style={styles.backdrop} onPress={dismissSearch} />
      )}

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        onScrollBeginDrag={dismissSearch}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {filteredEvents.map((event, index) => {
              const hasImage = event.images && event.images.length > 0;
              const isLastInRow = (index + 1) % COLUMN_COUNT === 0;
              return (
                <TouchableOpacity
                  key={event.id}
                  style={[
                    styles.gridItem,
                    {
                      backgroundColor: colors.card,
                      marginRight: isLastInRow ? 0 : SPACING,
                    },
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: "/event-detail",
                      params: { eventId: event.id },
                    })
                  }
                  activeOpacity={0.8}
                >
                  {hasImage ? (
                    <Image
                      source={{ uri: event.images![0] }}
                      style={styles.gridImage}
                    />
                  ) : (
                    <View style={styles.gridItemContent}>
                      <ThemedText style={styles.eventTitle} numberOfLines={2}>
                        {event.title}
                      </ThemedText>
                      <View style={styles.tagContainer}>
                        <ThemedText
                          style={[styles.tagText, { color: colors.icon }]}
                          numberOfLines={1}
                        >
                          {event.tags && event.tags.length > 0
                            ? event.tags[0]
                            : "Event"}
                        </ThemedText>
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
            {filteredEvents.length === 0 && !loading && (
              <View style={styles.centerContainer}>
                <ThemedText style={{ color: colors.icon }}>
                  No events found.
                </ThemedText>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Search Results Panel (slides up above search bar) ── */}
      {isSearchFocused && (
        <Animated.View
          style={[
            styles.resultsPanel,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              transform: [{ translateY: resultsTranslateY }],
              opacity: resultsOpacity,
            },
          ]}
        >
          {/* Tab switcher */}
          <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
            {(["events", "people"] as SearchTab[]).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[
                  styles.tabBtn,
                  searchTab === tab && {
                    borderBottomColor: colors.primary,
                    borderBottomWidth: 2,
                  },
                ]}
                onPress={() => setSearchTab(tab)}
                activeOpacity={0.7}
              >
                <ThemedText
                  style={[
                    styles.tabLabel,
                    { color: searchTab === tab ? colors.primary : colors.icon },
                  ]}
                >
                  {tab === "events" ? "Events" : "People"}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>

          {/* Content */}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.resultsList}
          >
            {/* ── EVENTS TAB ── */}
            {searchTab === "events" && (
              <>
                {filteredEvents.length === 0 ? (
                  <View style={styles.emptyState}>
                    <ThemedText style={{ color: colors.icon, fontSize: 13 }}>
                      {searchQuery.trim()
                        ? "No events match your search."
                        : "Start typing to search events…"}
                    </ThemedText>
                  </View>
                ) : (
                  filteredEvents.slice(0, 8).map((event) => (
                    <TouchableOpacity
                      key={event.id}
                      style={[
                        styles.resultRow,
                        { borderBottomColor: colors.border },
                      ]}
                      onPress={() => {
                        searchInputRef.current?.blur();
                        triggerSearchBlur();
                        router.push({
                          pathname: "/event-detail",
                          params: { eventId: event.id },
                        });
                      }}
                      activeOpacity={0.7}
                    >
                      {event.images && event.images[0] ? (
                        <Image
                          source={{ uri: event.images[0] }}
                          style={styles.resultThumb}
                        />
                      ) : (
                        <View
                          style={[
                            styles.resultThumb,
                            {
                              backgroundColor: colors.border,
                              justifyContent: "center",
                              alignItems: "center",
                            },
                          ]}
                        >
                          <IconSymbol
                            name="calendar"
                            size={18}
                            color={colors.icon}
                          />
                        </View>
                      )}
                      <View style={styles.resultText}>
                        <ThemedText
                          style={styles.resultTitle}
                          numberOfLines={1}
                        >
                          {event.title}
                        </ThemedText>
                        <ThemedText
                          style={[styles.resultSub, { color: colors.icon }]}
                          numberOfLines={1}
                        >
                          {event.location}
                        </ThemedText>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </>
            )}

            {/* ── PEOPLE TAB ── */}
            {searchTab === "people" && (
              <>
                {userSearchLoading ? (
                  <View style={styles.emptyState}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                ) : userResults.length === 0 ? (
                  <View style={styles.emptyState}>
                    <ThemedText style={{ color: colors.icon, fontSize: 13 }}>
                      {searchQuery.trim()
                        ? "No users found."
                        : "Search by username or name…"}
                    </ThemedText>
                  </View>
                ) : (
                  userResults.map((user) => (
                    <TouchableOpacity
                      key={user._id}
                      style={[
                        styles.resultRow,
                        { borderBottomColor: colors.border },
                      ]}
                      onPress={() => {
                        searchInputRef.current?.blur();
                        triggerSearchBlur();
                        router.push({
                          pathname: "/user-profile",
                          params: { userId: user._id },
                        });
                      }}
                      activeOpacity={0.7}
                    >
                      {user.profilePicture ? (
                        <Image
                          source={{ uri: user.profilePicture }}
                          style={styles.avatar}
                        />
                      ) : (
                        <View
                          style={[
                            styles.avatar,
                            { backgroundColor: avatarColor(user.username) },
                          ]}
                        >
                          <ThemedText style={styles.avatarInitials}>
                            {getInitials(user.displayName, user.username)}
                          </ThemedText>
                        </View>
                      )}
                      <View style={styles.resultText}>
                        <ThemedText
                          style={styles.resultTitle}
                          numberOfLines={1}
                        >
                          {user.displayName || user.username}
                        </ThemedText>
                        <ThemedText
                          style={[styles.resultSub, { color: colors.icon }]}
                          numberOfLines={1}
                        >
                          @{user.username}
                        </ThemedText>
                      </View>
                      <IconSymbol
                        name="chevron.right"
                        size={14}
                        color={colors.icon}
                      />
                    </TouchableOpacity>
                  ))
                )}
              </>
            )}
          </ScrollView>
        </Animated.View>
      )}

      {/* ── Bottom Search Bar ── */}
      <View
        style={[
          styles.searchContainer,
          { backgroundColor: colors.card, borderTopColor: colors.border },
        ]}
      >
        <View style={styles.searchRow}>
          <Animated.View
            style={[
              {
                flex: 1,
              },
            ]}
          >
            <Animated.View
              style={[
                styles.searchInputWrapper,
                {
                  backgroundColor: colors.background,
                  transform: [
                    { translateY: searchBarTranslateY },
                    { scale: searchBarScale },
                  ],
                },
              ]}
            >
              {/* Ripple overlay */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ripple,
                  {
                    width: RIPPLE_SIZE,
                    height: RIPPLE_SIZE,
                    borderRadius: RIPPLE_SIZE / 2,
                    backgroundColor: colors.primary,
                    opacity: rippleOpacity,
                    transform: [{ scale: rippleScale }],
                  },
                ]}
              />

              {/* Animated focus border */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.focusBorder,
                  {
                    borderColor: colors.primary,
                    opacity: searchBorderOpacity,
                  },
                ]}
              />

              <IconSymbol
                name="magnifyingglass"
                size={20}
                color={isSearchFocused ? colors.primary : colors.icon}
              />
              <TextInput
                ref={searchInputRef}
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search events or @people…"
                placeholderTextColor={colors.icon}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                onFocus={triggerSearchFocus}
                onBlur={triggerSearchBlur}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={handleClearSearch}>
                  <IconSymbol
                    name="xmark.circle.fill"
                    size={20}
                    color={colors.icon}
                  />
                </TouchableOpacity>
              )}
            </Animated.View>
          </Animated.View>

          {/* Cancel button */}
          {isSearchFocused && (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={dismissSearch}
              activeOpacity={0.7}
            >
              <ThemedText
                style={[styles.cancelText, { color: colors.primary }]}
              >
                Cancel
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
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
  scrollView: {
    flex: 1,
  },
  centerContainer: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 200,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridItem: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    marginBottom: SPACING,
  },
  gridImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  gridItemContent: {
    flex: 1,
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 8,
  },
  tagContainer: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  tagText: {
    fontSize: 10,
  },
  // ── Results panel ──────────────────────────────────────────────────────
  resultsPanel: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 72, // sits just above the search bar
    maxHeight: 340,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    zIndex: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 12,
  },
  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  resultsList: {
    flex: 1,
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  resultThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitials: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  resultText: {
    flex: 1,
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  resultSub: {
    fontSize: 12,
    marginTop: 1,
  },
  emptyState: {
    padding: 20,
    alignItems: "center",
  },
  // ── Search bar ─────────────────────────────────────────────────────────
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9,
  },
  searchContainer: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderTopWidth: 1,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cancelBtn: {
    paddingLeft: 10,
    paddingVertical: 8,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "600",
  },
  searchInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    overflow: "hidden",
    position: "relative",
  },
  focusBorder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  ripple: {
    position: "absolute",
    alignSelf: "center",
    left: "50%",
    marginLeft: -((width * 1.2) / 2),
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
  },
});
