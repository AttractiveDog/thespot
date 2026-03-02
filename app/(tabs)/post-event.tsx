import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { createEvent, uploadEventImages } from "@/lib/api";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import {
    Alert,
    Animated,
    Image,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function PostEventScreen() {
  const { user, token } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  // Core quick-post fields
  const [eventTitle, setEventTitle] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDate, setEventDate] = useState(new Date());
  const [eventTime, setEventTime] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [locationCoordinates, setLocationCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  // Advanced options fields
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [eventDescription, setEventDescription] = useState("");
  const [eventTags, setEventTags] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [eventLinks, setEventLinks] = useState<string[]>([]);
  const [currentLink, setCurrentLink] = useState("");

  // Animation for advanced section
  const advancedAnim = useRef(new Animated.Value(0)).current;

  const toggleAdvanced = () => {
    const next = !showAdvanced;
    setShowAdvanced(next);
    Animated.spring(advancedAnim, {
      toValue: next ? 1 : 0,
      useNativeDriver: false,
      tension: 80,
      friction: 10,
    }).start();
  };

  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const location = await Location.getCurrentPositionAsync({});
      setLocationCoordinates({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        const locationString = `${address.city || address.region || "Unknown"}, ${
          address.country || "Unknown"
        }`;
        setEventLocation(locationString);
      }
    } catch (error) {
      console.error("Error getting location:", error);
    } finally {
      setIsGettingLocation(false);
    }
  };

  const formatDate = (date: Date) =>
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const formatTime = (date: Date) =>
    date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

  const pickImages = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Please allow access to your photo library",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: 5 - selectedImages.length,
      });
      if (!result.canceled && result.assets) {
        const newImages = result.assets.map((asset) => asset.uri);
        setSelectedImages((prev) => [...prev, ...newImages].slice(0, 5));
      }
    } catch (error) {
      Alert.alert("Error", "Failed to pick images");
    }
  };

  const removeImage = (index: number) =>
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));

  const addLink = () => {
    if (currentLink.trim() && eventLinks.length < 5) {
      setEventLinks((prev) => [...prev, currentLink.trim()]);
      setCurrentLink("");
    }
  };

  const removeLink = (index: number) =>
    setEventLinks((prev) => prev.filter((_, i) => i !== index));

  const resetForm = () => {
    setEventTitle("");
    setEventDescription("");
    setEventLocation("");
    setEventDate(new Date());
    setEventTime(new Date());
    setEventTags("");
    setSelectedImages([]);
    setEventLinks([]);
    setCurrentLink("");
    setLocationCoordinates(null);
    if (showAdvanced) toggleAdvanced();
  };

  const handlePostEvent = async () => {
    if (!eventTitle.trim() || !eventLocation.trim()) {
      Alert.alert("Missing Info", "Please enter a title and location");
      return;
    }
    if (!token) {
      Alert.alert("Not logged in", "You must be logged in to post an event");
      return;
    }

    setIsLoading(true);
    try {
      let uploadedImageUrls: string[] = [];
      if (selectedImages.length > 0) {
        const uploadResult = await uploadEventImages(selectedImages, token);
        uploadedImageUrls = uploadResult.urls;
      }

      const eventDateTime = new Date(eventDate);
      const [timeString, period] = eventTime
        .toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
        .split(" ");
      const [hours, minutes] = timeString.split(":");
      let hour24 = parseInt(hours);
      if (period === "PM" && hour24 !== 12) hour24 += 12;
      if (period === "AM" && hour24 === 12) hour24 = 0;
      eventDateTime.setHours(hour24, parseInt(minutes));

      const eventData = {
        title: eventTitle.trim(),
        description: eventDescription.trim() || eventTitle.trim(),
        location: eventLocation.trim(),
        coordinates: locationCoordinates || undefined,
        date: eventDateTime.toISOString(),
        time: formatTime(eventTime),
        tags: eventTags.trim(),
        images: uploadedImageUrls.length > 0 ? uploadedImageUrls : undefined,
        links: eventLinks.length > 0 ? eventLinks : undefined,
        isPublic: true,
      };

      await createEvent(eventData, token);

      Alert.alert("Posted! 🎉", "Your event is live!", [
        { text: "Done", onPress: resetForm },
      ]);
    } catch (error: any) {
      Alert.alert(
        "Error",
        error.message || "Failed to post event. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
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
        <View style={{ flex: 1 }}>
          <ThemedText style={styles.headerTitle}>New Event</ThemedText>
          <ThemedText
            style={[styles.headerSub, { color: colors.tabIconDefault }]}
          >
            Quick-post in seconds
          </ThemedText>
        </View>
        <View
          style={[
            styles.headerBadge,
            { backgroundColor: colors.primary + "20" },
          ]}
        >
          <IconSymbol size={22} color={colors.primary} name="sparkles" />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Quick Post Card ─── */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Title */}
          <TextInput
            style={[
              styles.titleInput,
              { color: colors.text, borderBottomColor: colors.border },
            ]}
            placeholder="What's happening? ✨"
            placeholderTextColor={colors.tabIconDefault}
            value={eventTitle}
            onChangeText={setEventTitle}
            returnKeyType="next"
            autoCapitalize="words"
          />

          {/* Description */}
          <TextInput
            style={[
              styles.descInput,
              { color: colors.text, borderBottomColor: colors.border },
            ]}
            placeholder="Add a description… (optional)"
            placeholderTextColor={colors.tabIconDefault}
            value={eventDescription}
            onChangeText={setEventDescription}
            multiline
            numberOfLines={3}
            autoCapitalize="sentences"
            textAlignVertical="top"
          />

          {/* Location row */}
          <View style={styles.row}>
            <IconSymbol
              name="location.circle.fill"
              size={18}
              color={colors.primary}
            />
            <TextInput
              style={[styles.rowInput, { color: colors.text }]}
              placeholder={isGettingLocation ? "Getting location…" : "Location"}
              placeholderTextColor={colors.tabIconDefault}
              value={eventLocation}
              onChangeText={setEventLocation}
              editable={!isGettingLocation}
            />
            <TouchableOpacity
              onPress={getCurrentLocation}
              disabled={isGettingLocation}
              style={styles.rowAction}
            >
              <IconSymbol
                name={isGettingLocation ? "arrow.clockwise" : "location.fill"}
                size={16}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>

          {/* Date + Time row */}
          <View style={styles.dtRow}>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={[
                styles.dtChip,
                {
                  backgroundColor: colors.primary + "15",
                  borderColor: colors.primary + "40",
                },
              ]}
            >
              <IconSymbol name="calendar" size={15} color={colors.primary} />
              <ThemedText style={[styles.dtText, { color: colors.primary }]}>
                {formatDate(eventDate)}
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={() => setShowTimePicker(true)}
              style={[
                styles.dtChip,
                {
                  backgroundColor: colors.primary + "15",
                  borderColor: colors.primary + "40",
                },
              ]}
            >
              <IconSymbol name="clock.fill" size={15} color={colors.primary} />
              <ThemedText style={[styles.dtText, { color: colors.primary }]}>
                {formatTime(eventTime)}
              </ThemedText>
            </Pressable>
          </View>

          {/* Post Button */}
          <Pressable
            onPress={handlePostEvent}
            disabled={isLoading}
            style={({ pressed }) => [
              styles.postBtn,
              {
                backgroundColor: colors.primary,
                opacity: pressed || isLoading ? 0.75 : 1,
              },
            ]}
          >
            <IconSymbol name="paperplane.fill" size={18} color="#fff" />
            <ThemedText style={styles.postBtnText}>
              {isLoading ? "Posting…" : "Post Event"}
            </ThemedText>
          </Pressable>
        </View>

        {/* ─── Advanced Toggle ─── */}
        <TouchableOpacity
          onPress={toggleAdvanced}
          style={[styles.advancedToggle, { borderColor: colors.border }]}
          activeOpacity={0.7}
        >
          <IconSymbol
            name={showAdvanced ? "chevron.up" : "chevron.down"}
            size={15}
            color={colors.tabIconDefault}
          />
          <ThemedText
            style={[
              styles.advancedToggleText,
              { color: colors.tabIconDefault },
            ]}
          >
            {showAdvanced ? "Hide advanced options" : "Advanced options"}
          </ThemedText>
          {(eventDescription ||
            eventTags ||
            selectedImages.length > 0 ||
            eventLinks.length > 0) && (
            <View
              style={[styles.advancedDot, { backgroundColor: colors.primary }]}
            />
          )}
        </TouchableOpacity>

        {/* ─── Advanced Section ─── */}
        {showAdvanced && (
          <View
            style={[
              styles.advancedCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {/* Tags */}
            <View style={styles.advField}>
              <ThemedText
                style={[styles.advLabel, { color: colors.tabIconDefault }]}
              >
                Tags
              </ThemedText>
              <TextInput
                style={[
                  styles.advInput,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                  },
                ]}
                placeholder="music, outdoor, free…"
                placeholderTextColor={colors.tabIconDefault}
                value={eventTags}
                onChangeText={setEventTags}
                autoCapitalize="none"
              />
            </View>

            {/* Images */}
            <View style={styles.advField}>
              <View style={styles.advLabelRow}>
                <ThemedText
                  style={[styles.advLabel, { color: colors.tabIconDefault }]}
                >
                  Images
                </ThemedText>
                <ThemedText
                  style={[styles.advHint, { color: colors.tabIconDefault }]}
                >
                  {selectedImages.length}/5
                </ThemedText>
              </View>

              {selectedImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.imgRow}
                >
                  {selectedImages.map((uri, index) => (
                    <View key={index} style={styles.imgWrap}>
                      <Image source={{ uri }} style={styles.imgThumb} />
                      <Pressable
                        onPress={() => removeImage(index)}
                        style={[
                          styles.imgRemove,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <IconSymbol name="xmark" size={10} color="white" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              {selectedImages.length < 5 && (
                <Pressable
                  onPress={pickImages}
                  style={[
                    styles.addImgBtn,
                    {
                      borderColor: colors.primary,
                      backgroundColor: colors.primary + "10",
                    },
                  ]}
                >
                  <IconSymbol
                    name="photo.badge.plus"
                    size={18}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[styles.addImgText, { color: colors.primary }]}
                  >
                    {selectedImages.length === 0 ? "Add Images" : "Add More"}
                  </ThemedText>
                </Pressable>
              )}
            </View>

            {/* Links */}
            <View style={styles.advField}>
              <View style={styles.advLabelRow}>
                <ThemedText
                  style={[styles.advLabel, { color: colors.tabIconDefault }]}
                >
                  Links
                </ThemedText>
                <ThemedText
                  style={[styles.advHint, { color: colors.tabIconDefault }]}
                >
                  {eventLinks.length}/5
                </ThemedText>
              </View>

              {eventLinks.map((link, index) => (
                <View
                  key={index}
                  style={[
                    styles.linkRow,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <IconSymbol name="link" size={14} color={colors.primary} />
                  <ThemedText style={styles.linkText} numberOfLines={1}>
                    {link}
                  </ThemedText>
                  <Pressable onPress={() => removeLink(index)}>
                    <IconSymbol
                      name="xmark.circle.fill"
                      size={18}
                      color={colors.tabIconDefault}
                    />
                  </Pressable>
                </View>
              ))}

              {eventLinks.length < 5 && (
                <View style={styles.linkInputRow}>
                  <TextInput
                    style={[
                      styles.advInput,
                      styles.linkInputFlex,
                      {
                        color: colors.text,
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                      },
                    ]}
                    placeholder="https://example.com"
                    placeholderTextColor={colors.tabIconDefault}
                    value={currentLink}
                    onChangeText={setCurrentLink}
                    keyboardType="url"
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={addLink}
                  />
                  <Pressable
                    onPress={addLink}
                    disabled={!currentLink.trim()}
                    style={[
                      styles.addLinkBtn,
                      {
                        backgroundColor: currentLink.trim()
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                  >
                    <IconSymbol name="plus" size={16} color="white" />
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ─── Date picker ─── */}
      {showDatePicker &&
        (Platform.OS === "ios" ? (
          <Modal visible={showDatePicker} transparent animationType="fade">
            <Pressable
              style={styles.modalOverlay}
              onPress={() => setShowDatePicker(false)}
            >
              <Pressable
                style={[styles.modalBox, { backgroundColor: colors.card }]}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.modalTop}>
                  <IconSymbol
                    name="calendar"
                    size={20}
                    color={colors.primary}
                  />
                  <ThemedText style={styles.modalTitle}>Pick a Date</ThemedText>
                </View>
                <DateTimePicker
                  value={eventDate}
                  mode="date"
                  display="spinner"
                  textColor={colors.text}
                  onChange={(_, d) => {
                    if (d) setEventDate(d);
                  }}
                />
                <Pressable
                  onPress={() => setShowDatePicker(false)}
                  style={[
                    styles.modalDone,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <ThemedText style={styles.modalDoneText}>Done</ThemedText>
                </Pressable>
              </Pressable>
            </Pressable>
          </Modal>
        ) : (
          <DateTimePicker
            value={eventDate}
            mode="date"
            display="default"
            onChange={(_, d) => {
              setShowDatePicker(false);
              if (d) setEventDate(d);
            }}
          />
        ))}

      {/* ─── Time picker ─── */}
      {showTimePicker &&
        (Platform.OS === "ios" ? (
          <Modal visible={showTimePicker} transparent animationType="fade">
            <Pressable
              style={styles.modalOverlay}
              onPress={() => setShowTimePicker(false)}
            >
              <Pressable
                style={[styles.modalBox, { backgroundColor: colors.card }]}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.modalTop}>
                  <IconSymbol
                    name="clock.fill"
                    size={20}
                    color={colors.primary}
                  />
                  <ThemedText style={styles.modalTitle}>Pick a Time</ThemedText>
                </View>
                <DateTimePicker
                  value={eventTime}
                  mode="time"
                  display="spinner"
                  textColor={colors.text}
                  onChange={(_, t) => {
                    if (t) setEventTime(t);
                  }}
                />
                <Pressable
                  onPress={() => setShowTimePicker(false)}
                  style={[
                    styles.modalDone,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <ThemedText style={styles.modalDoneText}>Done</ThemedText>
                </Pressable>
              </Pressable>
            </Pressable>
          </Modal>
        ) : (
          <DateTimePicker
            value={eventTime}
            mode="time"
            display="default"
            onChange={(_, t) => {
              setShowTimePicker(false);
              if (t) setEventTime(t);
            }}
          />
        ))}
    </View>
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
  headerSub: {
    fontSize: 12,
    marginTop: 1,
  },
  headerBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Scroll */
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 14, paddingTop: 14, gap: 10 },

  /* Quick card */
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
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

  /* Title */
  titleInput: {
    fontSize: 18,
    fontFamily: Fonts.displayRegular,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },

  /* Description (quick-post card) */
  descInput: {
    fontSize: 14,
    fontFamily: Fonts.body,
    paddingTop: 6,
    paddingBottom: 6,
    minHeight: 60,
    borderBottomWidth: 1,
  },

  /* Location row */
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  rowInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: Fonts.body,
    paddingVertical: 6,
  },
  rowAction: {
    padding: 6,
  },

  /* Date/time chips */
  dtRow: {
    flexDirection: "row",
    gap: 8,
  },
  dtChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  dtText: {
    fontSize: 13,
    fontFamily: Fonts.bodyBold,
  },

  /* Post button */
  postBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  postBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: Fonts.bodyBold,
  },

  /* Advanced toggle */
  advancedToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  advancedToggleText: {
    fontSize: 13,
  },
  advancedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginLeft: 2,
  },

  /* Advanced card */
  advancedCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 14,
  },
  advField: { gap: 6 },
  advLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  advLabel: {
    fontSize: 12,
    fontFamily: Fonts.bodyBold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  advHint: { fontSize: 12 },
  advInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: Fonts.body,
  },
  advTextArea: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontFamily: Fonts.body,
    minHeight: 76,
    textAlignVertical: "top",
  },

  /* Images */
  imgRow: { marginBottom: 6 },
  imgWrap: { position: "relative", marginRight: 8 },
  imgThumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: "#f0f0f0",
  },
  imgRemove: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  addImgBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: "dashed",
    justifyContent: "center",
  },
  addImgText: { fontSize: 14, fontFamily: Fonts.bodyBold },

  /* Links */
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 4,
  },
  linkText: { flex: 1, fontSize: 13 },
  linkInputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  linkInputFlex: { flex: 1 },
  addLinkBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalBox: {
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 380,
    gap: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
      },
      android: { elevation: 8 },
    }),
  },
  modalTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: Fonts.displayRegular,
  },
  modalDone: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  modalDoneText: {
    color: "#fff",
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
  },
});
