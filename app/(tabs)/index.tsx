import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { ModernInput } from '@/components/ui/modern-input';
import { Event, getEvents } from '@/lib/api';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View
} from 'react-native';

export default function HomeScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Filter state
  const [radius, setRadius] = useState(10); // Default 10km
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [tempRadius, setTempRadius] = useState(10);
  const [tempTags, setTempTags] = useState('');
  
  // Common tags
  const commonTags = ['sports', 'music', 'food', 'tech', 'art', 'gaming', 'networking', 'outdoor'];

  // Request location permission and get current location
  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission denied. Please enable location to see nearby events.');
        setLoading(false);
        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };
      setLocation(coords);
      return coords;
    } catch (err) {
      console.error('Error getting location:', err);
      setError('Failed to get your location. Please try again.');
      setLoading(false);
      return null;
    }
  };

  // Fetch events based on location and filters
  const fetchEvents = async (coords?: { latitude: number; longitude: number }) => {
    try {
      const locationToUse = coords || location;
      if (!locationToUse) {
        setError('Location not available');
        return;
      }

      const response = await getEvents({
        latitude: locationToUse.latitude,
        longitude: locationToUse.longitude,
        radius,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
        limit: 50,
      });

      setEvents(response.events);
      setError(null);
    } catch (err: any) {
      console.error('Error fetching events:', err);
      setError(err.message || 'Failed to fetch events');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial load
  useEffect(() => {
    (async () => {
      const coords = await getLocation();
      if (coords) {
        await fetchEvents(coords);
      }
    })();
  }, []);

  // Refresh when filters change
  useEffect(() => {
    if (location) {
      setLoading(true);
      fetchEvents();
    }
  }, [radius, selectedTags]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const coords = await getLocation();
    if (coords) {
      await fetchEvents(coords);
    }
  }, [radius, selectedTags]);

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const applyFilters = () => {
    setRadius(tempRadius);
    if (tempTags.trim()) {
      const tags = tempTags.split(',').map(t => t.trim()).filter(t => t);
      setSelectedTags(tags);
    }
    setFilterModalVisible(false);
  };

  const resetFilters = () => {
    setTempRadius(10);
    setTempTags('');
    setRadius(10);
    setSelectedTags([]);
    setFilterModalVisible(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <View style={[styles.container, isDark && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, isDark && styles.headerDark]}>
        <View>
          <ThemedText style={styles.headerTitle}>Nearby Events</ThemedText>
          <ThemedText style={styles.headerSubtitle}>
            {location
              ? `Within ${radius}km of you`
              : 'Getting your location...'}
          </ThemedText>
        </View>
        <TouchableOpacity
          style={[styles.filterButton, isDark && styles.filterButtonDark]}
          onPress={() => {
            setTempRadius(radius);
            setTempTags(selectedTags.join(', '));
            setFilterModalVisible(true);
          }}
        >
          <IconSymbol name="slider.horizontal.3" size={24} color={isDark ? '#fff' : '#000'} />
        </TouchableOpacity>
      </View>

      {/* Active Filters */}
      {selectedTags.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tagsContainer}
          contentContainerStyle={styles.tagsContent}
        >
          {selectedTags.map(tag => (
            <View key={tag} style={[styles.tag, isDark && styles.tagDark]}>
              <ThemedText style={styles.tagText}>{tag}</ThemedText>
              <TouchableOpacity onPress={() => toggleTag(tag)}>
                <IconSymbol name="xmark.circle.fill" size={16} color="#666" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Events List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <ThemedText style={styles.loadingText}>Finding events near you...</ThemedText>
          </View>
        ) : error ? (
          <View style={styles.centerContainer}>
            <IconSymbol name="exclamationmark.triangle.fill" size={48} color="#ef4444" />
            <ThemedText style={styles.errorText}>{error}</ThemedText>
            <ModernButton title="Try Again" onPress={onRefresh} style={styles.retryButton} />
          </View>
        ) : events.length === 0 ? (
          <View style={styles.centerContainer}>
            <IconSymbol name="calendar.badge.exclamationmark" size={48} color="#9ca3af" />
            <ThemedText style={styles.emptyText}>No events found nearby</ThemedText>
            <ThemedText style={styles.emptySubtext}>
              Try adjusting your radius or filters
            </ThemedText>
          </View>
        ) : (
          events.map((event) => (
            <EventCard key={event.id} event={event} isDark={isDark} />
          ))
        )}
      </ScrollView>

      {/* Filter Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isDark && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Filters</ThemedText>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <IconSymbol name="xmark.circle.fill" size={28} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel}>Radius (km)</ThemedText>
              <ModernInput
                placeholder="Enter radius in km"
                value={tempRadius.toString()}
                onChangeText={(text) => {
                  const num = parseInt(text) || 10;
                  setTempRadius(Math.max(1, Math.min(100, num)));
                }}
                keyboardType="numeric"
              />
              <View style={styles.radiusOptions}>
                {[5, 10, 20, 50].map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.radiusOption,
                      tempRadius === r && styles.radiusOptionActive,
                      isDark && styles.radiusOptionDark,
                      tempRadius === r && isDark && styles.radiusOptionActiveDark,
                    ]}
                    onPress={() => setTempRadius(r)}
                  >
                    <ThemedText
                      style={[
                        styles.radiusOptionText,
                        tempRadius === r && styles.radiusOptionTextActive,
                      ]}
                    >
                      {r}km
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel}>Common Tags</ThemedText>
              <View style={styles.commonTags}>
                {commonTags.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.commonTag,
                      selectedTags.includes(tag) && styles.commonTagActive,
                      isDark && styles.commonTagDark,
                      selectedTags.includes(tag) && isDark && styles.commonTagActiveDark,
                    ]}
                    onPress={() => toggleTag(tag)}
                  >
                    <ThemedText
                      style={[
                        styles.commonTagText,
                        selectedTags.includes(tag) && styles.commonTagTextActive,
                      ]}
                    >
                      {tag}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.filterSection}>
              <ThemedText style={styles.filterLabel}>Custom Tags (comma-separated)</ThemedText>
              <ModernInput
                placeholder="e.g., hiking, concert, party"
                value={tempTags}
                onChangeText={setTempTags}
              />
            </View>

            <View style={styles.modalActions}>
              <ModernButton
                title="Reset"
                onPress={resetFilters}
                variant="outline"
                style={styles.modalButton}
              />
              <ModernButton
                title="Apply"
                onPress={applyFilters}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function EventCard({ event, isDark }: { event: Event; isDark: boolean }) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <TouchableOpacity style={[styles.eventCard, isDark && styles.eventCardDark]}>
      <View style={styles.eventHeader}>
        <View style={styles.eventHeaderLeft}>
          <ThemedText style={styles.eventTitle} numberOfLines={1}>
            {event.title}
          </ThemedText>
          <View style={styles.eventMeta}>
            <IconSymbol name="calendar" size={14} color="#666" />
            <ThemedText style={styles.eventMetaText}>
              {formatDate(event.date)} • {event.time}
            </ThemedText>
          </View>
        </View>
        {event.distance !== undefined && (
          <View style={[styles.distanceBadge, isDark && styles.distanceBadgeDark]}>
            <ThemedText style={styles.distanceText}>{event.distance}km</ThemedText>
          </View>
        )}
      </View>

      <ThemedText style={styles.eventDescription} numberOfLines={2}>
        {event.description}
      </ThemedText>

      <View style={styles.eventLocation}>
        <IconSymbol name="location.fill" size={14} color="#3b82f6" />
        <ThemedText style={styles.eventLocationText} numberOfLines={1}>
          {event.location}
        </ThemedText>
      </View>

      {event.tags && event.tags.length > 0 && (
        <View style={styles.eventTags}>
          {event.tags.slice(0, 3).map((tag, index) => (
            <View key={index} style={[styles.eventTag, isDark && styles.eventTagDark]}>
              <ThemedText style={styles.eventTagText}>{tag}</ThemedText>
            </View>
          ))}
          {event.tags.length > 3 && (
            <ThemedText style={styles.eventTagMore}>+{event.tags.length - 3}</ThemedText>
          )}
        </View>
      )}

      <View style={styles.eventFooter}>
        <View style={styles.eventAttendees}>
          <IconSymbol name="person.2.fill" size={14} color="#666" />
          <ThemedText style={styles.eventAttendeesText}>
            {event.attendees?.length || 0}
            {event.maxAttendees ? `/${event.maxAttendees}` : ''} attending
          </ThemedText>
        </View>
        <ThemedText style={styles.eventCreator}>
          by {event.createdBy?.displayName || event.createdBy?.username}
        </ThemedText>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  containerDark: {
    backgroundColor: '#111',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  headerDark: {
    backgroundColor: '#1a1a1a',
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 4,
  },
  filterButton: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
  },
  filterButtonDark: {
    backgroundColor: '#2a2a2a',
  },
  tagsContainer: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  tagsContent: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#3b82f6',
    borderRadius: 20,
    marginRight: 8,
    gap: 6,
  },
  tagDark: {
    backgroundColor: '#2563eb',
  },
  tagText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    opacity: 0.6,
  },
  errorText: {
    marginTop: 16,
    color: '#ef4444',
    textAlign: 'center',
    fontSize: 16,
  },
  retryButton: {
    marginTop: 16,
  },
  emptyText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
  },
  emptySubtext: {
    marginTop: 8,
    opacity: 0.6,
    textAlign: 'center',
  },
  eventCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  eventCardDark: {
    backgroundColor: '#1a1a1a',
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  eventHeaderLeft: {
    flex: 1,
    marginRight: 12,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventMetaText: {
    fontSize: 12,
    color: '#666',
  },
  distanceBadge: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  distanceBadgeDark: {
    backgroundColor: '#2563eb',
  },
  distanceText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  eventDescription: {
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 12,
    lineHeight: 20,
  },
  eventLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  eventLocationText: {
    fontSize: 14,
    color: '#3b82f6',
    flex: 1,
  },
  eventTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  eventTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  eventTagDark: {
    backgroundColor: '#2a2a2a',
  },
  eventTagText: {
    fontSize: 11,
    color: '#666',
  },
  eventTagMore: {
    fontSize: 11,
    color: '#666',
    paddingVertical: 4,
  },
  eventFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
  },
  eventAttendees: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventAttendeesText: {
    fontSize: 12,
    color: '#666',
  },
  eventCreator: {
    fontSize: 12,
    opacity: 0.6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '80%',
  },
  modalContentDark: {
    backgroundColor: '#1a1a1a',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  filterSection: {
    marginBottom: 24,
  },
  filterLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  radiusOptions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  radiusOption: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    alignItems: 'center',
  },
  radiusOptionDark: {
    backgroundColor: '#2a2a2a',
  },
  radiusOptionActive: {
    backgroundColor: '#3b82f6',
  },
  radiusOptionActiveDark: {
    backgroundColor: '#2563eb',
  },
  radiusOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  radiusOptionTextActive: {
    color: '#fff',
  },
  commonTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  commonTag: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
    borderRadius: 20,
  },
  commonTagDark: {
    backgroundColor: '#2a2a2a',
  },
  commonTagActive: {
    backgroundColor: '#3b82f6',
  },
  commonTagActiveDark: {
    backgroundColor: '#2563eb',
  },
  commonTagText: {
    fontSize: 14,
    color: '#666',
  },
  commonTagTextActive: {
    color: '#fff',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
  },
});
