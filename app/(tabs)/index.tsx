import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { ModernInput } from "@/components/ui/modern-input";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Event, getBaseUrl, getEvents } from "@/lib/api";
import * as Location from "expo-location";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

export default function HomeScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const colors = Colors[colorScheme];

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
  const [tempRadius, setTempRadius] = useState(10);
  const [tempTags, setTempTags] = useState("");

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

  // Initial load
  useEffect(() => {
    (async () => {
      const coords = await getLocation();
      if (coords) {
        await fetchEvents(coords);
      }
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (location) {
        setLoading(true);
        fetchEvents();
      }
    }, [radius, selectedTags, location]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const coords = await getLocation();
    if (coords) {
      await fetchEvents(coords);
    }
  }, [radius, selectedTags]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const applyFilters = () => {
    setRadius(tempRadius);
    if (tempTags.trim()) {
      const tags = tempTags
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t);
      setSelectedTags(tags);
    }
    setFilterModalVisible(false);
  };

  const resetFilters = () => {
    setTempRadius(10);
    setTempTags("");
    setRadius(10);
    setSelectedTags([]);
    setFilterModalVisible(false);
  };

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
        <View>
          <ThemedText style={styles.headerTitle} type="title">
            Nearby Events
          </ThemedText>
          <ThemedText style={styles.headerSubtitle}>
            {location
              ? `Within ${radius}km of you`
              : "Getting your location..."}
          </ThemedText>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: colors.background }]}
            onPress={() => router.push("/notifications")}
          >
            <IconSymbol name="bell.fill" size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: colors.background }]}
            onPress={() => {
              setTempRadius(radius);
              setTempTags(selectedTags.join(", "));
              setFilterModalVisible(true);
            }}
          >
            <IconSymbol
              name="slider.horizontal.3"
              size={24}
              color={colors.text}
            />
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
            { backgroundColor: colors.card, borderBottomColor: colors.border },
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
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle} type="title">
                Filters
              </ThemedText>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <IconSymbol
                  name="xmark.circle.fill"
                  size={28}
                  color={colors.icon}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel} type="defaultSemiBold">
                Radius (km)
              </ThemedText>
              <ModernInput
                placeholder="Enter radius in km"
                value={tempRadius.toString()}
                onChangeText={(text) => {
                  const num = parseInt(text) || 10;
                  setTempRadius(Math.max(1, Math.min(100, num)));
                }}
                keyboardType="numeric"
              />
              <View style={styles.radiusOptions}>
                {[5, 10, 20, 50].map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.radiusOption,
                      { backgroundColor: colors.background },
                      tempRadius === r && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => setTempRadius(r)}
                  >
                    <ThemedText
                      style={[
                        styles.radiusOptionText,
                        {
                          color:
                            tempRadius === r ? colors.background : colors.text,
                        },
                      ]}
                    >
                      {r}km
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel} type="defaultSemiBold">
                Common Tags
              </ThemedText>
              <View style={styles.commonTags}>
                {commonTags.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.commonTag,
                      { backgroundColor: colors.background },
                      selectedTags.includes(tag) && {
                        backgroundColor: colors.primary,
                      },
                    ]}
                    onPress={() => toggleTag(tag)}
                  >
                    <ThemedText
                      style={[
                        styles.commonTagText,
                        {
                          color: selectedTags.includes(tag)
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

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel} type="defaultSemiBold">
                Custom Tags (comma-separated)
              </ThemedText>
              <ModernInput
                placeholder="e.g., hiking, concert, party"
                value={tempTags}
                onChangeText={setTempTags}
              />
            </View>

            <View style={styles.modalActions}>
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
        </View>
      </Modal>
    </Animated.View>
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
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 4,
  },
  headerRight: {
    flexDirection: "row",
    gap: 8,
  },
  iconButton: {
    padding: 10,
    borderRadius: 12,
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
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "80%",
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
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
  },
});
