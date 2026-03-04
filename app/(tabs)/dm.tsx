import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useStory } from "@/contexts/StoryContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
    Conversation,
    getDMConversations,
    SearchUser,
    searchUsers,
} from "@/lib/api";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    RefreshControl,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DMScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [userResults, setUserResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);
  const { openStory } = useStory();

  const fetchConversations = useCallback(async () => {
    if (!token) return;
    try {
      const res = await getDMConversations(token);
      setConversations(res.conversations);
    } catch (err) {
      console.error("Fetch convos error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchConversations();
  };

  useEffect(() => {
    if (!searchQuery.trim()) {
      setUserResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      if (!token) return;
      setSearching(true);
      try {
        const res = await searchUsers(searchQuery.trim(), token);
        setUserResults(res.users);
      } catch (err) {
        console.error("Search error:", err);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, token]);

  const renderConversation = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      style={[styles.conversationRow, { borderBottomColor: colors.border }]}
      onPress={() =>
        router.push({ pathname: "/dm/[id]", params: { id: item.user._id } })
      }
      activeOpacity={0.7}
    >
      <TouchableOpacity
        onPress={() => openStory(item.user._id)}
        activeOpacity={0.85}
      >
        {item.user.profilePicture ? (
          <Image
            source={{ uri: item.user.profilePicture }}
            style={styles.avatar}
          />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.border }]} />
        )}
      </TouchableOpacity>
      <View style={styles.conversationInfo}>
        <View style={styles.conversationHeader}>
          <ThemedText style={styles.username} numberOfLines={1}>
            {item.user.displayName || item.user.username}
          </ThemedText>
          <ThemedText style={[styles.timestamp, { color: colors.icon }]}>
            {new Date(item.lastMessageAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </ThemedText>
        </View>
        <ThemedText
          style={[
            styles.lastMessage,
            {
              color: item.unreadCount > 0 ? colors.text : colors.icon,
              fontWeight: item.unreadCount > 0 ? "600" : "400",
            },
          ]}
          numberOfLines={1}
        >
          {item.lastMessage}
        </ThemedText>
      </View>
      {item.unreadCount > 0 && (
        <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
          <ThemedText style={styles.unreadText}>{item.unreadCount}</ThemedText>
        </View>
      )}
    </TouchableOpacity>
  );

  const renderSearchResult = ({ item }: { item: SearchUser }) => (
    <TouchableOpacity
      style={[styles.conversationRow, { borderBottomColor: colors.border }]}
      onPress={() => {
        setSearchQuery("");
        router.push({ pathname: "/dm/[id]", params: { id: item._id } });
      }}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        onPress={() => openStory(item._id)}
        activeOpacity={0.85}
      >
        {item.profilePicture ? (
          <Image source={{ uri: item.profilePicture }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.border }]} />
        )}
      </TouchableOpacity>
      <View style={styles.conversationInfo}>
        <ThemedText style={styles.username} numberOfLines={1}>
          {item.displayName || item.username}
        </ThemedText>
        <ThemedText
          style={[styles.lastMessage, { color: colors.icon }]}
          numberOfLines={1}
        >
          @{item.username}
        </ThemedText>
      </View>
      <IconSymbol name="paperplane.fill" size={20} color={colors.primary} />
    </TouchableOpacity>
  );

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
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
        <ThemedText style={styles.headerTitle}>Messages</ThemedText>
      </View>

      <View
        style={[
          styles.searchContainer,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[styles.searchBar, { backgroundColor: colors.background }]}
        >
          <IconSymbol name="magnifyingglass" size={20} color={colors.icon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search users to message..."
            placeholderTextColor={colors.icon}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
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

      {searchQuery.trim().length > 0 ? (
        <View style={{ flex: 1 }}>
          {searching ? (
            <ActivityIndicator
              style={{ marginTop: 20 }}
              color={colors.primary}
            />
          ) : (
            <FlatList
              data={userResults}
              keyExtractor={(item) => item._id}
              renderItem={renderSearchResult}
              contentContainerStyle={{ paddingBottom: 100 }}
              ListEmptyComponent={
                <ThemedText style={[styles.emptyText, { color: colors.icon }]}>
                  No users found.
                </ThemedText>
              }
            />
          )}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {loading ? (
            <ActivityIndicator
              style={{ marginTop: 20 }}
              color={colors.primary}
            />
          ) : (
            <FlatList
              data={conversations}
              keyExtractor={(item) => item.user._id}
              renderItem={renderConversation}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={colors.primary}
                />
              }
              contentContainerStyle={{ paddingBottom: 100 }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <IconSymbol
                    name="paperplane.fill"
                    size={48}
                    color={colors.icon}
                  />
                  <ThemedText
                    style={[
                      styles.emptyText,
                      { color: colors.icon, marginTop: 12 },
                    ]}
                  >
                    No messages yet.
                  </ThemedText>
                  <ThemedText
                    style={[styles.emptySubText, { color: colors.icon }]}
                  >
                    Search for a user above to start a conversation.
                  </ThemedText>
                </View>
              }
            />
          )}
        </View>
      )}
    </View>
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
    paddingTop: 12,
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
  searchContainer: {
    padding: 12,
    borderBottomWidth: 1,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 20,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  conversationRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  conversationInfo: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  username: {
    fontSize: 16,
    fontWeight: "bold",
    flex: 1,
    marginRight: 8,
  },
  timestamp: {
    fontSize: 12,
  },
  lastMessage: {
    fontSize: 14,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 6,
    marginLeft: 12,
  },
  unreadText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "bold",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
  emptySubText: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
  },
});
