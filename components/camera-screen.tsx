import { IconSymbol } from "@/components/ui/icon-symbol";
import {
    CameraType,
    CameraView,
    FlashMode,
    useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Image,
    Pressable,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    Vibration,
    View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
    runOnJS,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DISMISS_THRESHOLD = 80;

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

  // ── Slide-from-left entrance ─────────────────────────────────────────────
  // Starts off-screen to the LEFT, springs into view at 0
  const slideX = useSharedValue(-SCREEN_WIDTH);

  useEffect(() => {
    slideX.value = withSpring(0, { damping: 22, stiffness: 130, mass: 0.9 });
  }, []);

  const dismiss = () => {
    slideX.value = withSpring(
      -SCREEN_WIDTH,
      { damping: 22, stiffness: 130, mass: 0.9 },
      () => runOnJS(onClose)(),
    );
  };

  // ── Swipe-left to dismiss (mirrors how Instagram lets you swipe back) ──────
  const panGesture = Gesture.Pan()
    .activeOffsetX([-DISMISS_THRESHOLD, 9999]) // only leftward swipes
    .onUpdate((e) => {
      // Only allow dragging left (toward -SCREEN_WIDTH), not right past 0
      slideX.value = Math.min(0, e.translationX);
    })
    .onEnd((e) => {
      if (e.translationX < -DISMISS_THRESHOLD || e.velocityX < -600) {
        // Swipe was far/fast enough — dismiss
        slideX.value = withSpring(
          -SCREEN_WIDTH,
          { damping: 22, stiffness: 130, mass: 0.9 },
          () => runOnJS(onClose)(),
        );
      } else {
        // Snap back into view
        slideX.value = withSpring(0, {
          damping: 22,
          stiffness: 130,
          mass: 0.9,
        });
      }
    });

  const slideStyle = useAnimatedStyle(() => ({
    flex: 1,
    transform: [{ translateX: slideX.value }],
  }));

  // ── Shutter animation ────────────────────────────────────────────────────
  const shutterScale = useSharedValue(1);
  const shutterRingScale = useSharedValue(1);
  const shutterStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterScale.value }],
  }));
  const shutterRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: shutterRingScale.value }],
  }));

  // ── Camera helpers ───────────────────────────────────────────────────────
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

  // ── Permission states ────────────────────────────────────────────────────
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
        <TouchableOpacity style={styles.permCloseBtn} onPress={onClose}>
          <IconSymbol name="xmark" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    );
  }

  // ── Main camera UI ───────────────────────────────────────────────────────
  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[StyleSheet.absoluteFill, slideStyle]}>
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

        {/* Bottom scrim */}
        <View style={styles.bottomScrim} />

        {/* ── Top bar ── */}
        <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
          {/* Close */}
          <TouchableOpacity
            style={styles.topIconBtn}
            onPress={dismiss}
            hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
          >
            <IconSymbol name="xmark" size={20} color="#fff" />
          </TouchableOpacity>

          {/* Flash */}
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
        </View>

        {/* ── Bottom controls ── */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 36 }]}>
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
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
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
  permBtnText: { color: "#000", fontWeight: "700", fontSize: 15 },
  permCloseBtn: {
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
  bottomScrim: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 220,
    backgroundColor: "rgba(0,0,0,0.38)",
  },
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
    backgroundColor: "rgba(0,0,0,0.48)",
    alignItems: "center",
    justifyContent: "center",
  },
  flashActive: {
    backgroundColor: "rgba(255,214,10,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,214,10,0.5)",
  },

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
