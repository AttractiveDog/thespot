import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ModernButton } from "@/components/ui/modern-button";
import { Colors, Fonts } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { getEvent, updateEvent, uploadEventImages } from "@/lib/api";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";

export default function EditEventScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const eventId = params.eventId as string;
  const { user, token } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];

  const [eventTitle, setEventTitle] = useState("");
  const [eventDescription, setEventDescription] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [eventDate, setEventDate] = useState(new Date());
  const [eventTime, setEventTime] = useState(new Date());
  const [eventTags, setEventTags] = useState("");
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [eventLinks, setEventLinks] = useState<string[]>([]);
  const [currentLink, setCurrentLink] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [locationCoordinates, setLocationCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    loadEventDetails();
  }, [eventId]);

  const loadEventDetails = async () => {
    if (!eventId) return;
    try {
      setIsInitializing(true);
      const res = await getEvent(eventId);
      const event = res.event;

      setEventTitle(event.title || "");
      setEventDescription(event.description || "");
      setEventLocation(event.location || "");
      if (event.coordinates) {
        setLocationCoordinates(event.coordinates);
      }
      if (event.date) {
        setEventDate(new Date(event.date));
      }
      if (event.time) {
        // Just construct a base date + the time string to set the time correctly
        const [hour, min] = event.time.match(/(\d+):(\d+)/)?.slice(1) || [
          "12",
          "00",
        ];
        const ampm = event.time.includes("PM") ? "PM" : "AM";
        const dDate = new Date();
        let h = parseInt(hour);
        if (ampm === "PM" && h !== 12) h += 12;
        if (ampm === "AM" && h === 12) h = 0;
        dDate.setHours(h, parseInt(min));
        setEventTime(dDate);
      }
      if (event.tags && event.tags.length > 0) {
        setEventTags(event.tags.join(", "));
      }
      if (event.images && event.images.length > 0) {
        setSelectedImages(event.images);
      }
      if (event.links && event.links.length > 0) {
        setEventLinks(event.links);
      }
    } catch (error) {
      console.error("Error loading event:", error);
      Alert.alert("Error", "Failed to load event for editing");
    } finally {
      setIsInitializing(false);
    }
  };

  const getCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission denied",
          "Location permission is required to post events",
        );
        return;
      }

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
      Alert.alert("Error", "Could not get your current location");
    } finally {
      setIsGettingLocation(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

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
        selectionLimit: 5 - selectedImages.length, // Max 5 images total
      });

      if (!result.canceled && result.assets) {
        const newImages = result.assets.map((asset) => asset.uri);
        setSelectedImages((prev) => [...prev, ...newImages].slice(0, 5));
      }
    } catch (error) {
      console.error("Error picking images:", error);
      Alert.alert("Error", "Failed to pick images");
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addLink = () => {
    if (currentLink.trim() && eventLinks.length < 5) {
      setEventLinks((prev) => [...prev, currentLink.trim()]);
      setCurrentLink("");
    }
  };

  const removeLink = (index: number) => {
    setEventLinks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateEvent = async () => {
    if (
      !eventTitle.trim() ||
      !eventDescription.trim() ||
      !eventLocation.trim()
    ) {
      Alert.alert("Missing Information", "Please fill in all required fields");
      return;
    }

    if (!token) {
      Alert.alert(
        "Authentication Required",
        "You must be logged in to update an event",
      );
      return;
    }

    setIsLoading(true);

    try {
      // Find which images are new (not starting with http from our server domain or s3) versus existing
      const existingImages = selectedImages.filter((img) =>
        img.startsWith("http"),
      );
      const newImagesToUpload = selectedImages.filter(
        (img) => !img.startsWith("http"),
      );

      let uploadedImageUrls: string[] = [];
      if (newImagesToUpload.length > 0) {
        const uploadResult = await uploadEventImages(newImagesToUpload, token);
        uploadedImageUrls = uploadResult.urls;
      }

      const finalImages = [...existingImages, ...uploadedImageUrls];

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
        description: eventDescription.trim(),
        location: eventLocation.trim(),
        coordinates: locationCoordinates || undefined,
        date: eventDateTime.toISOString(),
        time: eventTime.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        tags: eventTags.trim(),
        images: finalImages.length > 0 ? finalImages : undefined,
        links: eventLinks.length > 0 ? eventLinks : undefined,
        isPublic: true,
      };

      await updateEvent(eventId, eventData, token);

      Alert.alert("Success!", "Your event has been updated successfully!", [
        {
          text: "OK",
          onPress: () => {
            router.back();
          },
        },
      ]);
    } catch (error: any) {
      console.error("Error updating event:", error);
      Alert.alert(
        "Error",
        error.message || "Failed to update event. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isInitializing) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <IconSymbol name="chevron.left" size={24} color={colors.primary} />
          </Pressable>
          <View>
            <ThemedText style={styles.headerTitle} type="title">
              Edit Event
            </ThemedText>
            <ThemedText style={styles.headerSubtitle}>
              Make changes to your event
            </ThemedText>
          </View>
        </View>
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: colors.primary + "20" },
          ]}
        >
          <IconSymbol size={28} color={colors.primary} name="pencil" />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentContainer}>
          <View style={styles.formSection}>
            <View style={styles.sectionHeader}>
              <IconSymbol
                name="doc.text.fill"
                size={20}
                color={colors.primary}
              />
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Event Details
              </ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Event Title
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  },
                ]}
                placeholder="Enter a catchy title..."
                placeholderTextColor={colors.tabIconDefault}
                value={eventTitle}
                onChangeText={setEventTitle}
                returnKeyType="next"
                editable={true}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Description
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  },
                ]}
                placeholder="Tell us about your event..."
                placeholderTextColor={colors.tabIconDefault}
                value={eventDescription}
                onChangeText={setEventDescription}
                multiline
                numberOfLines={4}
                editable={true}
                autoCapitalize="sentences"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Location
              </ThemedText>
              <View style={styles.locationRow}>
                <TextInput
                  style={[
                    styles.input,
                    styles.locationInput,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                    },
                  ]}
                  placeholder={
                    isGettingLocation
                      ? "Getting location..."
                      : "Where is it happening?"
                  }
                  placeholderTextColor={colors.tabIconDefault}
                  value={eventLocation}
                  onChangeText={setEventLocation}
                  editable={!isGettingLocation}
                />
                <Pressable
                  onPress={getCurrentLocation}
                  disabled={isGettingLocation}
                  style={[
                    styles.locationButton,
                    {
                      backgroundColor: colors.primary + "20",
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <IconSymbol
                    name={
                      isGettingLocation
                        ? "arrow.clockwise"
                        : "location.circle.fill"
                    }
                    size={24}
                    color={colors.primary}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.dateTimeRow}>
              <View style={styles.dateTimeItem}>
                <ThemedText
                  style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
                >
                  Date
                </ThemedText>
                <Pressable
                  onPress={() => setShowDatePicker(true)}
                  style={[
                    styles.dateTimeButton,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <IconSymbol
                    name="calendar"
                    size={20}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[styles.dateTimeText, { fontFamily: Fonts.body }]}
                  >
                    {formatDate(eventDate)}
                  </ThemedText>
                </Pressable>
              </View>

              <View style={styles.dateTimeItem}>
                <ThemedText
                  style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
                >
                  Time
                </ThemedText>
                <Pressable
                  onPress={() => setShowTimePicker(true)}
                  style={[
                    styles.dateTimeButton,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <IconSymbol
                    name="clock.fill"
                    size={20}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[styles.dateTimeText, { fontFamily: Fonts.body }]}
                  >
                    {formatTime(eventTime)}
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText
                style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
              >
                Tags (Optional)
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  },
                ]}
                placeholder="music, outdoor, free..."
                placeholderTextColor={colors.tabIconDefault}
                value={eventTags}
                onChangeText={setEventTags}
                returnKeyType="done"
                editable={true}
                autoCapitalize="none"
              />
            </View>

            <View style={styles.sectionHeader}>
              <IconSymbol name="photo.fill" size={20} color={colors.primary} />
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Images & Links
              </ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <ThemedText
                  style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
                >
                  Event Images (Optional)
                </ThemedText>
                <ThemedText
                  style={[styles.inputHint, { color: colors.tabIconDefault }]}
                >
                  {selectedImages.length}/5
                </ThemedText>
              </View>

              {selectedImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.imagesPreview}
                >
                  {selectedImages.map((uri, index) => (
                    <View key={index} style={styles.imagePreviewContainer}>
                      <Image source={{ uri }} style={styles.imagePreview} />
                      <Pressable
                        onPress={() => removeImage(index)}
                        style={[
                          styles.removeImageButton,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <IconSymbol name="xmark" size={16} color="white" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              {selectedImages.length < 5 && (
                <Pressable
                  onPress={pickImages}
                  style={[
                    styles.uploadButton,
                    {
                      backgroundColor: colors.primary + "10",
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <IconSymbol
                    name="photo.badge.plus"
                    size={24}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[
                      styles.uploadButtonText,
                      { color: colors.primary, fontFamily: Fonts.bodyBold },
                    ]}
                  >
                    {selectedImages.length === 0
                      ? "Add Images"
                      : "Add More Images"}
                  </ThemedText>
                </Pressable>
              )}
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <ThemedText
                  style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}
                >
                  Related Links (Optional)
                </ThemedText>
                <ThemedText
                  style={[styles.inputHint, { color: colors.tabIconDefault }]}
                >
                  {eventLinks.length}/5
                </ThemedText>
              </View>

              {eventLinks.length > 0 && (
                <View style={styles.linksList}>
                  {eventLinks.map((link, index) => (
                    <View
                      key={index}
                      style={[
                        styles.linkItem,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <IconSymbol
                        name="link"
                        size={16}
                        color={colors.primary}
                      />
                      <ThemedText
                        style={[styles.linkText, { fontFamily: Fonts.body }]}
                        numberOfLines={1}
                      >
                        {link}
                      </ThemedText>
                      <Pressable
                        onPress={() => removeLink(index)}
                        style={styles.removeLinkButton}
                      >
                        <IconSymbol
                          name="xmark.circle.fill"
                          size={20}
                          color={colors.tabIconDefault}
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              {eventLinks.length < 5 && (
                <View style={styles.linkInputRow}>
                  <TextInput
                    style={[
                      styles.input,
                      styles.linkInput,
                      {
                        color: colors.text,
                        borderColor: colors.border,
                        backgroundColor: colors.card,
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
                      styles.addLinkButton,
                      {
                        backgroundColor: currentLink.trim()
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                  >
                    <IconSymbol name="plus" size={20} color="white" />
                  </Pressable>
                </View>
              )}
            </View>

            <View style={styles.postButtonContainer}>
              <ModernButton
                title={isLoading ? "Updating..." : "Update Event"}
                onPress={handleUpdateEvent}
                variant="primary"
                size="large"
                disabled={isLoading}
                leftIcon={
                  <IconSymbol name="checkmark" size={20} color="white" />
                }
                style={[styles.postButton, { backgroundColor: colors.primary }]}
              />
            </View>
          </View>

          <View
            style={[
              styles.tipsCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.tipsHeader}>
              <IconSymbol
                name="lightbulb.fill"
                size={24}
                color={colors.accent}
              />
              <ThemedText
                style={[styles.tipsTitle, { fontFamily: Fonts.displayRegular }]}
              >
                Pro Tips
              </ThemedText>
            </View>
            <View style={styles.tipsList}>
              {[
                {
                  icon: "checkmark.circle.fill",
                  text: "Use a clear, descriptive title",
                },
                {
                  icon: "location.fill",
                  text: "Include specific location details",
                },
                { icon: "clock.fill", text: "Set accurate date and time" },
                {
                  icon: "tag.fill",
                  text: "Add relevant tags for better discoverability",
                },
              ].map((tip, index) => (
                <View key={index} style={styles.tipItem}>
                  <IconSymbol
                    name={tip.icon as any}
                    size={16}
                    color={colors.primary}
                  />
                  <ThemedText
                    style={[styles.tipText, { fontFamily: Fonts.body }]}
                  >
                    {tip.text}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal visible={showDatePicker} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowDatePicker(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <IconSymbol name="calendar" size={24} color={colors.primary} />
              <ThemedText
                style={[
                  styles.modalTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Select Date
              </ThemedText>
            </View>

            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerRow}>
                <ThemedText
                  style={[
                    styles.datePickerLabel,
                    { fontFamily: Fonts.bodyBold },
                  ]}
                >
                  Month
                </ThemedText>
                <TextInput
                  value={(eventDate.getMonth() + 1).toString().padStart(2, "0")}
                  onChangeText={(text) => {
                    const month = parseInt(text) - 1;
                    if (month >= 0 && month <= 11) {
                      const newDate = new Date(eventDate);
                      newDate.setMonth(month);
                      setEventDate(newDate);
                    }
                  }}
                  style={[
                    styles.datePickerInput,
                    {
                      color: colors.text,
                      borderColor: colors.primary,
                      backgroundColor: colors.background,
                    },
                  ]}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>

              <View style={styles.datePickerRow}>
                <ThemedText
                  style={[
                    styles.datePickerLabel,
                    { fontFamily: Fonts.bodyBold },
                  ]}
                >
                  Day
                </ThemedText>
                <TextInput
                  value={eventDate.getDate().toString().padStart(2, "0")}
                  onChangeText={(text) => {
                    const day = parseInt(text);
                    if (day >= 1 && day <= 31) {
                      const newDate = new Date(eventDate);
                      newDate.setDate(day);
                      setEventDate(newDate);
                    }
                  }}
                  style={[
                    styles.datePickerInput,
                    {
                      color: colors.text,
                      borderColor: colors.primary,
                      backgroundColor: colors.background,
                    },
                  ]}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>

              <View style={styles.datePickerRow}>
                <ThemedText
                  style={[
                    styles.datePickerLabel,
                    { fontFamily: Fonts.bodyBold },
                  ]}
                >
                  Year
                </ThemedText>
                <TextInput
                  value={eventDate.getFullYear().toString()}
                  onChangeText={(text) => {
                    const year = parseInt(text);
                    if (year >= new Date().getFullYear()) {
                      const newDate = new Date(eventDate);
                      newDate.setFullYear(year);
                      setEventDate(newDate);
                    }
                  }}
                  style={[
                    styles.datePickerInput,
                    {
                      color: colors.text,
                      borderColor: colors.primary,
                      backgroundColor: colors.background,
                    },
                  ]}
                  keyboardType="numeric"
                  maxLength={4}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <ModernButton
                title="Cancel"
                onPress={() => setShowDatePicker(false)}
                variant="secondary"
                size="medium"
                style={styles.modalButton}
              />
              <ModernButton
                title="Done"
                onPress={() => setShowDatePicker(false)}
                variant="primary"
                size="medium"
                style={[
                  styles.modalButton,
                  { backgroundColor: colors.primary },
                ]}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={showTimePicker} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowTimePicker(false)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <IconSymbol name="clock.fill" size={24} color={colors.primary} />
              <ThemedText
                style={[
                  styles.modalTitle,
                  { fontFamily: Fonts.displayRegular },
                ]}
              >
                Select Time
              </ThemedText>
            </View>

            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerRow}>
                <ThemedText
                  style={[
                    styles.datePickerLabel,
                    { fontFamily: Fonts.bodyBold },
                  ]}
                >
                  Hour
                </ThemedText>
                <TextInput
                  value={eventTime.getHours().toString().padStart(2, "0")}
                  onChangeText={(text) => {
                    const hour = parseInt(text);
                    if (hour >= 0 && hour <= 23) {
                      const newTime = new Date(eventTime);
                      newTime.setHours(hour);
                      setEventTime(newTime);
                    }
                  }}
                  style={[
                    styles.datePickerInput,
                    {
                      color: colors.text,
                      borderColor: colors.primary,
                      backgroundColor: colors.background,
                    },
                  ]}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>

              <View style={styles.datePickerRow}>
                <ThemedText
                  style={[
                    styles.datePickerLabel,
                    { fontFamily: Fonts.bodyBold },
                  ]}
                >
                  Minute
                </ThemedText>
                <TextInput
                  value={eventTime.getMinutes().toString().padStart(2, "0")}
                  onChangeText={(text) => {
                    const minute = parseInt(text);
                    if (minute >= 0 && minute <= 59) {
                      const newTime = new Date(eventTime);
                      newTime.setMinutes(minute);
                      setEventTime(newTime);
                    }
                  }}
                  style={[
                    styles.datePickerInput,
                    {
                      color: colors.text,
                      borderColor: colors.primary,
                      backgroundColor: colors.background,
                    },
                  ]}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <ModernButton
                title="Cancel"
                onPress={() => setShowTimePicker(false)}
                variant="secondary"
                size="medium"
                style={styles.modalButton}
              />
              <ModernButton
                title="Done"
                onPress={() => setShowTimePicker(false)}
                variant="primary"
                size="medium"
                style={[
                  styles.modalButton,
                  { backgroundColor: colors.primary },
                ]}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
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
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 4,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingTop: 24,
    gap: 24,
  },
  formSection: {
    gap: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 24,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 52,
    fontFamily: Fonts.body,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  locationRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  locationInput: {
    flex: 1,
  },
  locationButton: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  dateTimeRow: {
    flexDirection: "row",
    gap: 12,
  },
  dateTimeItem: {
    flex: 1,
    marginBottom: 16,
  },
  dateTimeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    minHeight: 52,
  },
  dateTimeText: {
    fontSize: 14,
    flex: 1,
  },
  postButtonContainer: {
    marginTop: 8,
  },
  postButton: {
    borderRadius: 12,
  },
  tipsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 16,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  tipsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tipsTitle: {
    fontSize: 20,
  },
  tipsList: {
    gap: 12,
  },
  tipItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tipText: {
    fontSize: 14,
    opacity: 0.8,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#1E293B",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
  },
  datePickerContainer: {
    gap: 16,
    marginBottom: 24,
  },
  datePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  datePickerLabel: {
    fontSize: 16,
  },
  datePickerInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    textAlign: "center",
    minWidth: 100,
    fontFamily: Fonts.body,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  modalButton: {
    flex: 1,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  inputHint: {
    fontSize: 12,
    opacity: 0.6,
  },
  imagesPreview: {
    marginBottom: 12,
  },
  imagePreviewContainer: {
    position: "relative",
    marginRight: 12,
  },
  imagePreview: {
    width: 100,
    height: 100,
    borderRadius: 12,
    backgroundColor: "#f0f0f0",
  },
  removeImageButton: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  uploadButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    minHeight: 60,
  },
  uploadButtonText: {
    fontSize: 16,
  },
  linksList: {
    gap: 8,
    marginBottom: 12,
  },
  linkItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  linkText: {
    flex: 1,
    fontSize: 14,
  },
  removeLinkButton: {
    padding: 4,
  },
  linkInputRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  linkInput: {
    flex: 1,
  },
  addLinkButton: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
