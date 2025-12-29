import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ModernButton } from '@/components/ui/modern-button';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function ProfileSetupScreen() {
  const { user, updateUser } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  // Form fields
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [locationAccess, setLocationAccess] = useState(false);
  const [bio, setBio] = useState('');
  const [interests, setInterests] = useState('');

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    
    if (!username.trim()) {
      newErrors.username = 'Username is required';
    } else if (username.trim().length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    } else if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      newErrors.username = 'Username can only contain letters, numbers, and underscores';
    }
    
    if (!displayName.trim()) {
      newErrors.displayName = 'Display name is required';
    }
    
    if (!locationAccess) {
      newErrors.location = 'Location access is required to continue';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        setLocationAccess(true);
        setErrors(prev => ({ ...prev, location: '' }));
      } else {
        Alert.alert(
          'Location Permission Required',
          'This app requires location access to show you nearby spots and events.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request location permission');
    }
  };

  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access camera roll is required!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        setProfilePicture(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const onSubmit = async () => {
    if (!validateForm()) return;
    
    try {
      setLoading(true);
      const token = await getToken();
      
      // Parse interests into array
      const interestTags = interests
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      const profileData = {
        username: username.trim(),
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        interests: interestTags,
        profilePicture: profilePicture || null,
        locationEnabled: locationAccess,
      };

      console.log('Sending profile data:', profileData);

      const response = await apiRequest('/auth/profile-setup', {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(profileData),
      });

      // Update the user in the context
      updateUser(response.user);
      
      router.replace('/(tabs)');
    } catch (e: any) {
      Alert.alert('Profile setup failed', e?.message || 'Please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <ThemedView style={styles.content}>
          <View style={styles.header}>
            <ThemedText type="title" style={styles.title}>
              Complete Your Profile
            </ThemedText>
            <ThemedText style={styles.subtitle}>
              Let's set up your profile to get started
            </ThemedText>
          </View>

          <View style={styles.form}>
            {/* Profile Picture */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Profile Picture <ThemedText style={styles.optional}>(optional)</ThemedText>
              </ThemedText>
              <TouchableOpacity style={styles.imagePickerContainer} onPress={pickImage}>
                {profilePicture ? (
                  <Image source={{ uri: profilePicture }} style={styles.profileImage} />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <ThemedText style={styles.imagePlaceholderText}>Tap to add photo</ThemedText>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Username */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Username <ThemedText style={styles.required}>*</ThemedText>
              </ThemedText>
              <TextInput
                style={[styles.input, errors.username && styles.inputError]}
                placeholder="Choose a unique username"
                autoCapitalize="none"
                value={username}
                onChangeText={(text) => {
                  setUsername(text);
                  if (errors.username) setErrors(prev => ({ ...prev, username: '' }));
                }}
                placeholderTextColor="#999"
              />
              {errors.username && <ThemedText style={styles.errorText}>{errors.username}</ThemedText>}
            </View>

            {/* Display Name */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Display Name <ThemedText style={styles.required}>*</ThemedText>
              </ThemedText>
              <TextInput
                style={[styles.input, errors.displayName && styles.inputError]}
                placeholder="Your display name"
                value={displayName}
                onChangeText={(text) => {
                  setDisplayName(text);
                  if (errors.displayName) setErrors(prev => ({ ...prev, displayName: '' }));
                }}
                placeholderTextColor="#999"
              />
              {errors.displayName && <ThemedText style={styles.errorText}>{errors.displayName}</ThemedText>}
            </View>

            {/* Location Access */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Location Access <ThemedText style={styles.required}>*</ThemedText>
              </ThemedText>
              <ModernButton
                title={locationAccess ? "✓ Location Access Granted" : "Grant Location Access"}
                onPress={requestLocationPermission}
                variant={locationAccess ? "primary" : "outline"}
                size="medium"
                disabled={locationAccess}
                style={[styles.locationButton, locationAccess && styles.locationGranted]}
              />
              {errors.location && <ThemedText style={styles.errorText}>{errors.location}</ThemedText>}
              <ThemedText style={styles.helperText}>
                We need location access to show you nearby spots and events
              </ThemedText>
            </View>

            {/* Bio */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Bio <ThemedText style={styles.optional}>(optional)</ThemedText>
              </ThemedText>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Tell us about yourself..."
                multiline
                numberOfLines={4}
                value={bio}
                onChangeText={setBio}
                placeholderTextColor="#999"
                textAlignVertical="top"
              />
            </View>

            {/* Interests */}
            <View style={styles.inputGroup}>
              <ThemedText style={styles.inputLabel}>
                Interest Tags <ThemedText style={styles.optional}>(optional)</ThemedText>
              </ThemedText>
              <TextInput
                style={styles.input}
                placeholder="music, sports, art, food, travel"
                value={interests}
                onChangeText={setInterests}
                placeholderTextColor="#999"
              />
              <ThemedText style={styles.helperText}>
                Separate interests with commas (e.g., music, sports, art)
              </ThemedText>
            </View>

            <ModernButton
              title="Complete Profile"
              onPress={onSubmit}
              loading={loading}
              variant="primary"
              size="large"
              style={styles.submitButton}
            />
          </View>
        </ThemedView>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  required: {
    color: '#ef4444',
  },
  optional: {
    color: '#999',
    fontWeight: '400',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: '#000',
  },
  textArea: {
    height: 100,
    paddingTop: 12,
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
  },
  helperText: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
  },
  imagePickerContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f0f0f0',
  },
  imagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ddd',
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    color: '#999',
    fontSize: 12,
    textAlign: 'center',
  },
  locationButton: {
    marginBottom: 8,
  },
  locationGranted: {
    backgroundColor: '#10b981',
  },
  submitButton: {
    marginTop: 16,
  },
});
