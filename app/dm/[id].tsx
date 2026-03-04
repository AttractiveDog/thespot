import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useStory } from "@/contexts/StoryContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  DirectMessage,
  getDMsWithUser,
  getUserProfile,
  sendDM,
} from "@/lib/api";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DMScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { token, user: currentUser } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [selectedMessage, setSelectedMessage] = useState<DirectMessage | null>(
    null,
  );
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const { openStory } = useStory();

  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!token || !id) return;
    try {
      const res = await getDMsWithUser(id, token);
      setMessages(res.messages);
    } catch (err) {
      console.error("Failed to fetch DMs:", err);
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  const fetchUserProfile = useCallback(async () => {
    if (!token || !id) return;
    try {
      const res = await getUserProfile(id, token);
      setOtherUser(res.user);
    } catch (err) {
      console.error("Failed to fetch user profile:", err);
    }
  }, [id, token]);

  useEffect(() => {
    fetchMessages();
    fetchUserProfile();

    // Poll for new messages every 5 seconds
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [fetchMessages, fetchUserProfile]);

  const handleSend = async () => {
    if (!inputText.trim() || !token || !id || sending) return;

    const messageText = inputText.trim();
    setInputText("");
    setSending(true);

    try {
      const res = await sendDM(id, messageText, token);
      setMessages((prev) => [...prev, res.message]);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (err) {
      console.error("Error sending DM:", err);
      // Optional: show toast error
    } finally {
      setSending(false);
    }
  };

  const renderMessage = ({
    item,
    index,
  }: {
    item: DirectMessage;
    index: number;
  }) => {
    const isOwn =
      item.sender._id === currentUser?.id ||
      item.sender._id === (currentUser as any)?._id;

    // Check if the next message is from the same sender (avatar grouping)
    const nextMessage = messages[index + 1];
    const isLastInGroup =
      !nextMessage || nextMessage.sender._id !== item.sender._id;

    const otherBubbleColor = colorScheme === "dark" ? "#2B2B2B" : "#F1F1F1";
    const otherTextColor = colorScheme === "dark" ? "#fff" : "#000";

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onLongPress={() => setSelectedMessage(item)}
        delayLongPress={200}
      >
        <View
          style={[
            styles.messageGroup,
            isOwn ? styles.messageGroupRight : styles.messageGroupLeft,
          ]}
        >
          {!isOwn && (
            <View style={styles.avatarContainer}>
              {isLastInGroup ? (
                otherUser?.profilePicture ? (
                  <Image
                    source={{ uri: otherUser.profilePicture }}
                    style={styles.avatar}
                  />
                ) : (
                  <View
                    style={[styles.avatar, { backgroundColor: colors.border }]}
                  />
                )
              ) : (
                // Reserve space but don't show avatar
                <View style={styles.avatar} />
              )}
            </View>
          )}
          <View
            style={[
              styles.messageBubbleContainer,
              isOwn ? { alignItems: "flex-end" } : { alignItems: "flex-start" },
            ]}
          >
            <View
              style={[
                styles.messageBubble,
                isOwn
                  ? [styles.messageBubbleOwn, { backgroundColor: "#6B4EFF" }] // blue/purple gradient substitute
                  : [
                      styles.messageBubbleOther,
                      {
                        backgroundColor: otherBubbleColor,
                      },
                    ],
              ]}
            >
              <ThemedText
                style={{ color: isOwn ? "#fff" : otherTextColor, fontSize: 16 }}
              >
                {item.message}
              </ThemedText>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.card,
            paddingTop: insets.top + 10,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <IconSymbol name="chevron.left" size={28} color={colors.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerTitleContainer}
          onPress={() =>
            router.push({ pathname: "/user-profile", params: { userId: id } })
          }
          activeOpacity={0.7}
        >
          {otherUser?.profilePicture ? (
            <TouchableOpacity onPress={() => openStory(id)} activeOpacity={0.8}>
              <Image
                source={{ uri: otherUser.profilePicture }}
                style={styles.headerAvatar}
              />
            </TouchableOpacity>
          ) : (
            <View
              style={[styles.headerAvatar, { backgroundColor: colors.border }]}
            />
          )}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <ThemedText style={styles.headerTitle} numberOfLines={1}>
              {otherUser?.displayName || otherUser?.username || "Loading..."}
            </ThemedText>
            <IconSymbol
              name="chevron.right"
              size={14}
              color={colors.icon}
              style={{ marginLeft: 4 }}
            />
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerActionIcon}>
            <IconSymbol name="phone" size={26} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerActionIcon}>
            <IconSymbol name="video" size={30} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={[
          styles.content,
          Platform.OS === "android" ? { paddingBottom: keyboardHeight } : {},
        ]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item._id || Math.random().toString()}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
            onLayout={() =>
              flatListRef.current?.scrollToEnd({ animated: false })
            }
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={{ alignItems: "center", marginVertical: 16 }}>
                <ThemedText
                  style={{
                    fontSize: 12,
                    color: "#888",
                    fontWeight: "500",
                    textTransform: "uppercase",
                  }}
                >
                  Yesterday 4:16 PM
                </ThemedText>
              </View>
            }
          />
        )}

        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: colors.background,
              paddingBottom:
                Platform.OS === "ios" && insets.bottom > 0
                  ? insets.bottom + 8
                  : 20,
            },
          ]}
        >
          <TouchableOpacity style={styles.cameraButton}>
            <IconSymbol name="camera.fill" size={20} color="#fff" />
          </TouchableOpacity>

          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor: colorScheme === "dark" ? "#1A1A1A" : "#F1F1F1",
              },
            ]}
          >
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="Message..."
              placeholderTextColor={colors.icon}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={1000}
            />
            {inputText.trim().length > 0 ? (
              <TouchableOpacity
                style={styles.sendTextButton}
                onPress={handleSend}
                disabled={sending}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <View style={styles.sendButtonCircle}>
                    <IconSymbol name="arrow.up" size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.inputInnerActions}>
                <TouchableOpacity style={styles.innerIcon}>
                  <IconSymbol name="mic" size={24} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.innerIcon}>
                  <IconSymbol name="photo" size={24} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.innerIcon}>
                  <IconSymbol
                    name="face.smiling"
                    size={24}
                    color={colors.text}
                  />
                </TouchableOpacity>
                <TouchableOpacity style={styles.innerIcon}>
                  <IconSymbol
                    name="plus.circle"
                    size={24}
                    color={colors.text}
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Context Menu Modal */}
      {selectedMessage && (
        <Modal transparent animationType="fade">
          <View
            style={{
              flex: 1,
              backgroundColor:
                colorScheme === "dark"
                  ? "rgba(0,0,0,0.8)"
                  : "rgba(255,255,255,0.85)",
            }}
          >
            <TouchableOpacity
              style={StyleSheet.absoluteFillObject}
              onPress={() => setSelectedMessage(null)}
              activeOpacity={1}
            />

            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
              }}
              pointerEvents="box-none"
            >
              <View
                style={[styles.reactionsBar, { backgroundColor: colors.card }]}
              >
                {["❤️", "😂", "😮", "😢", "😡", "👍"].map((emoji, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.reactionItem}
                    onPress={() => setSelectedMessage(null)}
                  >
                    <ThemedText style={{ fontSize: 28 }}>{emoji}</ThemedText>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={[
                    styles.reactionPlus,
                    {
                      backgroundColor:
                        colorScheme === "dark" ? "#2B2B2B" : "#F1F1F1",
                    },
                  ]}
                  onPress={() => setSelectedMessage(null)}
                >
                  <IconSymbol name="plus" size={24} color={colors.icon} />
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.messageBubble,
                  {
                    backgroundColor:
                      selectedMessage.sender._id === currentUser?.id ||
                      selectedMessage.sender._id === (currentUser as any)?._id
                        ? "#6B4EFF"
                        : colorScheme === "dark"
                          ? "#2B2B2B"
                          : "#F1F1F1",
                    marginVertical: 16,
                  },
                ]}
              >
                <ThemedText
                  style={{
                    color:
                      selectedMessage.sender._id === currentUser?.id ||
                      selectedMessage.sender._id === (currentUser as any)?._id
                        ? "#fff"
                        : colorScheme === "dark"
                          ? "#fff"
                          : "#000",
                    fontSize: 16,
                  }}
                >
                  {selectedMessage.message}
                </ThemedText>
              </View>

              <View
                style={[styles.contextMenu, { backgroundColor: colors.card }]}
              >
                {[
                  { icon: "arrowshape.turn.up.left", text: "Reply" },
                  { icon: "arrowshape.turn.up.right", text: "Forward" },
                  { icon: "doc.on.doc", text: "Copy" },
                  { icon: "character.book.closed", text: "Translate" },
                ].map((item, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.contextMenuItem}
                    onPress={() => setSelectedMessage(null)}
                  >
                    <IconSymbol
                      name={item.icon as any}
                      size={24}
                      color={colors.text}
                    />
                    <ThemedText style={styles.contextMenuText}>
                      {item.text}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
                <View
                  style={[
                    styles.contextMenuDivider,
                    { backgroundColor: colors.border },
                  ]}
                />
                <TouchableOpacity
                  style={styles.contextMenuItem}
                  onPress={() => setSelectedMessage(null)}
                >
                  <IconSymbol
                    name={"exclamationmark.bubble" as any}
                    size={24}
                    color="#FF3B30"
                  />
                  <ThemedText
                    style={[styles.contextMenuText, { color: "#FF3B30" }]}
                  >
                    Report
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
    paddingBottom: 8,
  },
  backButton: {
    padding: 4,
    marginRight: 8,
  },
  headerTitleContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerActionIcon: {
    marginLeft: 16,
    padding: 4,
  },
  content: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    paddingTop: 8,
    gap: 4,
  },
  messageGroup: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 2,
  },
  messageGroupRight: {
    justifyContent: "flex-end",
  },
  messageGroupLeft: {
    justifyContent: "flex-start",
  },
  avatarContainer: {
    marginRight: 8,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  messageBubbleContainer: {
    maxWidth: "75%",
  },
  messageSenderName: {
    fontSize: 12,
    color: "#888",
    marginBottom: 4,
    marginLeft: 4,
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  messageBubbleOwn: {
    borderBottomRightRadius: 4,
  },
  messageBubbleOther: {
    borderBottomLeftRadius: 4,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 20,
    minHeight: 60,
  },
  cameraButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#6B4EFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginBottom: 4,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 24,
    minHeight: 40,
    paddingRight: 8,
    paddingLeft: 16,
    paddingVertical: 4,
    marginBottom: 4,
  },
  input: {
    flex: 1,
    minHeight: 32,
    maxHeight: 120,
    fontSize: 16,
    paddingTop: Platform.OS === "ios" ? 8 : 4,
    paddingBottom: Platform.OS === "ios" ? 8 : 4,
  },
  inputInnerActions: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: Platform.OS === "ios" ? 4 : 8,
  },
  innerIcon: {
    marginLeft: 12,
  },
  sendTextButton: {
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  sendButtonCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#6B4EFF",
    alignItems: "center",
    justifyContent: "center",
  },
  reactionsBar: {
    flexDirection: "row",
    borderRadius: 30,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  reactionItem: {
    marginHorizontal: 4,
  },
  reactionPlus: {
    marginLeft: 4,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  contextMenu: {
    width: 250,
    borderRadius: 16,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  contextMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  contextMenuText: {
    fontSize: 16,
    marginLeft: 16,
    fontWeight: "500",
  },
  contextMenuDivider: {
    height: 1,
    marginVertical: 4,
    marginHorizontal: 16,
  },
});
