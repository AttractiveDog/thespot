import Constants from "expo-constants";
import { Platform } from "react-native";

export function getBaseUrl() {
  const envUrl =
    (Constants.expoConfig?.extra as any)?.API_URL ||
    (Constants.expoConfig?.extra as any)?.apiUrl ||
    process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl as string;
  if (Platform.OS === "android") return "http://10.0.2.2:4000";
  return "http://localhost:4000";
}

export async function apiRequest(path: string, options: RequestInit = {}) {
  const base = getBaseUrl();
  const url = `${base}${path}`;
  console.log("API Request:", url, options);
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const body = isJson ? await res.json().catch(() => null) : await res.text();
  if (!res.ok) {
    const message =
      (isJson && body && (body.error || body.message)) || res.statusText;
    throw new Error(message);
  }
  return body;
}

// Event API functions
export interface CreateEventData {
  title: string;
  description: string;
  location: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  date: string; // ISO date string
  time: string;
  tags?: string;
  images?: string[]; // Array of image URLs
  links?: string[]; // Array of links
  maxAttendees?: number;
  isPublic?: boolean;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  date: string;
  time: string;
  tags: string[];
  images?: string[]; // Array of image URLs
  links?: string[]; // Array of links
  createdBy: {
    id: string;
    username: string;
    displayName: string;
    profilePicture?: string;
  };
  attendees: any[];
  maxAttendees?: number;
  isPublic: boolean;
  status: string;
  createdAt: string;
  distance?: number;
}

export async function createEvent(
  eventData: CreateEventData,
  token: string,
): Promise<{ event: Event }> {
  return apiRequest("/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(eventData),
  });
}

export async function getEvents(params: {
  page?: number;
  limit?: number;
  tags?: string[];
  search?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
}): Promise<{
  events: Event[];
  pagination: { page: number; limit: number; total: number; pages: number };
}> {
  const queryParams = new URLSearchParams();
  if (params.page) queryParams.append("page", params.page.toString());
  if (params.limit) queryParams.append("limit", params.limit.toString());
  if (params.tags)
    params.tags.forEach((tag) => queryParams.append("tags", tag));
  if (params.search) queryParams.append("search", params.search);
  if (params.latitude)
    queryParams.append("latitude", params.latitude.toString());
  if (params.longitude)
    queryParams.append("longitude", params.longitude.toString());
  if (params.radius) queryParams.append("radius", params.radius.toString());

  const response = await apiRequest(`/events?${queryParams.toString()}`);

  if (response.events) {
    response.events = response.events.map((event: any) => ({
      ...event,
      images:
        event.images?.map((img: string) =>
          img.startsWith("/") ? `${getBaseUrl()}${img}` : img,
        ) || [],
      createdBy: {
        ...event.createdBy,
        profilePicture: event.createdBy?.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${event.createdBy.profilePicture}`
          : event.createdBy?.profilePicture,
      },
    }));
  }

  return response;
}

export async function getEvent(eventId: string): Promise<{ event: Event }> {
  const response = await apiRequest(`/events/${eventId}`);
  if (response.event) {
    response.event = {
      ...response.event,
      images:
        response.event.images?.map((img: string) =>
          img.startsWith("/") ? `${getBaseUrl()}${img}` : img,
        ) || [],
      createdBy: {
        ...response.event.createdBy,
        profilePicture: response.event.createdBy?.profilePicture?.startsWith(
          "/",
        )
          ? `${getBaseUrl()}${response.event.createdBy.profilePicture}`
          : response.event.createdBy?.profilePicture,
      },
    };
  }
  return response;
}

export async function updateEvent(
  eventId: string,
  eventData: Partial<CreateEventData>,
  token: string,
): Promise<{ message: string; event: Event }> {
  return apiRequest(`/events/${eventId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(eventData),
  });
}

export async function deleteEvent(
  eventId: string,
  token: string,
): Promise<{ message: string }> {
  return apiRequest(`/events/${eventId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function joinEvent(
  eventId: string,
  token: string,
): Promise<{ message: string; attendeesCount: number }> {
  return apiRequest(`/events/${eventId}/join`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function leaveEvent(
  eventId: string,
  token: string,
): Promise<{ message: string; attendeesCount: number }> {
  return apiRequest(`/events/${eventId}/leave`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function getUserCreatedEvents(
  token: string,
): Promise<{ events: Event[] }> {
  const response = await apiRequest("/events/user/created", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.events) {
    response.events = response.events.map((event: any) => ({
      ...event,
      images:
        event.images?.map((img: string) =>
          img.startsWith("/") ? `${getBaseUrl()}${img}` : img,
        ) || [],
      createdBy: {
        ...event.createdBy,
        profilePicture: event.createdBy?.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${event.createdBy.profilePicture}`
          : event.createdBy?.profilePicture,
      },
    }));
  }
  return response;
}

export async function getUserEventsByUserId(
  userId: string,
  token: string,
): Promise<{ events: Event[] }> {
  const response = await apiRequest(`/events/by-user/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.events) {
    response.events = response.events.map((event: any) => ({
      ...event,
      images:
        event.images?.map((img: string) =>
          img.startsWith("/") ? `${getBaseUrl()}${img}` : img,
        ) || [],
      createdBy: {
        ...event.createdBy,
        profilePicture: event.createdBy?.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${event.createdBy.profilePicture}`
          : event.createdBy?.profilePicture,
      },
    }));
  }
  return response;
}

export async function getUserAttendingEvents(
  token: string,
): Promise<{ events: Event[] }> {
  const response = await apiRequest("/events/user/attending", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.events) {
    response.events = response.events.map((event: any) => ({
      ...event,
      images:
        event.images?.map((img: string) =>
          img.startsWith("/") ? `${getBaseUrl()}${img}` : img,
        ) || [],
      createdBy: {
        ...event.createdBy,
        profilePicture: event.createdBy?.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${event.createdBy.profilePicture}`
          : event.createdBy?.profilePicture,
      },
    }));
  }
  return response;
}

// Auth/Profile API
export interface ApiUser {
  id: string;
  email: string;
  profileCompleted?: boolean;
  username?: string;
  displayName?: string;
  profilePicture?: string | null;
  bio?: string | null;
  interests?: string[];
  locationEnabled?: boolean;
  isPrivate?: boolean;
}

export interface UpdateProfilePayload {
  username: string;
  displayName: string;
  bio?: string | null;
  interests?: string[];
  profilePicture?: string | null;
  locationEnabled?: boolean;
  isPrivate?: boolean;
}

export async function getMe(token: string): Promise<{ user: ApiUser }> {
  const response = await apiRequest("/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.user) {
    response.user = {
      ...response.user,
      profilePicture: response.user.profilePicture?.startsWith("/")
        ? `${getBaseUrl()}${response.user.profilePicture}`
        : response.user.profilePicture,
    };
  }
  return response;
}

export async function updateProfile(
  data: UpdateProfilePayload,
  token: string,
): Promise<{ user: ApiUser }> {
  return apiRequest("/auth/profile-setup", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });
}

export async function uploadProfilePicture(
  imageUri: string,
  token: string,
): Promise<{ url: string }> {
  const base = getBaseUrl();
  const url = `${base}/upload/profile-picture`;

  const formData = new FormData();

  // Extract filename from URI
  const filename = imageUri.split("/").pop() || "profile.jpg";

  // Create file object for upload
  const file = {
    uri: imageUri,
    name: filename,
    type: "image/jpeg", // Default to jpeg, could be detected from file extension
  } as any;

  formData.append("image", file);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Upload failed" }));
    throw new Error(error.error || "Failed to upload image");
  }

  return res.json();
}

export async function uploadEventImages(
  imageUris: string[],
  token: string,
): Promise<{ urls: string[]; count: number }> {
  const base = getBaseUrl();
  const url = `${base}/upload/event-images`;

  const formData = new FormData();

  // Add all images to the form data
  imageUris.forEach((imageUri, index) => {
    const filename = imageUri.split("/").pop() || `event-${index}.jpg`;
    const file = {
      uri: imageUri,
      name: filename,
      type: "image/jpeg",
    } as any;
    formData.append("images", file);
  });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Upload failed" }));
    throw new Error(error.error || "Failed to upload images");
  }

  return res.json();
}

// Notifications API
export interface NotificationData {
  _id: string;
  recipient: string;
  sender?: {
    _id: string;
    username: string;
    displayName: string;
    profilePicture: string;
  };
  event?: { _id: string; title: string };
  type:
    | "NEW_NEARBY_EVENT"
    | "EVENT_JOINED"
    | "NEW_CHAT_MESSAGE"
    | "FOLLOW_REQUEST"
    | "FOLLOW_ACCEPTED";
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export async function getNotifications(
  token: string,
): Promise<{ notifications: NotificationData[] }> {
  return apiRequest("/notifications", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function markNotificationAsRead(
  id: string,
  token: string,
): Promise<{ notification: NotificationData }> {
  return apiRequest(`/notifications/${id}/read`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function markAllNotificationsAsRead(
  token: string,
): Promise<{ message: string }> {
  return apiRequest("/notifications/read-all", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export interface SearchUser {
  _id: string;
  username: string;
  displayName: string;
  profilePicture?: string | null;
  bio?: string | null;
}

export async function searchUsers(
  query: string,
  token: string,
): Promise<{ users: SearchUser[] }> {
  const params = new URLSearchParams({ q: query });
  const response = await apiRequest(`/users/search?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.users) {
    response.users = response.users.map((u: SearchUser) => ({
      ...u,
      profilePicture: u.profilePicture?.startsWith("/")
        ? `${getBaseUrl()}${u.profilePicture}`
        : u.profilePicture,
    }));
  }
  return response;
}

export async function getUserProfile(
  userId: string,
  token: string,
): Promise<{ user: any }> {
  const response = await apiRequest(`/users/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.user) {
    response.user = {
      ...response.user,
      profilePicture: response.user.profilePicture?.startsWith("/")
        ? `${getBaseUrl()}${response.user.profilePicture}`
        : response.user.profilePicture,
    };
  }
  return response;
}

export async function followUser(userId: string, token: string): Promise<any> {
  return apiRequest(`/users/${userId}/follow`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function unfollowUser(
  userId: string,
  token: string,
): Promise<any> {
  return apiRequest(`/users/${userId}/unfollow`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function cancelFollowRequest(
  userId: string,
  token: string,
): Promise<any> {
  return apiRequest(`/users/${userId}/cancel-request`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function acceptFollowRequest(
  requesterId: string,
  token: string,
): Promise<any> {
  return apiRequest(`/users/${requesterId}/accept-request`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function declineFollowRequest(
  requesterId: string,
  token: string,
): Promise<any> {
  return apiRequest(`/users/${requesterId}/decline-request`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function togglePrivacy(
  isPrivate: boolean,
  token: string,
): Promise<{ isPrivate: boolean; message: string }> {
  return apiRequest(`/users/me/privacy`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ isPrivate }),
  });
}

export async function getFollowRequests(
  token: string,
): Promise<{ followRequests: any[] }> {
  return apiRequest(`/users/me/follow-requests`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getUserFollowers(
  userId: string,
  token: string,
): Promise<{ followers: any[] }> {
  return apiRequest(`/users/${userId}/followers`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getUserFollowing(
  userId: string,
  token: string,
): Promise<{ following: any[] }> {
  return apiRequest(`/users/${userId}/following`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// Stories API
export interface Story {
  _id: string;
  mediaUrl: string;
  createdAt: string;
}

export interface StoryGroup {
  user: {
    _id: string;
    username: string;
    displayName: string;
    profilePicture?: string;
  };
  stories: Story[];
}

export async function uploadStoryImage(
  imageUri: string,
  token: string,
): Promise<{ url: string }> {
  const base = getBaseUrl();
  const url = `${base}/upload/story-image`;

  const formData = new FormData();
  const filename = imageUri.split("/").pop() || "story.jpg";
  const file = {
    uri: imageUri,
    name: filename,
    type: "image/jpeg",
  } as any;

  formData.append("image", file);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Upload failed" }));
    throw new Error(error.error || "Failed to upload image");
  }

  return res.json();
}

export async function createStory(
  mediaUrl: string,
  token: string,
): Promise<{ story: Story }> {
  return apiRequest(`/stories`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ mediaUrl }),
  });
}

export async function deleteStory(
  storyId: string,
  token: string,
): Promise<{ message: string }> {
  return apiRequest(`/stories/${storyId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getStoryFeed(
  token: string,
): Promise<{ feed: StoryGroup[] }> {
  const response = await apiRequest(`/stories/feed`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.feed) {
    response.feed = response.feed.map((group: any) => ({
      ...group,
      user: {
        ...group.user,
        profilePicture: group.user.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${group.user.profilePicture}`
          : group.user.profilePicture,
      },
      stories: group.stories.map((s: any) => ({
        ...s,
        mediaUrl: s.mediaUrl.startsWith("/")
          ? `${getBaseUrl()}${s.mediaUrl}`
          : s.mediaUrl,
      })),
    }));
  }
  return response;
}

export async function getUserStories(
  userId: string,
  token: string,
): Promise<{ storyGroup: StoryGroup | null }> {
  const response = await apiRequest(`/stories/user/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.storyGroup) {
    response.storyGroup = {
      ...response.storyGroup,
      user: {
        ...response.storyGroup.user,
        profilePicture: response.storyGroup.user.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${response.storyGroup.user.profilePicture}`
          : response.storyGroup.user.profilePicture,
      },
      stories: response.storyGroup.stories.map((s: any) => ({
        ...s,
        mediaUrl: s.mediaUrl.startsWith("/")
          ? `${getBaseUrl()}${s.mediaUrl}`
          : s.mediaUrl,
      })),
    };
  }
  return response;
}

// Direct Messages API
export interface DirectMessage {
  _id: string;
  sender: {
    _id: string;
    username: string;
    displayName: string;
    profilePicture?: string;
  };
  receiver: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface Conversation {
  user: {
    _id: string;
    username: string;
    displayName: string;
    profilePicture?: string;
  };
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export async function getDMConversations(
  token: string,
): Promise<{ conversations: Conversation[] }> {
  const response = await apiRequest(`/messages/conversations`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.conversations) {
    response.conversations = response.conversations.map((conv: any) => ({
      ...conv,
      user: {
        ...conv.user,
        profilePicture: conv.user.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${conv.user.profilePicture}`
          : conv.user.profilePicture,
      },
    }));
  }
  return response;
}

export async function getDMsWithUser(
  userId: string,
  token: string,
): Promise<{ messages: DirectMessage[] }> {
  const response = await apiRequest(`/messages/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.messages) {
    response.messages = response.messages.map((msg: any) => ({
      ...msg,
      sender: {
        ...msg.sender,
        profilePicture: msg.sender.profilePicture?.startsWith("/")
          ? `${getBaseUrl()}${msg.sender.profilePicture}`
          : msg.sender.profilePicture,
      },
    }));
  }
  return response;
}

export async function sendDM(
  userId: string,
  message: string,
  token: string,
): Promise<{ message: DirectMessage }> {
  return apiRequest(`/messages/${userId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message }),
  });
}
