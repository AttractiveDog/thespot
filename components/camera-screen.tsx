import { IconSymbol } from "@/components/ui/icon-symbol";
import {
    CameraType,
    CameraView,
    FlashMode,
    useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import React, { useRef, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    Vibration,
    View,
} from "react-native";
import Animated, {
    FadeIn,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface CameraScreenProps {
  onClose: () => void;
  onPhoto?: (uri: string) => void;
}

const FLASH_MODES: FlashMode[] = ["off", "on", "auto"];

export function CameraScreen({ onClose, onPhoto }: CameraScreenProps) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();

  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [lastPhoto, setLastPhoto] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const cameraRef = useRef<CameraView>(null);

  // Shutter animation
  const shutterScale = useSharedValue(1);
  const shutterRingScale = useSharedValue(1);

  const shutterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterScale.value }],
  }));
  const shutterRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterRingScale.value }],
  }));

  const cycleFlash = () => {
    setFlash((prev) => {
      const idx = FLASH_MODES.indexOf(prev);
      return FLASH_MODES[(idx + 1) % FLASH_MODES.length];
    });
  };

  const flashIconName = ():
    | "bolt.fill"
    | "bolt.slash.fill"
    | "bolt.badge.automatic.fill" => {
    if (flash === "on") return "bolt.fill";
    if (flash === "auto") return "bolt.badge.automatic.fill";
    return "bolt.slash.fill";
  };

  const flipCamera = () => {
    setFacing((prev) => (prev === "back" ? "front" : "back"));
  };

  const openGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      setLastPhoto(uri);
      onPhoto?.(uri);
    }
  };

  const takePhoto = async () => {
    if (capturing || !cameraRef.current) return;
    setCapturing(true);

    // Animate shutter
    shutterScale.value = withSpring(
      0.82,
      { damping: 12, stiffness: 200 },
      () => {
        shutterScale.value = withSpring(1, { damping: 12, stiffness: 200 });
      },
    );
    shutterRingScale.value = withSpring(
      0.88,
      { damping: 12, stiffness: 200 },
      () => {
        shutterRingScale.value = withSpring(1, { damping: 12, stiffness: 200 });
      },
    );

    Vibration.vibrate(35);

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (photo?.uri) {
        setLastPhoto(photo.uri);
        onPhoto?.(photo.uri);
      }
    } catch (e) {
      console.warn("Failed to take photo:", e);
    } finally {
      setCapturing(false);
    }
  };

  // ── Permission states ──────────────────────────────────────────────────────
  if (!permission) {
    return (
      <View style={styles.permContainer}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permContainer}>
        <IconSymbol
          name="camera.fill"
          size={52}
          color="rgba(255,255,255,0.5)"
        />
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permSub}>Allow camera access to take photos.</Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Allow Camera</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.permClose} onPress={onClose}>
          <IconSymbol name="xmark" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  }

  // ── Main camera UI ─────────────────────────────────────────────────────────
  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />

      {/* Live viewfinder */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        flash={flash}
      />

      {/* Dark scrim at top for readability */}
      <View style={styles.topScrim} />
      {/* Dark scrim at bottom for controls */}
      <View style={styles.bottomScrim} />

      {/* ── Top bar ── */}
      <Animated.View
        entering={FadeIn.delay(80).duration(250)}
        style={[styles.topBar, { paddingTop: insets.top + 8 }]}
      >
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onClose}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        >
          <IconSymbol name="xmark" size={20} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.topIconBtn, flash === "on" && styles.flashActive]}
          onPress={cycleFlash}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        >
          <IconSymbol
            name={flashIconName()}
            size={22}
            color={flash === "on" ? "#FFD60A" : "#fff"}
          />
        </TouchableOpacity>
      </Animated.View>

      {/* ── Mode labels (STORY · PHOTO · VIDEO) ── */}
      <Animated.View
        entering={FadeIn.delay(160).duration(250)}
        style={[styles.modeStrip, { bottom: insets.bottom + 106 }]}
      >
        {(["STORY", "PHOTO", "VIDEO"] as const).map((label) => (
          <Text
            key={label}
            style={[
              styles.modeLabel,
              label === "PHOTO" && styles.modeLabelActive,
            ]}
          >
            {label}
          </Text>
        ))}
      </Animated.View>

      {/* ── Story dots ── */}
      <Animated.View
        entering={FadeIn.delay(120).duration(250)}
        style={[styles.storyDots, { top: insets.top + 56 }]}
      >
        <View style={styles.dot} />
        <View style={[styles.dot, styles.dotActive]} />
        <View style={styles.dot} />
      </Animated.View>

      {/* ── Bottom controls ── */}
      <Animated.View
        entering={FadeIn.delay(100).duration(250)}
        style={[styles.bottomBar, { paddingBottom: insets.bottom + 32 }]}
      >
        {/* Gallery */}
        <TouchableOpacity
          style={styles.galleryBtn}
          onPress={openGallery}
          activeOpacity={0.75}
        >
          {lastPhoto ? (
            <Image source={{ uri: lastPhoto }} style={styles.galleryThumb} />
          ) : (
            <View style={styles.galleryPlaceholder}>
              <IconSymbol name="photo.fill" size={20} color="#fff" />
            </View>
          )}
        </TouchableOpacity>

        {/* Shutter */}
        <Pressable onPress={takePhoto} disabled={capturing}>
          <Animated.View style={[styles.shutterRing, shutterRingStyle]}>
            <Animated.View
              style={[
                styles.shutterInner,
                shutterStyle,
                capturing && { opacity: 0.6 },
              ]}
            />
          </Animated.View>
        </Pressable>

        {/* Flip */}
        <TouchableOpacity
          style={styles.flipBtn}
          onPress={flipCamera}
          activeOpacity={0.75}
        >
          <IconSymbol
            name="arrow.triangle.2.circlepath.camera"
            size={26}
            color="#fff"
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Permission screen
  permContainer: {
    flex: 1,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 32,
  },
  permTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  permSub: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  permBtn: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 13,
    backgroundColor: "#fff",
    borderRadius: 30,
  },
  permBtnText: {
    color: "#000",
    fontWeight: "700",
    fontSize: 15,
  },
  permClose: {
    position: "absolute",
    top: 56,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  // Scrims
  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 160,
    backgroundColor: "transparent",
    // gradient-like using shadow tricks is not possible inline; rely on dark ux contrast
  },
  bottomScrim: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  // Top bar
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    zIndex: 10,
  },
  topIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  flashActive: {
    backgroundColor: "rgba(255,214,10,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,214,10,0.5)",
  },
  // Story dots
  storyDots: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
    zIndex: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  dotActive: {
    width: 20,
    backgroundColor: "#fff",
    borderRadius: 3,
  },
  // Mode strip
  modeStrip: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 28,
    zIndex: 10,
  },
  modeLabel: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.3,
  },
  modeLabelActive: {
    color: "#fff",
  },
  // Bottom bar
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 44,
    zIndex: 10,
  },
  galleryBtn: {
    width: 54,
    height: 54,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.5)",
  },
  galleryThumb: { width: "100%", height: "100%" },
  galleryPlaceholder: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#fff",
  },
  flipBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
});
