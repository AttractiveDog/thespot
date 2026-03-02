import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Event, getEvents } from "@/lib/api";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Platform,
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

export default function FYPScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];

  const [searchQuery, setSearchQuery] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchExploreEvents = async () => {
    try {
      // Just fetching some events to show in the grid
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

  const filteredEvents = events.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (e.description &&
        e.description.toLowerCase().includes(searchQuery.toLowerCase())),
  );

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
        <ThemedText style={styles.headerTitle} type="title">
          For You
        </ThemedText>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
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

      {/* Bottom Search Bar */}
      <View
        style={[
          styles.searchContainer,
          { backgroundColor: colors.card, borderTopColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.searchInputWrapper,
            { backgroundColor: colors.background },
          ]}
        >
          <IconSymbol name="magnifyingglass" size={20} color={colors.icon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search events, tags or places..."
            placeholderTextColor={colors.icon}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <IconSymbol
                name="xmark.circle.fill"
                size={20}
                color={colors.icon}
              />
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
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 15,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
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
  searchContainer: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  searchInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
  },
});
