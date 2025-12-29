import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { useAuth } from '@/contexts/AuthContext';
import { createEvent } from '@/lib/api';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';

export default function PostEventScreen() {
  const { user, token } = useAuth();
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDate, setEventDate] = useState(new Date());
  const [eventTime, setEventTime] = useState(new Date());
  const [eventTags, setEventTags] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [locationCoordinates, setLocationCoordinates] = useState<{latitude: number, longitude: number} | null>(null);
  
  const descriptionRef = useRef<TextInput>(null);
  const tagsRef = useRef<TextInput>(null);

  // Get user's current location on component mount
  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    setIsGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to post events');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      
      // Store coordinates for database
      setLocationCoordinates({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        const locationString = `${address.city || address.region || 'Unknown'}, ${address.country || 'Unknown'}`;
        setEventLocation(locationString);
      }
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Error', 'Could not get your current location');
    } finally {
      setIsGettingLocation(false);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric'
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const onDateChange = (selectedDate: Date) => {
    setEventDate(selectedDate);
    setShowDatePicker(false);
  };

  const onTimeChange = (selectedTime: Date) => {
    setEventTime(selectedTime);
    setShowTimePicker(false);
  };

  const handlePostEvent = async () => {
    if (!eventTitle.trim() || !eventDescription.trim() || !eventLocation.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!token) {
      Alert.alert('Error', 'You must be logged in to post an event');
      return;
    }

    setIsLoading(true);
    
    try {
      // Combine date and time into a single datetime
      const eventDateTime = new Date(eventDate);
      const [timeString, period] = eventTime.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).split(' ');
      
      const [hours, minutes] = timeString.split(':');
      let hour24 = parseInt(hours);
      if (period === 'PM' && hour24 !== 12) hour24 += 12;
      if (period === 'AM' && hour24 === 12) hour24 = 0;
      
      eventDateTime.setHours(hour24, parseInt(minutes));

      const eventData = {
        title: eventTitle.trim(),
        description: eventDescription.trim(),
        location: eventLocation.trim(),
        coordinates: locationCoordinates, // Include coordinates for database
        date: eventDateTime.toISOString(),
        time: eventTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        }),
        tags: eventTags.trim(),
        isPublic: true,
      };

      const response = await createEvent(eventData, token);
      
      Alert.alert(
        'Success!', 
        'Your event has been posted successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              // Clear form
              setEventTitle('');
              setEventDescription('');
              setEventLocation('');
              setEventDate(new Date());
              setEventTime(new Date());
              setEventTags('');
              setLocationCoordinates(null);
            }
          }
        ]
      );
    } catch (error: any) {
      console.error('Error creating event:', error);
      Alert.alert('Error', error.message || 'Failed to post event. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
        <View style={[styles.header, { backgroundColor: '#FF6B6B' }]}>
          <IconSymbol
            size={120}
            color="rgba(255, 255, 255, 0.8)"
            name="plus.circle.fill"
            style={styles.headerIcon}
          />
        </View>
        
        <ThemedView style={styles.content}>
          <ThemedView style={styles.titleContainer}>
            <ThemedText type="title">Create Event</ThemedText>
            <IconSymbol name="sparkles" size={24} color="#FF6B6B" />
          </ThemedView>

      {user && (
        <ThemedView style={styles.userContainer}>
          <View style={styles.userInfo}>
            <IconSymbol name="person.circle.fill" size={24} color="#FF6B6B" />
            <ThemedText style={styles.userEmail}>Posting as: {user.email}</ThemedText>
          </View>
        </ThemedView>
      )}

      <ThemedView style={styles.formContainer}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Event Details</ThemedText>
        
        <View style={styles.inputContainer}>
          <ThemedText style={styles.inputLabel}>Event Title *</ThemedText>
          <TextInput
            placeholder="Enter event title"
            value={eventTitle}
            onChangeText={setEventTitle}
            style={[styles.basicInput, styles.input]}
            placeholderTextColor="#999"
            returnKeyType="next"
            onSubmitEditing={() => descriptionRef.current?.focus()}
            blurOnSubmit={false}
          />
        </View>

        <View style={styles.inputContainer}>
          <ThemedText style={styles.inputLabel}>Description *</ThemedText>
          <TextInput
            ref={descriptionRef}
            placeholder="Describe your event"
            value={eventDescription}
            onChangeText={setEventDescription}
            multiline
            numberOfLines={4}
            style={[styles.basicInput, styles.input, styles.textArea]}
            placeholderTextColor="#999"
            returnKeyType="next"
            onSubmitEditing={() => locationRef.current?.focus()}
            blurOnSubmit={false}
          />
        </View>

        <View style={styles.inputContainer}>
          <ThemedText style={styles.inputLabel}>Location *</ThemedText>
          <View style={styles.locationContainer}>
            <TextInput
              placeholder={isGettingLocation ? "Getting your location..." : "Event location"}
              value={eventLocation}
              onChangeText={setEventLocation}
              style={[styles.basicInput, styles.input, styles.locationInput]}
              placeholderTextColor="#999"
              returnKeyType="next"
              onSubmitEditing={() => dateRef.current?.focus()}
              blurOnSubmit={false}
              editable={!isGettingLocation}
            />
            <ModernButton
              title=""
              onPress={getCurrentLocation}
              variant="secondary"
              size="small"
              disabled={isGettingLocation}
              leftIcon={<IconSymbol name="location" size={16} color="#FF6B6B" />}
              style={styles.locationButton}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.inputContainer, styles.halfWidth]}>
            <ThemedText style={styles.inputLabel}>Date</ThemedText>
            <ModernButton
              title={formatDate(eventDate)}
              onPress={() => setShowDatePicker(true)}
              variant="secondary"
              size="medium"
              leftIcon={<IconSymbol name="calendar" size={16} color="#FF6B6B" />}
              style={styles.pickerButton}
            />
            {showDatePicker && (
              <Modal
                visible={showDatePicker}
                transparent={true}
                animationType="slide"
              >
                <View style={styles.modalOverlay}>
                  <View style={styles.modalContent}>
                    <ThemedText type="subtitle" style={styles.modalTitle}>Select Date</ThemedText>
                    <View style={styles.dateTimeContainer}>
                      <View style={styles.dateTimeRow}>
                        <ThemedText style={styles.dateTimeLabel}>Month:</ThemedText>
                        <TextInput
                          value={(eventDate.getMonth() + 1).toString().padStart(2, '0')}
                          onChangeText={(text) => {
                            const month = parseInt(text) - 1;
                            if (month >= 0 && month <= 11) {
                              const newDate = new Date(eventDate);
                              newDate.setMonth(month);
                              setEventDate(newDate);
                            }
                          }}
                          style={styles.dateTimeInput}
                          keyboardType="numeric"
                          maxLength={2}
                        />
                      </View>
                      <View style={styles.dateTimeRow}>
                        <ThemedText style={styles.dateTimeLabel}>Day:</ThemedText>
                        <TextInput
                          value={eventDate.getDate().toString().padStart(2, '0')}
                          onChangeText={(text) => {
                            const day = parseInt(text);
                            if (day >= 1 && day <= 31) {
                              const newDate = new Date(eventDate);
                              newDate.setDate(day);
                              setEventDate(newDate);
                            }
                          }}
                          style={styles.dateTimeInput}
                          keyboardType="numeric"
                          maxLength={2}
                        />
                      </View>
                      <View style={styles.dateTimeRow}>
                        <ThemedText style={styles.dateTimeLabel}>Year:</ThemedText>
                        <TextInput
                          value={eventDate.getFullYear().toString()}
                          onChangeText={(text) => {
                            const year = parseInt(text);
                            if (year >= new Date().getFullYear()) {
                              const newDate = new Date(eventDate);
                              newDate.setFullYear(year);
                              setEventDate(newDate);
                            }
                          }}
                          style={styles.dateTimeInput}
                          keyboardType="numeric"
                          maxLength={4}
                        />
                      </View>
                    </View>
                    <View style={styles.modalButtons}>
                      <ModernButton
                        title="Cancel"
                        onPress={() => setShowDatePicker(false)}
                        variant="secondary"
                        size="medium"
                        style={styles.modalButton}
                      />
                      <ModernButton
                        title="Done"
                        onPress={() => setShowDatePicker(false)}
                        variant="primary"
                        size="medium"
                        style={styles.modalButton}
                      />
                    </View>
                  </View>
                </View>
              </Modal>
            )}
          </View>

          <View style={[styles.inputContainer, styles.halfWidth]}>
            <ThemedText style={styles.inputLabel}>Time</ThemedText>
            <ModernButton
              title={formatTime(eventTime)}
              onPress={() => setShowTimePicker(true)}
              variant="secondary"
              size="medium"
              leftIcon={<IconSymbol name="clock" size={16} color="#FF6B6B" />}
              style={styles.pickerButton}
            />
            {showTimePicker && (
              <Modal
                visible={showTimePicker}
                transparent={true}
                animationType="slide"
              >
                <View style={styles.modalOverlay}>
                  <View style={styles.modalContent}>
                    <ThemedText type="subtitle" style={styles.modalTitle}>Select Time</ThemedText>
                    <View style={styles.dateTimeContainer}>
                      <View style={styles.dateTimeRow}>
                        <ThemedText style={styles.dateTimeLabel}>Hour:</ThemedText>
                        <TextInput
                          value={eventTime.getHours().toString().padStart(2, '0')}
                          onChangeText={(text) => {
                            const hour = parseInt(text);
                            if (hour >= 0 && hour <= 23) {
                              const newTime = new Date(eventTime);
                              newTime.setHours(hour);
                              setEventTime(newTime);
                            }
                          }}
                          style={styles.dateTimeInput}
                          keyboardType="numeric"
                          maxLength={2}
                        />
                      </View>
                      <View style={styles.dateTimeRow}>
                        <ThemedText style={styles.dateTimeLabel}>Minute:</ThemedText>
                        <TextInput
                          value={eventTime.getMinutes().toString().padStart(2, '0')}
                          onChangeText={(text) => {
                            const minute = parseInt(text);
                            if (minute >= 0 && minute <= 59) {
                              const newTime = new Date(eventTime);
                              newTime.setMinutes(minute);
                              setEventTime(newTime);
                            }
                          }}
                          style={styles.dateTimeInput}
                          keyboardType="numeric"
                          maxLength={2}
                        />
                      </View>
                    </View>
                    <View style={styles.modalButtons}>
                      <ModernButton
                        title="Cancel"
                        onPress={() => setShowTimePicker(false)}
                        variant="secondary"
                        size="medium"
                        style={styles.modalButton}
                      />
                      <ModernButton
                        title="Done"
                        onPress={() => setShowTimePicker(false)}
                        variant="primary"
                        size="medium"
                        style={styles.modalButton}
                      />
                    </View>
                  </View>
                </View>
              </Modal>
            )}
          </View>
        </View>

        <View style={styles.inputContainer}>
          <ThemedText style={styles.inputLabel}>Tags</ThemedText>
          <TextInput
            ref={tagsRef}
            placeholder="Enter tags separated by commas (e.g., music, outdoor, free)"
            value={eventTags}
            onChangeText={setEventTags}
            style={[styles.basicInput, styles.input]}
            placeholderTextColor="#999"
            returnKeyType="done"
            blurOnSubmit={true}
          />
          <ThemedText style={styles.tagsHint}>
            <IconSymbol name="info.circle" size={14} color="#FFA500" /> 
            {' '}Separate multiple tags with commas
          </ThemedText>
        </View>

        <View style={styles.buttonContainer}>
          <ModernButton
            title={isLoading ? "Posting..." : "Post Event"}
            onPress={handlePostEvent}
            variant="primary"
            size="large"
            disabled={isLoading}
            leftIcon={<IconSymbol name="plus.circle" size={20} color="white" />}
            style={styles.postButton}
          />
        </View>
      </ThemedView>

      <ThemedView style={styles.tipsContainer}>
        <ThemedText type="subtitle" style={styles.tipsTitle}>Tips for Great Events</ThemedText>
        <View style={styles.tipItem}>
          <IconSymbol name="lightbulb" size={16} color="#FFA500" />
          <ThemedText style={styles.tipText}>Use a clear, descriptive title</ThemedText>
        </View>
        <View style={styles.tipItem}>
          <IconSymbol name="location" size={16} color="#FFA500" />
          <ThemedText style={styles.tipText}>Include specific location details</ThemedText>
        </View>
        <View style={styles.tipItem}>
          <IconSymbol name="clock" size={16} color="#FFA500" />
          <ThemedText style={styles.tipText}>Set accurate date and time</ThemedText>
        </View>
        <View style={styles.tipItem}>
          <IconSymbol name="tag" size={16} color="#FFA500" />
          <ThemedText style={styles.tipText}>Add relevant tags for better discoverability</ThemedText>
        </View>
        </ThemedView>
        </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  headerIcon: {
    opacity: 0.9,
  },
  content: {
    flex: 1,
    padding: 20,
    gap: 16,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  userContainer: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userEmail: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },
  formContainer: {
    gap: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  inputContainer: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
    borderRadius: 8,
  },
  basicInput: {
    padding: 12,
    fontSize: 16,
    backgroundColor: 'transparent',
    color: 'white',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  buttonContainer: {
    marginTop: 20,
  },
  postButton: {
    backgroundColor: '#FF6B6B',
  },
  tipsContainer: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 165, 0, 0.1)',
    gap: 12,
  },
  tipsTitle: {
    color: '#FFA500',
    marginBottom: 8,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tipText: {
    fontSize: 14,
    opacity: 0.8,
  },
  locationContainer: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  locationInput: {
    flex: 1,
  },
  locationButton: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 12,
  },
  pickerButton: {
    justifyContent: 'flex-start',
    paddingHorizontal: 12,
    height: 44,
  },
  picker: {
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalTitle: {
    textAlign: 'center',
    marginBottom: 20,
    color: '#FF6B6B',
  },
  dateTimeContainer: {
    gap: 16,
    marginBottom: 24,
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateTimeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  dateTimeInput: {
    borderWidth: 1,
    borderColor: '#FF6B6B',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    textAlign: 'center',
    minWidth: 80,
    color: '#333',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
  },
  tagsHint: {
    fontSize: 12,
    marginTop: 4,
    opacity: 0.7,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
