import Constants from 'expo-constants';
import { Platform } from 'react-native';

export function getBaseUrl() {
  const envUrl = (Constants.expoConfig?.extra as any)?.API_URL || (Constants.expoConfig?.extra as any)?.apiUrl || process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl as string;
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000';
  return 'http://localhost:4000';
}

export async function apiRequest(path: string, options: RequestInit = {}) {
  const base = getBaseUrl();
  const url = `${base}${path}`;
  console.log('API Request:', url, options);
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
  });
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const body = isJson ? await res.json().catch(() => null) : await res.text();
  if (!res.ok) {
    const message = (isJson && body && (body.error || body.message)) || res.statusText;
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

export async function createEvent(eventData: CreateEventData, token: string): Promise<{ event: Event }> {
  return apiRequest('/events', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(eventData),
  });
}

export interface GetEventsParams {
  page?: number;
  limit?: number;
  search?: string;
  tags?: string[];
  latitude?: number;
  longitude?: number;
  radius?: number;
}

export async function getEvents(params: GetEventsParams = {}): Promise<{ events: Event[], pagination: any }> {
  const { page = 1, limit = 20, search, tags, latitude, longitude, radius } = params;

  const urlParams = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
  });

  if (search) urlParams.append('search', search);
  if (tags && tags.length > 0) {
    tags.forEach(tag => urlParams.append('tags', tag));
  }
  if (latitude !== undefined) urlParams.append('latitude', latitude.toString());
  if (longitude !== undefined) urlParams.append('longitude', longitude.toString());
  if (radius !== undefined) urlParams.append('radius', radius.toString());

  return apiRequest(`/events?${urlParams.toString()}`);
}

export async function getEvent(eventId: string): Promise<{ event: Event }> {
  return apiRequest(`/events/${eventId}`);
}

export async function joinEvent(eventId: string, token: string): Promise<{ message: string, attendeesCount: number }> {
  return apiRequest(`/events/${eventId}/join`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
}

export async function leaveEvent(eventId: string, token: string): Promise<{ message: string, attendeesCount: number }> {
  return apiRequest(`/events/${eventId}/leave`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
}

export async function getUserCreatedEvents(token: string): Promise<{ events: Event[] }> {
  return apiRequest('/events/user/created', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
}

export async function getUserAttendingEvents(token: string): Promise<{ events: Event[] }> {
  return apiRequest('/events/user/attending', {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });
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
}

export interface UpdateProfilePayload {
  username: string;
  displayName: string;
  bio?: string | null;
  interests?: string[];
  profilePicture?: string | null;
  locationEnabled?: boolean;
}

export async function getMe(token: string): Promise<{ user: ApiUser }> {
  return apiRequest('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export async function updateProfile(data: UpdateProfilePayload, token: string): Promise<{ user: ApiUser }> {
  return apiRequest('/auth/profile-setup', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });
}

export async function uploadProfilePicture(imageUri: string, token: string): Promise<{ url: string }> {
  const base = getBaseUrl();
  const url = `${base}/upload/profile-picture`;

  const formData = new FormData();

  // Extract filename from URI
  const filename = imageUri.split('/').pop() || 'profile.jpg';

  // Create file object for upload
  const file = {
    uri: imageUri,
    name: filename,
    type: 'image/jpeg', // Default to jpeg, could be detected from file extension
  } as any;

  formData.append('image', file);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || 'Failed to upload image');
  }

  return res.json();
}

export async function uploadEventImages(imageUris: string[], token: string): Promise<{ urls: string[]; count: number }> {
  const base = getBaseUrl();
  const url = `${base}/upload/event-images`;

  const formData = new FormData();

  // Add all images to the form data
  imageUris.forEach((imageUri, index) => {
    const filename = imageUri.split('/').pop() || `event-${index}.jpg`;
    const file = {
      uri: imageUri,
      name: filename,
      type: 'image/jpeg',
    } as any;
    formData.append('images', file);
  });

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || 'Failed to upload images');
  }

  return res.json();
}
