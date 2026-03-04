import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useStory } from "@/contexts/StoryContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useEventChat } from "@/hooks/use-event-chat";
import {
    deleteEvent,
    Event,
    getBaseUrl,
    getEvent,
    joinEvent,
    leaveEvent,
} from "@/lib/api";
import { LinearGradient } from "expo-linear-gradient";

import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Image,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import Animated, {
    Easing,
    FadeInDown,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

type ModalType = "about" | "chat" | "attendees" | null;

export default function EventDetailScreen() {
  const params = useLocalSearchParams();
  const { user, token } = useAuth();
  const { openStory } = useStory();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAttending, setIsAttending] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [attendeesCount, setAttendeesCount] = useState(0);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [joining, setJoining] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isChatInputFocused, setIsChatInputFocused] = useState(false);
  const insets = useSafeAreaInsets();

  // Send button animation
  const sendScale = useSharedValue(1);
  const sendAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sendScale.value }],
  }));

  // Pulsing live dot for Watch Live button
  const livePulse = useSharedValue(1);
  const liveOpacity = useSharedValue(1);
  useEffect(() => {
    livePulse.value = withRepeat(
      withSequence(
        withTiming(1.4, { duration: 700, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 700, easing: Easing.in(Easing.ease) }),
      ),
      -1,
      false,
    );
    liveOpacity.value = withRepeat(
      withSequence(
        withTiming(0.3, { duration: 700 }),
        withTiming(1, { duration: 700 }),
      ),
      -1,
      false,
    );
  }, []);
  const livePulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: livePulse.value }],
    opacity: liveOpacity.value,
  }));

  // Real-time chat
  const {
    messages: chatMessages,
    sendMessage,
    loading: chatLoading,
    connected: chatConnected,
  } = useEventChat(activeModal === "chat" ? (params.eventId as string) : null);

  const [newMessage, setNewMessage] = useState("");
  const chatScrollRef = useRef<ScrollView>(null);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (chatMessages.length > 0) {
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [chatMessages.length]);

  useEffect(() => {
    loadEventDetails();
  }, [params.eventId, user?.id]);

  const loadEventDetails = async () => {
    try {
      setLoading(true);
      const response = await getEvent(params.eventId as string);
      setEvent(response.event);
      setAttendeesCount(response.event.attendees?.length || 0);

      // Check if current user is attending & if user is creator
      if (user) {
        if (response.event.attendees) {
          const isUserAttending = response.event.attendees.some(
            (attendee: any) => (attendee.id || attendee._id) === user.id,
          );
          setIsAttending(isUserAttending);
        }
        const creatorObj = response.event.createdBy as Record<string, any>;
        const creatorId = creatorObj.id || creatorObj._id;
        setIsCreator(creatorId === user.id);
      }

      setError(null);
    } catch (err: any) {
      console.error("Error loading event:", err);
      setError(err.message || "Failed to load event details");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinLeave = async () => {
    if (!event || !token) return;

    try {
      setJoining(true);
      if (isAttending) {
        await leaveEvent(event.id, token);
      } else {
        await joinEvent(event.id, token);
      }
      // Refresh event details to update attendees list and count
      const response = await getEvent(event.id);
      setEvent(response.event);
      setAttendeesCount(response.event.attendees?.length || 0);

      if (user && response.event.attendees) {
        const isUserAttending = response.event.attendees.some(
          (attendee: any) => (attendee.id || attendee._id) === user.id,
        );
        setIsAttending(isUserAttending);
      }
    } catch (err: any) {
      console.error("Error joining/leaving event:", err);
      // Optionally show an error toast
    } finally {
      setJoining(false);
    }
  };

  const handleDeleteEvent = () => {
    Alert.alert(
      "Delete Event",
      "Are you sure you want to delete this event? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            if (!event || !token) return;
            try {
              setDeleting(true);
              await deleteEvent(event.id, token);
              Alert.alert("Success", "Event deleted successfully", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (err: any) {
              console.error("Error deleting event:", err);
              Alert.alert("Error", err.message || "Failed to delete event");
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    const success = await sendMessage(newMessage);
    if (success) {
      setNewMessage("");
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  };

  const formatMessageTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);

    if (minutes < 1) return "now";
    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.errorContainer}>
          <IconSymbol
            name="exclamationmark.triangle.fill"
            size={48}
            color={colors.notification}
          />
          <ThemedText
            style={[styles.errorText, { color: colors.notification }]}
          >
            {error || "Event not found"}
          </ThemedText>
          <ModernButton title="Go Back" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Hero Section with Navigation */}
      <Animated.View entering={ZoomIn.duration(400).springify()}>
        <LinearGradient
          colors={[
            colors.primary + "55",
            colors.secondary + "70",
            colors.accent + "40",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroGradient}
        >
          {/* Navigation Buttons */}
          <View style={[styles.heroNav, { paddingTop: insets.top + 8 }]}>
            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.navButton,
                { backgroundColor: colors.background + "30" },
                pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
              ]}
            >
              <IconSymbol name="chevron.left" size={20} color="#fff" />
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.navButton,
                { backgroundColor: colors.background + "30" },
                pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
              ]}
            >
              <IconSymbol name="square.and.arrow.up" size={18} color="#fff" />
            </Pressable>
          </View>

          <View style={styles.heroContent}>
            {/* Gold accent line */}
            <View
              style={[
                styles.heroAccentLine,
                { backgroundColor: colors.primary },
              ]}
            />

            <ThemedText
              style={[
                styles.eventTitle,
                { color: "#fff", fontFamily: Fonts.display },
              ]}
            >
              {event.title}
            </ThemedText>

            <View style={styles.heroBadges}>
              <View
                style={[styles.badge, { backgroundColor: "rgba(0,0,0,0.35)" }]}
              >
                <IconSymbol name="calendar" size={14} color={colors.primary} />
                <ThemedText
                  style={[
                    styles.badgeText,
                    { color: "#fff", fontFamily: Fonts.bodyBold },
                  ]}
                >
                  {formatDate(event.date)}
                </ThemedText>
              </View>
              <View
                style={[styles.badge, { backgroundColor: "rgba(0,0,0,0.35)" }]}
              >
                <IconSymbol
                  name="clock.fill"
                  size={14}
                  color={colors.primary}
                />
                <ThemedText
                  style={[
                    styles.badgeText,
                    { color: "#fff", fontFamily: Fonts.bodyBold },
                  ]}
                >
                  {event.time}
                </ThemedText>
              </View>
            </View>

            <View
              style={[
                styles.locationBadge,
                { backgroundColor: "rgba(0,0,0,0.35)" },
              ]}
            >
              <IconSymbol
                name="location.fill"
                size={15}
                color={colors.primary}
              />
              <ThemedText
                style={[
                  styles.locationText,
                  { color: "#fff", fontFamily: Fonts.body },
                ]}
                numberOfLines={1}
              >
                {event.location}
              </ThemedText>
              {event.distance !== undefined && (
                <View style={styles.distancePill}>
                  <ThemedText
                    style={[
                      styles.distanceText,
                      { color: colors.primary, fontFamily: Fonts.bodyBold },
                    ]}
                  >
                    {event.distance}km
                  </ThemedText>
                </View>
              )}
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Action Buttons Grid */}
      <Animated.View
        entering={FadeInDown.delay(150).springify()}
        style={styles.actionsGrid}
      >
        {/* About Card */}
        <Pressable
          style={({ pressed }) => [
            styles.actionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
            pressed && styles.actionCardPressed,
          ]}
          onPress={() => setActiveModal("about")}
        >
          <View
            style={[
              styles.actionIcon,
              { backgroundColor: colors.primary + "18" },
            ]}
          >
            <IconSymbol name="doc.text.fill" size={22} color={colors.primary} />
          </View>
          <ThemedText
            style={[styles.actionTitle, { fontFamily: Fonts.bodyBold }]}
          >
            About
          </ThemedText>
          <ThemedText
            style={[
              styles.actionSubtitle,
              { color: colors.icon, fontFamily: Fonts.body },
            ]}
          >
            Event details
          </ThemedText>
        </Pressable>

        {/* Live Chat Card */}
        <Pressable
          style={({ pressed }) => [
            styles.actionCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.secondary + "55",
              borderWidth: 1.5,
            },
            pressed && styles.actionCardPressed,
          ]}
          onPress={() => setActiveModal("chat")}
        >
          <View
            style={[
              styles.actionIcon,
              { backgroundColor: colors.secondary + "20" },
            ]}
          >
            <IconSymbol
              name="message.fill"
              size={22}
              color={colors.secondary}
            />
            <View style={[styles.liveDot, { backgroundColor: "#EF4444" }]} />
          </View>
          <ThemedText
            style={[styles.actionTitle, { fontFamily: Fonts.bodyBold }]}
          >
            Live Chat
          </ThemedText>
          <ThemedText
            style={[
              styles.actionSubtitle,
              { color: colors.icon, fontFamily: Fonts.body },
            ]}
          >
            {chatMessages.length} messages
          </ThemedText>
        </Pressable>

        {/* Attendees Card */}
        <Pressable
          style={({ pressed }) => [
            styles.actionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
            pressed && styles.actionCardPressed,
          ]}
          onPress={() => setActiveModal("attendees")}
        >
          <View
            style={[
              styles.actionIcon,
              { backgroundColor: colors.primary + "18" },
            ]}
          >
            <IconSymbol name="person.2.fill" size={22} color={colors.primary} />
          </View>
          <ThemedText
            style={[styles.actionTitle, { fontFamily: Fonts.bodyBold }]}
          >
            Attendees
          </ThemedText>
          <ThemedText
            style={[
              styles.actionSubtitle,
              { color: colors.icon, fontFamily: Fonts.body },
            ]}
          >
            {attendeesCount} {attendeesCount === 1 ? "person" : "people"}
          </ThemedText>
        </Pressable>
      </Animated.View>

      {/* Tags */}
      {event.tags && event.tags.length > 0 && (
        <Animated.View
          entering={FadeInDown.delay(250).springify()}
          style={styles.tagsSection}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagsContainer}
          >
            {event.tags.map((tag, index) => (
              <View
                key={index}
                style={[
                  styles.tag,
                  {
                    backgroundColor: colors.primary + "15",
                    borderColor: colors.primary + "40",
                  },
                ]}
              >
                <ThemedText
                  style={[
                    styles.tagText,
                    { color: colors.primary, fontFamily: Fonts.bodyBold },
                  ]}
                >
                  #{tag}
                </ThemedText>
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      )}

      {/* Bottom Action Bar */}
      <Animated.View
        entering={FadeInDown.delay(350).springify()}
        style={[
          styles.bottomBar,
          { backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        {/* Watch Live Button — always visible */}
        <Pressable
          style={({ pressed }) => [
            styles.watchLiveButton,
            { borderColor: "#EF4444", backgroundColor: "#EF444415" },
            pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
          ]}
          onPress={() => setActiveModal("chat")}
        >
          <View style={styles.watchLiveDotWrapper}>
            <Animated.View
              style={[
                styles.watchLiveDotPulse,
                { backgroundColor: "#EF4444" },
                livePulseStyle,
              ]}
            />
            <View
              style={[styles.watchLiveDotCore, { backgroundColor: "#EF4444" }]}
            />
          </View>
          <ThemedText
            style={[
              styles.watchLiveText,
              { color: "#EF4444", fontFamily: Fonts.bodyBold },
            ]}
          >
            Watch Live
          </ThemedText>
        </Pressable>

        {/* Join / Already Joined / Edit row */}
        {isCreator ? (
          <View style={styles.joinedContainer}>
            <ModernButton
              title="Edit Event"
              onPress={() => router.push(`/edit-event?eventId=${event.id}`)}
              variant="outline"
              size="large"
              style={styles.alreadyJoinedButton}
            />
            <Pressable
              onPress={handleDeleteEvent}
              style={({ pressed }) => [
                styles.leaveButton,
                {
                  backgroundColor: "#EF444415",
                  borderWidth: 1.5,
                  borderColor: "#EF4444",
                },
                pressed && { opacity: 0.7 },
              ]}
              disabled={deleting}
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <IconSymbol name="trash.fill" size={18} color="#EF4444" />
              )}
            </Pressable>
          </View>
        ) : isAttending ? (
          <View style={styles.joinedContainer}>
            <View
              style={[
                styles.alreadyJoinedButton,
                styles.attendingBadge,
                {
                  backgroundColor: colors.primary + "15",
                  borderColor: colors.primary + "50",
                },
              ]}
            >
              <IconSymbol
                name="checkmark.circle.fill"
                size={18}
                color={colors.primary}
              />
              <ThemedText
                style={[
                  styles.attendingBadgeText,
                  { color: colors.primary, fontFamily: Fonts.bodyBold },
                ]}
              >
                You're Going!
              </ThemedText>
            </View>
            <Pressable
              onPress={handleJoinLeave}
              style={({ pressed }) => [
                styles.leaveButton,
                {
                  backgroundColor: colors.notification + "15",
                  borderWidth: 1.5,
                  borderColor: colors.notification,
                },
                pressed && { opacity: 0.7 },
              ]}
              disabled={joining}
            >
              {joining ? (
                <ActivityIndicator size="small" color={colors.notification} />
              ) : (
                <IconSymbol
                  name="xmark"
                  size={18}
                  color={colors.notification}
                />
              )}
            </Pressable>
          </View>
        ) : (
          <ModernButton
            title={joining ? "Joining..." : "Join Event"}
            onPress={handleJoinLeave}
            variant="primary"
            size="large"
            style={styles.joinButton}
            loading={joining}
          />
        )}
      </Animated.View>

      {/* About Modal */}
      <Modal
        visible={activeModal === "about"}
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
              About Event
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
            <ThemedText
              style={[styles.modalDescription, { fontFamily: Fonts.body }]}
            >
              {event.description}
            </ThemedText>

            <View style={styles.modalSection}>
              <ThemedText
                style={[
                  styles.modalSectionTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Organizer
              </ThemedText>
              <Pressable
                style={[styles.organizerCard, { backgroundColor: colors.card }]}
                onPress={() => {
                  setActiveModal(null);
                  router.push(
                    `/user-profile?userId=${event.createdBy.id || (event.createdBy as any)._id}`,
                  );
                }}
              >
                {event.createdBy.profilePicture ? (
                  <TouchableOpacity
                    onPress={() => {
                      const creatorId =
                        (event.createdBy as any).id ||
                        (event.createdBy as any)._id;
                      if (creatorId) openStory(creatorId);
                    }}
                    activeOpacity={0.8}
                  >
                    <Image
                      source={{
                        uri: event.createdBy.profilePicture.startsWith("/")
                          ? `${getBaseUrl()}${event.createdBy.profilePicture}`
                          : event.createdBy.profilePicture,
                      }}
                      style={[styles.organizerAvatar, { borderRadius: 22 }]}
                    />
                  </TouchableOpacity>
                ) : (
                  <View
                    style={[
                      styles.organizerAvatar,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.organizerInitial,
                        { color: colors.background, fontFamily: Fonts.display },
                      ]}
                    >
                      {event.createdBy.displayName?.[0] ||
                        event.createdBy.username[0]}
                    </ThemedText>
                  </View>
                )}
                <View style={styles.organizerInfo}>
                  <ThemedText
                    style={[
                      styles.organizerName,
                      { fontFamily: Fonts.bodyBold },
                    ]}
                  >
                    {event.createdBy.displayName || event.createdBy.username}
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.organizerUsername,
                      { color: colors.icon, fontFamily: Fonts.body },
                    ]}
                  >
                    @{event.createdBy.username}
                  </ThemedText>
                </View>
                <Pressable
                  style={[
                    styles.messageButton,
                    { backgroundColor: colors.primary + "20" },
                  ]}
                >
                  <IconSymbol
                    name="message.fill"
                    size={20}
                    color={colors.primary}
                  />
                </Pressable>
              </Pressable>
            </View>

            {/* Event Images */}
            {event.images && event.images.length > 0 && (
              <View style={styles.modalSection}>
                <ThemedText
                  style={[
                    styles.modalSectionTitle,
                    { fontFamily: Fonts.displayRegular },
                  ]}
                >
                  Event Images
                </ThemedText>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.eventImagesContainer}
                >
                  {event.images.map((imageUrl, index) => {
                    const absoluteUrl = imageUrl.startsWith("/")
                      ? `${getBaseUrl()}${imageUrl}`
                      : imageUrl;
                    return (
                      <View key={index} style={styles.eventImageWrapper}>
                        <Image
                          source={{ uri: absoluteUrl }}
                          style={[
                            styles.eventImage,
                            { borderColor: colors.border },
                          ]}
                          resizeMode="cover"
                        />
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Event Links */}
            {event.links && event.links.length > 0 && (
              <View style={styles.modalSection}>
                <ThemedText
                  style={[
                    styles.modalSectionTitle,
                    { fontFamily: Fonts.displayRegular },
                  ]}
                >
                  Related Links
                </ThemedText>
                <View style={styles.eventLinksContainer}>
                  {event.links.map((link, index) => (
                    <Pressable
                      key={index}
                      style={[
                        styles.eventLinkCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={() => Linking.openURL(link)}
                    >
                      <View
                        style={[
                          styles.linkIconContainer,
                          { backgroundColor: colors.primary + "20" },
                        ]}
                      >
                        <IconSymbol
                          name="link"
                          size={18}
                          color={colors.primary}
                        />
                      </View>
                      <ThemedText
                        style={[
                          styles.eventLinkText,
                          { color: colors.primary, fontFamily: Fonts.body },
                        ]}
                        numberOfLines={1}
                      >
                        {link}
                      </ThemedText>
                      <IconSymbol
                        name="arrow.up.forward"
                        size={16}
                        color={colors.icon}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Chat Modal */}
      <Modal
        visible={activeModal === "chat"}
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
            style={[
              styles.modalHeader,
              { borderBottomColor: colors.border, paddingTop: 20 },
            ]}
          >
            <View style={styles.chatHeaderLeft}>
              <ThemedText
                style={[styles.modalTitle, { fontFamily: Fonts.display }]}
              >
                Live Chat
              </ThemedText>
              <View style={[styles.liveBadge, { borderColor: colors.accent }]}>
                <ThemedText
                  style={[
                    styles.liveText,
                    { color: colors.accent, fontFamily: Fonts.bodyBold },
                  ]}
                >
                  LIVE
                </ThemedText>
              </View>
            </View>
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
            ref={chatScrollRef}
            style={styles.chatMessages}
            contentContainerStyle={styles.chatMessagesContent}
            showsVerticalScrollIndicator={false}
          >
            {(() => {
              const attendeeIds = new Set(
                (event.attendees || []).map((a: any) => a.id || a._id),
              );
              const creatorId =
                (event.createdBy as any).id || (event.createdBy as any)._id;
              return chatMessages.map((msg, index) => {
                const isOrganizer = msg.userId === creatorId;
                const isGoing = attendeeIds.has(msg.userId);
                return (
                  <View key={msg.id} style={styles.messageRow}>
                    <Pressable
                      onPress={() => {
                        setActiveModal(null);
                        router.push(`/user-profile?userId=${msg.userId}`);
                      }}
                    >
                      {msg.profilePicture ? (
                        <Image
                          source={{
                            uri: msg.profilePicture.startsWith("/")
                              ? `${getBaseUrl()}${msg.profilePicture}`
                              : msg.profilePicture,
                          }}
                          style={styles.chatAvatarImage}
                        />
                      ) : (
                        <View
                          style={[
                            styles.chatAvatarContainer,
                            { backgroundColor: colors.card },
                          ]}
                        >
                          <ThemedText
                            style={[
                              styles.chatAvatarText,
                              {
                                color: colors.primary,
                                fontFamily: Fonts.bodyBold,
                              },
                            ]}
                          >
                            {msg.username[0]}
                          </ThemedText>
                        </View>
                      )}
                    </Pressable>

                    <View style={styles.messageContent}>
                      <View style={styles.messageHeader}>
                        <Pressable
                          onPress={() => {
                            setActiveModal(null);
                            router.push(`/user-profile?userId=${msg.userId}`);
                          }}
                        >
                          <ThemedText
                            style={[
                              styles.messageUsername,
                              {
                                color: colors.primary,
                                fontFamily: Fonts.bodyBold,
                              },
                            ]}
                          >
                            {msg.username}
                          </ThemedText>
                        </Pressable>

                        {/* Attendance flare badge */}
                        {isOrganizer ? (
                          <View
                            style={[
                              styles.flareBadge,
                              {
                                backgroundColor: colors.primary + "22",
                                borderColor: colors.primary + "55",
                              },
                            ]}
                          >
                            <ThemedText
                              style={[
                                styles.flareText,
                                {
                                  color: colors.primary,
                                  fontFamily: Fonts.bodyBold,
                                },
                              ]}
                            >
                              ✦ Organizer
                            </ThemedText>
                          </View>
                        ) : isGoing ? (
                          <View
                            style={[
                              styles.flareBadge,
                              {
                                backgroundColor: "#22c55e22",
                                borderColor: "#22c55e55",
                              },
                            ]}
                          >
                            <ThemedText
                              style={[
                                styles.flareText,
                                {
                                  color: "#22c55e",
                                  fontFamily: Fonts.bodyBold,
                                },
                              ]}
                            >
                              ✓ Going
                            </ThemedText>
                          </View>
                        ) : (
                          <View
                            style={[
                              styles.flareBadge,
                              {
                                backgroundColor: colors.icon + "18",
                                borderColor: colors.icon + "35",
                              },
                            ]}
                          >
                            <ThemedText
                              style={[
                                styles.flareText,
                                { color: colors.icon, fontFamily: Fonts.body },
                              ]}
                            >
                              Not going
                            </ThemedText>
                          </View>
                        )}

                        <ThemedText
                          style={[styles.messageDot, { color: colors.icon }]}
                        >
                          •
                        </ThemedText>
                        <ThemedText
                          style={[
                            styles.messageTime,
                            { color: colors.icon, fontFamily: Fonts.body },
                          ]}
                        >
                          {formatMessageTime(msg.timestamp)}
                        </ThemedText>
                      </View>
                      <ThemedText
                        style={[
                          styles.messageText,
                          { color: colors.text, fontFamily: Fonts.body },
                        ]}
                      >
                        {msg.message}
                      </ThemedText>
                    </View>
                  </View>
                );
              });
            })()}
          </ScrollView>

          <View
            style={[
              styles.chatInputContainer,
              {
                backgroundColor: colors.background,
                borderTopColor: isChatInputFocused
                  ? colors.primary
                  : colors.border,
                borderTopWidth: isChatInputFocused ? 2 : 1,
              },
            ]}
          >
            <TextInput
              style={[
                styles.chatInput,
                {
                  color: colors.text,
                  backgroundColor: colors.card,
                  fontFamily: Fonts.body,
                  borderWidth: 2,
                  borderColor: isChatInputFocused
                    ? colors.primary
                    : colors.border,
                },
              ]}
              placeholder="Say something..."
              placeholderTextColor={colors.icon}
              value={newMessage}
              onChangeText={setNewMessage}
              onSubmitEditing={handleSendMessage}
              onFocus={() => setIsChatInputFocused(true)}
              onBlur={() => setIsChatInputFocused(false)}
              returnKeyType="send"
              multiline
              maxLength={500}
            />
            <Animated.View style={sendAnimStyle}>
              <Pressable
                style={[
                  styles.sendButton,
                  {
                    backgroundColor: newMessage.trim()
                      ? colors.primary
                      : colors.card,
                    shadowColor: newMessage.trim()
                      ? colors.primary
                      : "transparent",
                    shadowOpacity: newMessage.trim() ? 0.55 : 0,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: newMessage.trim() ? 8 : 0,
                  },
                ]}
                onPress={() => {
                  sendScale.value = withSpring(0.82, { damping: 8 }, () => {
                    sendScale.value = withSpring(1, { damping: 6 });
                  });
                  handleSendMessage();
                }}
                onPressIn={() => {
                  sendScale.value = withSpring(0.88);
                }}
                onPressOut={() => {
                  sendScale.value = withSpring(1);
                }}
                disabled={!newMessage.trim()}
              >
                <IconSymbol
                  name="arrow.up"
                  size={20}
                  color={newMessage.trim() ? colors.background : colors.icon}
                />
              </Pressable>
            </Animated.View>
          </View>
        </View>
      </Modal>

      {/* Attendees Modal */}
      <Modal
        visible={activeModal === "attendees"}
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
              Attendees ({attendeesCount})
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
            {event.attendees && event.attendees.length > 0 ? (
              event.attendees.map((attendee: any, index: number) => (
                <Pressable
                  key={index}
                  style={[
                    styles.attendeeCard,
                    { backgroundColor: colors.card },
                  ]}
                  onPress={() => {
                    setActiveModal(null);
                    const attendeeId = attendee._id || attendee.id;
                    if (attendeeId)
                      router.push(`/user-profile?userId=${attendeeId}`);
                  }}
                >
                  {attendee.profilePicture ? (
                    <Image
                      source={{
                        uri: attendee.profilePicture.startsWith("/")
                          ? `${getBaseUrl()}${attendee.profilePicture}`
                          : attendee.profilePicture,
                      }}
                      style={[styles.attendeeAvatar, { borderRadius: 22 }]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.attendeeAvatar,
                        { backgroundColor: colors.primary },
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.attendeeInitial,
                          {
                            color: colors.background,
                            fontFamily: Fonts.bodyBold,
                          },
                        ]}
                      >
                        {attendee.displayName?.[0] ||
                          attendee.username?.[0] ||
                          "A"}
                      </ThemedText>
                    </View>
                  )}
                  <View style={styles.attendeeInfo}>
                    <ThemedText
                      style={[
                        styles.attendeeName,
                        { fontFamily: Fonts.bodyBold },
                      ]}
                    >
                      {attendee.displayName || attendee.username || "Anonymous"}
                    </ThemedText>
                    {attendee.username && (
                      <ThemedText
                        style={[
                          styles.attendeeUsername,
                          { color: colors.icon, fontFamily: Fonts.body },
                        ]}
                      >
                        @{attendee.username}
                      </ThemedText>
                    )}
                  </View>
                  <IconSymbol
                    name="chevron.right"
                    size={18}
                    color={colors.icon}
                  />
                </Pressable>
              ))
            ) : (
              <View style={styles.emptyState}>
                <IconSymbol name="person.2" size={48} color={colors.icon} />
                <ThemedText
                  style={[
                    styles.emptyText,
                    { color: colors.icon, fontFamily: Fonts.body },
                  ]}
                >
                  No attendees yet
                </ThemedText>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
  },
  heroGradient: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  heroNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  heroContent: {
    gap: 14,
  },
  heroAccentLine: {
    width: 36,
    height: 3,
    borderRadius: 2,
    marginBottom: 4,
  },
  eventTitle: {
    fontSize: 34,
    lineHeight: 40,
  },
  heroBadges: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 12,
  },
  locationBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  locationText: {
    fontSize: 13,
    flex: 1,
  },
  distancePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  distanceText: {
    fontSize: 11,
  },
  actionsGrid: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    gap: 10,
  },
  actionCard: {
    flex: 1,
    paddingVertical: 18,
    paddingHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
  },
  actionCardPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  actionIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  liveDot: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: "white",
  },
  actionTitle: {
    fontSize: 13,
    textAlign: "center",
  },
  actionSubtitle: {
    fontSize: 11,
    textAlign: "center",
  },
  tagsSection: {
    paddingHorizontal: 16,
    marginBottom: 8,
    marginTop: 8,
  },
  tagsContainer: {
    gap: 8,
    paddingRight: 16,
  },
  tag: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
  },
  bottomBar: {
    padding: 16,
    paddingBottom: Platform.OS === "ios" ? 32 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  watchLiveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  watchLiveDotWrapper: {
    width: 14,
    height: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  watchLiveDotPulse: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    opacity: 0.4,
  },
  watchLiveDotCore: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  watchLiveText: {
    fontSize: 15,
    letterSpacing: 0.3,
  },
  joinButton: {
    width: "100%",
  },
  joinedContainer: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  alreadyJoinedButton: {
    flex: 1,
  },
  attendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  attendingBadgeText: {
    fontSize: 15,
  },
  leaveButton: {
    width: 50,
    height: 50,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 60, // fallback; overridden inline with insets
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 24,
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  modalDescription: {
    fontSize: 16,
    lineHeight: 26,
    opacity: 0.9,
    marginBottom: 32,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 20,
    marginBottom: 16,
  },
  organizerCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  organizerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  organizerInitial: {
    fontSize: 24,
  },
  organizerInfo: {
    flex: 1,
  },
  organizerName: {
    fontSize: 16,
  },
  organizerUsername: {
    fontSize: 14,
    marginTop: 2,
  },
  messageButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  chatHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  liveBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  liveText: {
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  chatMessages: {
    flex: 1,
  },
  chatMessagesContent: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  messageRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
    alignItems: "flex-start",
  },
  chatAvatarContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  chatAvatarText: {
    fontSize: 12,
    fontWeight: "bold",
  },
  chatAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginTop: 2,
  },
  messageContent: {
    flex: 1,
    gap: 2,
  },
  messageHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  messageUsername: {
    fontSize: 13,
  },
  messageDot: {
    fontSize: 10,
    opacity: 0.5,
  },
  messageTime: {
    fontSize: 12,
    opacity: 0.6,
  },
  flareBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  flareText: {
    fontSize: 9,
    letterSpacing: 0.1,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  chatInputContainer: {
    flexDirection: "row",
    padding: 12,
    paddingBottom: Platform.OS === "ios" ? 34 : 12,
    gap: 12,
    borderTopWidth: 1,
    alignItems: "flex-end",
  },
  chatInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    fontSize: 15,
    maxHeight: 120,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  attendeeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    gap: 12,
  },
  attendeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  attendeeInitial: {
    fontSize: 18,
  },
  attendeeInfo: {
    flex: 1,
  },
  attendeeName: {
    fontSize: 15,
  },
  attendeeUsername: {
    fontSize: 13,
    marginTop: 2,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
  },
  // Event Images Styles
  eventImagesContainer: {
    gap: 12,
    paddingRight: 20,
  },
  eventImageWrapper: {
    width: 200,
    height: 200,
    borderRadius: 16,
    overflow: "hidden",
  },
  eventImage: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
    borderWidth: 1,
  },
  // Event Links Styles
  eventLinksContainer: {
    gap: 12,
  },
  eventLinkCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  linkIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  eventLinkText: {
    fontSize: 14,
    flex: 1,
  },
});
