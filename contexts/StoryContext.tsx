/**
 * StoryContext — global story viewer state.
 *
 * Provides `openStory(userId)` that any screen can call to:
 *  1. Fetch the user's stories (with privacy enforcement via the server).
 *  2. Render the full-screen StoryViewerScreen overlay.
 *
 * If the account is private and the current user doesn't follow it, the server
 * returns 403 and we silently do nothing (no story is opened).
 */

import { StoryViewerScreen } from "@/components/story-viewer-screen";
import { useAuth } from "@/contexts/AuthContext";
import { getUserStories, StoryGroup } from "@/lib/api";
import React, { createContext, useCallback, useContext, useState } from "react";
import { StyleSheet, View } from "react-native";

interface StoryContextValue {
  /** Open the story viewer for a given userId. */
  openStory: (userId: string) => Promise<void>;
}

const StoryContext = createContext<StoryContextValue>({
  openStory: async () => {},
});

export function StoryProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [activeStoryGroup, setActiveStoryGroup] = useState<StoryGroup | null>(
    null,
  );

  const openStory = useCallback(
    async (userId: string) => {
      if (!token) return;
      try {
        const res = await getUserStories(userId, token);
        if (res.storyGroup) {
          setActiveStoryGroup(res.storyGroup);
        }
        // If storyGroup is null the user has no active stories — silently do nothing.
      } catch (err: any) {
        // 403 = private account not followed. Silently abort.
        // Any other error is also silently absorbed so the UX is not disrupted.
        console.log("[StoryContext] openStory failed:", err?.message);
      }
    },
    [token],
  );

  return (
    <StoryContext.Provider value={{ openStory }}>
      {children}

      {/* Global full-screen overlay — rendered above all navigation */}
      {activeStoryGroup && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <StoryViewerScreen
            storyGroup={activeStoryGroup}
            onClose={() => setActiveStoryGroup(null)}
            onDeleted={() => setActiveStoryGroup(null)}
          />
        </View>
      )}
    </StoryContext.Provider>
  );
}

export function useStory(): StoryContextValue {
  return useContext(StoryContext);
}
