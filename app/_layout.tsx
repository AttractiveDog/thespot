import { Lato_400Regular, Lato_700Bold } from "@expo-google-fonts/lato";
import {
    PlayfairDisplay_400Regular,
    PlayfairDisplay_700Bold,
    useFonts,
} from "@expo-google-fonts/playfair-display";
import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider as NavigationThemeProvider,
} from "@react-navigation/native";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";

import { Colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { SocketProvider } from "@/contexts/SocketContext";
import { StoryProvider } from "@/contexts/StoryContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useColorScheme } from "@/hooks/use-color-scheme";

export const unstable_settings = {
  anchor: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_700Bold,
    Lato_400Regular,
    Lato_700Bold,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function ThemedApp() {
  const colorScheme = useColorScheme();

  const MyDarkTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: Colors.dark.background,
      card: Colors.dark.card,
      text: Colors.dark.text,
      border: Colors.dark.border,
      notification: Colors.dark.notification,
      primary: Colors.dark.tint,
    },
  };

  const MyLightTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: Colors.light.background,
      card: Colors.light.card,
      text: Colors.light.text,
      border: Colors.light.border,
      notification: Colors.light.notification,
      primary: Colors.light.tint,
    },
  };

  return (
    <NavigationThemeProvider
      value={colorScheme === "dark" ? MyDarkTheme : MyLightTheme}
    >
      <AuthProvider>
        <SocketProvider>
          <StoryProvider>
            <RootNavigator />
            <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
          </StoryProvider>
        </SocketProvider>
      </AuthProvider>
    </NavigationThemeProvider>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const colorScheme = useColorScheme();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace("/(auth)/sign-in");
      } else if (!user.profileCompleted) {
        router.replace("/(auth)/profile-setup");
      } else {
        router.replace("/(tabs)");
      }
    }
  }, [user, loading]);

  if (loading) return null;

  const backgroundColor =
    colorScheme === "dark" ? Colors.dark.background : Colors.light.background;

  if (!user || !user.profileCompleted) {
    return (
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack>
    );
  }
  return (
    <Stack
      screenOptions={{
        animation: "fade",
        animationDuration: 250,
        contentStyle: { backgroundColor },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="event-detail"
        options={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 350,
          contentStyle: { backgroundColor },
        }}
      />
      <Stack.Screen
        name="notifications"
        options={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 350,
          contentStyle: { backgroundColor },
        }}
      />
      <Stack.Screen
        name="edit-event"
        options={{
          headerShown: false,
          animation: "slide_from_bottom",
          animationDuration: 350,
          contentStyle: { backgroundColor },
        }}
      />
      <Stack.Screen
        name="user-profile"
        options={{
          headerShown: false,
          animation: "slide_from_right",
          animationDuration: 350,
          contentStyle: { backgroundColor },
        }}
      />
      <Stack.Screen
        name="modal"
        options={{ presentation: "modal", title: "Modal" }}
      />
    </Stack>
  );
}
