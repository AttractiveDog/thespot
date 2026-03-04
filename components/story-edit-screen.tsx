import { Colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { createStory, uploadStoryImage } from "@/lib/api";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./themed-text";
import { IconSymbol } from "./ui/icon-symbol";

interface StoryEditScreenProps {
  uri: string;
  onCancel: () => void;
  onUploadSuccess: () => void;
}

export function StoryEditScreen({
  uri,
  onCancel,
  onUploadSuccess,
}: StoryEditScreenProps) {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { token } = useAuth();

  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!token) return;
    setLoading(true);
    try {
      // 1. Upload image
      const { url } = await uploadStoryImage(uri, token);

      // 2. Create story
      await createStory(url, token);

      onUploadSuccess();
    } catch (err: any) {
      console.error(err);
      Alert.alert("Upload Failed", err.message || "Failed to post story.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "#000", zIndex: 10000 },
      ]}
    >
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Top Bar for Cancel */}
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onCancel}
          disabled={loading}
        >
          <IconSymbol name="xmark" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Bottom Bar for Upload */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
        <TouchableOpacity
          style={styles.uploadBtn}
          onPress={handleUpload}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <ThemedText style={styles.uploadText}>Your Story</ThemedText>
              <View style={styles.iconCircle}>
                <IconSymbol name="chevron.right" size={16} color="#000" />
              </View>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: "row",
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "flex-end", // aligns the button to right maybe? Instagram puts it bottom left for "Your Story" and bottom right for "next". Let's just put it right like a pill
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    gap: 8,
  },
  uploadText: {
    color: "#fff",
    fontWeight: "bold",
  },
  iconCircle: {
    backgroundColor: "#fff",
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
