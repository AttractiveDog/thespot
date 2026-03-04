import { IconSymbol } from "@/components/ui/icon-symbol";
import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useState } from "react";
import {
    Dimensions,
    Image,
    Pressable,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    Vibration,
    View
} from "react-native";
import Animated, {
    FadeIn,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// Flash modes cycle
const FLASH_MODES = ["off", "on", "auto"] as const;
type FlashMode = (typeof FLASH_MODES)[number];

interface CameraScreenProps {
  /** Called when the user taps the close (×) button */
  onClose: () => void;
  /** Called when a photo has been taken / selected */
  onPhoto?: (uri: string) => void;
}

export function CameraScreen({ onClose, onPhoto }: CameraScreenProps) {
  const insets = useSafeAreaInsets();

  // ── States ─────────────────────────────────────────────────────────────────
  const [facing, setFacing] = useState<"front" | "back">("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [lastPhoto, setLastPhoto] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState<
    boolean | null
  >(null);

  // ── Animations ──────────────────────────────────────────────────────────────
  const shutterScale = useSharedValue(1);
  const shutterRingScale = useSharedValue(1);
  const flashOverlay = useSharedValue(0);
  const flipRotate = useSharedValue(0);

  const shutterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterScale.value }],
  }));

  const shutterRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterRingScale.value }],
  }));

  const flashOverlayStyle = useAnimatedStyle(() => ({
    opacity: flashOverlay.value,
  }));

  const flipStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${flipRotate.value}deg` }],
  }));

  // ── Permissions ─────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      setHasCameraPermission(status === "granted");
    })();
  }, []);

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const flashIcon = ():
    | "bolt.fill"
    | "bolt.slash.fill"
    | "bolt.badge.automatic.fill" => {
    if (flash === "on") return "bolt.fill";
    if (flash === "auto") return "bolt.badge.automatic.fill";
    return "bolt.slash.fill";
  };

  const cycleFlash = () => {
    setFlash((prev) => {
      const idx = FLASH_MODES.indexOf(prev);
      return FLASH_MODES[(idx + 1) % FLASH_MODES.length];
    });
  };

  const flipCamera = () => {
    flipRotate.value = withSpring(flipRotate.value + 180, {
      damping: 12,
      stiffness: 100,
    });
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

  const takePhoto = useCallback(async () => {
    if (capturing) return;
    setCapturing(true);

    // Shutter animation
    shutterScale.value = withSpring(
      0.82,
      { damping: 10, stiffness: 200 },
      () => {
        shutterScale.value = withSpring(1, { damping: 10, stiffness: 200 });
      },
    );
    shutterRingScale.value = withSpring(
      0.9,
      { damping: 10, stiffness: 200 },
      () => {
        shutterRingScale.value = withSpring(1, { damping: 10, stiffness: 200 });
      },
    );

    // Flash overlay blink (simulates flash)
    if (flash === "on") {
      flashOverlay.value = withTiming(1, { duration: 50 }, () => {
        flashOverlay.value = withTiming(0, { duration: 150 });
      });
    }

    Vibration.vibrate(40);

    try {
      const result = await ImagePicker.launchCameraAsync({
        cameraType:
          facing === "front"
            ? ImagePicker.CameraType.front
            : ImagePicker.CameraType.back,
        quality: 1,
        allowsEditing: false,
        // Flash: expo-image-picker doesn't expose flash control directly,
        // so we handle it visually via the overlay blink above.
      });

      if (!result.canceled && result.assets[0]) {
        const uri = result.assets[0].uri;
        setLastPhoto(uri);
        onPhoto?.(uri);
      }
    } catch (e) {
      console.warn("Camera error:", e);
    } finally {
      setCapturing(false);
    }
  }, [capturing, facing, flash]);

  // ── Permission Gate ─────────────────────────────────────────────────────────
  if (hasCameraPermission === null) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Requesting camera…</Text>
      </View>
    );
  }

  if (!hasCameraPermission) {
    return (
      <View style={styles.permissionContainer}>
        <IconSymbol name="camera.fill" size={48} color="#888" />
        <Text style={styles.permissionText}>Camera access denied</Text>
        <Text style={styles.permissionSub}>
          Go to Settings → TheSpot → Camera to enable it.
        </Text>
        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <IconSymbol name="xmark" size={22} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  }

  // ── UI ──────────────────────────────────────────────────────────────────────
  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      {/* ── Dark background (simulates viewfinder) ── */}
      <View style={styles.viewfinder}>
        <Text style={styles.viewfinderHint}>📷 Tap shutter to open camera</Text>
      </View>

      {/* ── White flash overlay ── */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.flashOverlay,
          flashOverlayStyle,
        ]}
        pointerEvents="none"
      />

      {/* ── Top bar ── */}
      <Animated.View
        entering={FadeIn.delay(100).duration(300)}
        style={[styles.topBar, { paddingTop: insets.top + 8 }]}
      >
        {/* Close button */}
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={onClose}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <IconSymbol name="xmark" size={22} color="#fff" />
        </TouchableOpacity>

        {/* Flash */}
        <TouchableOpacity
          style={styles.topIconBtn}
          onPress={cycleFlash}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <IconSymbol
            name={flashIcon()}
            size={22}
            color={flash === "on" ? "#FFD700" : "#fff"}
          />
        </TouchableOpacity>
      </Animated.View>

      {/* ── Top-right label strip (story indicator row, like Instagram) ── */}
      <Animated.View
        entering={FadeIn.delay(200).duration(300)}
        style={[styles.storyStrip, { top: insets.top + 56 }]}
      >
        <View style={styles.storyDot} />
        <View style={[styles.storyDot, styles.storyDotActive]} />
        <View style={styles.storyDot} />
      </Animated.View>

      {/* ── Bottom controls ── */}
      <Animated.View
        entering={FadeIn.delay(150).duration(300)}
        style={[styles.bottomBar, { paddingBottom: insets.bottom + 24 }]}
      >
        {/* Gallery thumbnail */}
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
        <Pressable onPress={takePhoto} style={styles.shutterWrapper}>
          <Animated.View style={[styles.shutterRing, shutterRingStyle]}>
            <Animated.View style={[styles.shutterInner, shutterStyle]} />
          </Animated.View>
        </Pressable>

        {/* Flip camera */}
        <TouchableOpacity
          style={styles.flipBtn}
          onPress={flipCamera}
          activeOpacity={0.75}
        >
          <Animated.View style={flipStyle}>
            <IconSymbol
              name="arrow.triangle.2.circlepath.camera"
              size={26}
              color="#fff"
            />
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {/* ── Side label: STORY / REELS / PHOTO (Instagram style) ── */}
      <Animated.View
        entering={FadeIn.delay(300).duration(300)}
        style={[styles.modeStrip, { bottom: insets.bottom + 100 }]}
      >
        {["STORY", "PHOTO", "VIDEO"].map((label, i) => (
          <Text
            key={label}
            style={[styles.modeLabel, i === 1 && styles.modeLabelActive]}
          >
            {label}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionContainer: {
    flex: 1,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
  },
  permissionText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  permissionSub: {
    color: "#aaa",
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  closeBtn: {
    marginTop: 16,
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 24,
  },
  // ── Viewfinder ──
  viewfinder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0a0a0a",
    alignItems: "center",
    justifyContent: "center",
  },
  viewfinderHint: {
    color: "rgba(255,255,255,0.3)",
    fontSize: 14,
    letterSpacing: 0.4,
  },
  // ── Flash ──
  flashOverlay: {
    backgroundColor: "#fff",
    zIndex: 50,
  },
  // ── Top bar ──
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
  // ── Story dots (Instagram's story indicator row) ──
  storyStrip: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
    zIndex: 10,
  },
  storyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.4)",
  },
  storyDotActive: {
    backgroundColor: "#fff",
    width: 20,
    borderRadius: 3,
  },
  // ── Mode strip ──
  modeStrip: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 24,
    zIndex: 10,
  },
  modeLabel: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  modeLabelActive: {
    color: "#fff",
  },
  // ── Bottom bar ──
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 40,
    zIndex: 10,
  },
  // Gallery
  galleryBtn: {
    width: 52,
    height: 52,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
  },
  galleryThumb: {
    width: "100%",
    height: "100%",
  },
  galleryPlaceholder: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  // Shutter
  shutterWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  shutterRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#fff",
  },
  // Flip
  flipBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
});
