import { useAuth } from "@/contexts/AuthContext";
import { deleteStory, StoryGroup } from "@/lib/api";
import { formatDistanceToNowStrict } from "date-fns";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, Image, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./themed-text";
import { IconSymbol } from "./ui/icon-symbol";

interface StoryViewerScreenProps {
  storyGroup: StoryGroup;
  onClose: () => void;
  onDeleted?: () => void;
}

export function StoryViewerScreen({
  storyGroup,
  onClose,
  onDeleted,
}: StoryViewerScreenProps) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const { user, token } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Log story data to verify MongoDB struct/fetch
    console.log(
      "[StoryViewerScreen] Currently active story group data:",
      JSON.stringify(storyGroup, null, 2),
    );
  }, [storyGroup]);

  // Auto advance (very basic)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentIndex < storyGroup.stories.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        onClose();
      }
    }, 5000); // 5 sec per story
    return () => clearTimeout(timer);
  }, [currentIndex, storyGroup, onClose]);

  const handleNext = () => {
    if (currentIndex < storyGroup.stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };

  const currentStory = storyGroup.stories[currentIndex];

  const handleDelete = () => {
    Alert.alert("Delete Story", "Are you sure you want to delete this story?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (!token || !currentStory) return;
          try {
            await deleteStory(currentStory._id, token);
            if (onDeleted) onDeleted();
            else onClose(); // Close anyway or fall back to onClose
          } catch (err) {
            console.error("Failed to delete story:", err);
            Alert.alert("Error", "Could not delete the story.");
          }
        },
      },
    ]);
  };

  const handleProfilePress = () => {
    onClose();
    router.push(`/user-profile?userId=${storyGroup.user._id}`);
  };

  if (!currentStory) return null;

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "#000", zIndex: 10000 },
      ]}
    >
      <Image
        source={{ uri: currentStory.mediaUrl }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Progress Bars fake overlay */}
      <View style={[styles.progressContainer, { top: insets.top + 8 }]}>
        {storyGroup.stories.map((s, idx) => (
          <View key={s._id} style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width:
                    idx < currentIndex
                      ? "100%"
                      : idx === currentIndex
                        ? "100%"
                        : "0%",
                },
              ]}
            />
          </View>
        ))}
      </View>

      {/* Header */}
      <View style={[styles.header, { top: insets.top + 24 }]}>
        <TouchableOpacity style={styles.userInfo} onPress={handleProfilePress}>
          <Image
            source={{
              uri:
                storyGroup.user.profilePicture ||
                "https://ui-avatars.com/api/?name=" + storyGroup.user.username,
            }}
            style={styles.avatar}
          />
          <ThemedText style={styles.username}>
            {storyGroup.user.username}
          </ThemedText>
          <ThemedText style={styles.timeText}>
            {formatDistanceToNowStrict(new Date(currentStory.createdAt))}
          </ThemedText>
        </TouchableOpacity>

        <View style={styles.headerRight}>
          {user?.id === storyGroup.user._id && (
            <TouchableOpacity style={styles.closeBtn} onPress={handleDelete}>
              <IconSymbol name="trash.fill" size={20} color="#fff" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <IconSymbol name="xmark" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tap to advance */}
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={handleNext}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  progressContainer: {
    position: "absolute",
    left: 8,
    right: 8,
    flexDirection: "row",
    gap: 4,
  },
  progressBarBg: {
    flex: 1,
    height: 2,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 1,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#fff",
  },
  header: {
    position: "absolute",
    left: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 100, // Make sure header is on top
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  username: {
    color: "#fff",
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  timeText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "500",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  closeBtn: {
    padding: 8,
  },
});
