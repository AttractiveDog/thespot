import { useRouter as useExpoRouter, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
    acceptFollowRequest,
    declineFollowRequest,
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
    NotificationData,
} from "@/lib/api";

export default function NotificationsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const router = useExpoRouter();
  const { token } = useAuth();

  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [respondingTo, setRespondingTo] = useState<string | null>(null);

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const res = await getNotifications(token);
      setNotifications(res.notifications);
    } catch (err) {
      console.error("Failed to fetch notifications", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchNotifications();
    }, [token]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    try {
      await markAllNotificationsAsRead(token);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error("Failed to mark all as read", err);
    }
  };

  const handleNotificationPress = async (notification: NotificationData) => {
    if (notification.type === "FOLLOW_REQUEST") {
      if (notification.sender?._id) {
        router.push(`/user-profile?userId=${notification.sender._id}` as any);
      }
      return;
    }

    if (!notification.read && token) {
      try {
        await markNotificationAsRead(notification._id, token);
        setNotifications((prev) =>
          prev.map((n) =>
            n._id === notification._id ? { ...n, read: true } : n,
          ),
        );
      } catch (err) {
        console.error("Failed to mark notification as read", err);
      }
    }

    // Navigate based on type
    if (notification.type === "FOLLOW_ACCEPTED" && notification.sender?._id) {
      router.push(`/user-profile?userId=${notification.sender._id}` as any);
      return;
    }
    if (notification.event?._id) {
      router.push({
        pathname: "/event-detail",
        params: { eventId: notification.event._id },
      });
    }
  };

  const handleAcceptRequest = async (notification: NotificationData) => {
    if (!token || !notification.sender?._id) return;
    setRespondingTo(notification._id);
    try {
      await acceptFollowRequest(notification.sender._id, token);
      setNotifications((prev) =>
        prev.filter((n) => n._id !== notification._id),
      );
      Alert.alert(
        "✓ Accepted",
        `${notification.sender.displayName || notification.sender.username} is now following you.`,
      );
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to accept request");
    } finally {
      setRespondingTo(null);
    }
  };

  const handleDeclineRequest = async (notification: NotificationData) => {
    if (!token || !notification.sender?._id) return;
    setRespondingTo(notification._id);
    try {
      await declineFollowRequest(notification.sender._id, token);
      setNotifications((prev) =>
        prev.filter((n) => n._id !== notification._id),
      );
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to decline request");
    } finally {
      setRespondingTo(null);
    }
  };

  const formatTime = (dateString: string) => {
    const d = new Date(dateString);
    return (
      d.toLocaleDateString() +
      " " +
      d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "NEW_NEARBY_EVENT":
        return "calendar.badge.plus";
      case "EVENT_JOINED":
        return "person.fill";
      case "NEW_CHAT_MESSAGE":
        return "message.fill";
      case "FOLLOW_REQUEST":
        return "person.fill";
      case "FOLLOW_ACCEPTED":
        return "checkmark.circle.fill";
      default:
        return "bell.fill";
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case "FOLLOW_REQUEST":
        return colors.secondary;
      case "FOLLOW_ACCEPTED":
        return "#10B981";
      default:
        return colors.primary;
    }
  };

  const renderItem = ({ item }: { item: NotificationData }) => {
    const isFollowRequest = item.type === "FOLLOW_REQUEST";
    const isResponding = respondingTo === item._id;
    const iconColor = getIconColor(item.type);

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => handleNotificationPress(item)}
        style={[
          styles.notificationCard,
          {
            backgroundColor: colors.card,
            opacity: item.read && !isFollowRequest ? 0.7 : 1,
          },
          isFollowRequest
            ? { borderWidth: 1, borderColor: colors.secondary + "40" }
            : null,
        ]}
      >
        <View
          style={[styles.iconContainer, { backgroundColor: iconColor + "20" }]}
        >
          <IconSymbol
            name={getIcon(item.type) as any}
            size={24}
            color={iconColor}
          />
        </View>
        <View style={styles.textContent}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <ThemedText style={styles.title} type="defaultSemiBold">
              {item.title}
            </ThemedText>
            {!item.read && !isFollowRequest && (
              <View
                style={[styles.unreadDot, { backgroundColor: colors.primary }]}
              />
            )}
          </View>
          <ThemedText style={styles.message}>{item.message}</ThemedText>
          <ThemedText style={[styles.time, { color: colors.icon }]}>
            {formatTime(item.createdAt)}
          </ThemedText>

          {/* Follow Request Actions */}
          {isFollowRequest && (
            <>
              <ThemedText
                style={{
                  fontSize: 13,
                  marginTop: 12,
                  marginBottom: -4,
                  color: colors.primary,
                }}
              >
                Tap to view profile before accepting
              </ThemedText>
              <View style={styles.requestActions}>
                <TouchableOpacity
                  style={[
                    styles.acceptBtn,
                    { backgroundColor: colors.secondary },
                  ]}
                  onPress={() => handleAcceptRequest(item)}
                  disabled={isResponding}
                >
                  {isResponding ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <IconSymbol name="checkmark" size={14} color="#fff" />
                      <ThemedText style={styles.actionBtnText}>
                        Accept
                      </ThemedText>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.declineBtn, { borderColor: colors.border }]}
                  onPress={() => handleDeclineRequest(item)}
                  disabled={isResponding}
                >
                  <IconSymbol name="xmark" size={14} color={colors.text} />
                  <ThemedText
                    style={[styles.actionBtnText, { color: colors.text }]}
                  >
                    Decline
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <IconSymbol name="chevron.left" size={28} color={colors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle} type="title">
          Notifications
        </ThemedText>
        <TouchableOpacity onPress={handleMarkAllRead}>
          <IconSymbol
            name="checkmark.circle.fill"
            size={24}
            color={colors.primary}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          onRefresh={onRefresh}
          refreshing={refreshing}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <IconSymbol name="bell.fill" size={48} color={colors.icon} />
              <ThemedText style={styles.emptyText}>
                No notifications yet
              </ThemedText>
            </View>
          }
        />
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
    justifyContent: "space-between",
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
  },
  listContent: {
    padding: 16,
  },
  notificationCard: {
    flexDirection: "row",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  textContent: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    marginBottom: 4,
  },
  message: {
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 8,
  },
  time: {
    fontSize: 12,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    opacity: 0.6,
  },
  requestActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  declineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  actionBtnText: {
    fontSize: 14,
    fontFamily: Fonts.bodyBold,
    color: "#fff",
  },
});
