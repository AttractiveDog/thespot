import { useEffect, useState } from 'react';
import { Alert, Image, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';

import ParallaxScrollView from '@/components/parallax-scroll-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { ModernInput } from '@/components/ui/modern-input';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile } from '@/lib/api';

export default function ProfileScreen() {
  const { user, token, updateUser, signOut } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || user?.email?.split('@')[0] || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [locationEnabled, setLocationEnabled] = useState<boolean>(!!user?.locationEnabled);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName || user?.email?.split('@')[0] || '');
    setBio(user?.bio || '');
    setLocationEnabled(!!user?.locationEnabled);
  }, [user]);

  const handleSaveProfile = async () => {
    setIsLoading(true);
    try {
      if (!token) throw new Error('You must be signed in');
      const trimmedDisplayName = (displayName || '').trim();
      const username = (user?.username || '').trim();
      if (!username || !trimmedDisplayName) {
        throw new Error('Missing username or display name');
      }
      const resp = await updateProfile({
        username,
        displayName: trimmedDisplayName,
        bio: (bio || '').trim() || null,
        interests: user?.interests || [],
        profilePicture: user?.profilePicture || null,
        locationEnabled,
      }, token);
      updateUser(resp.user);
      Alert.alert('Success!', 'Profile updated successfully!');
      setIsEditing(false);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to update profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: signOut },
      ]
    );
  };

  const profileStats = [
    { label: 'Events Created', value: '12', icon: 'plus.circle' },
    { label: 'Events Attended', value: '28', icon: 'checkmark.circle' },
    { label: 'Following', value: '156', icon: 'person.2' },
    { label: 'Followers', value: '89', icon: 'heart' },
  ];

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#6366F1', dark: '#4338CA' }}
      headerImage={
        <View style={styles.headerContent}>
          <View style={styles.avatarContainer}>
            {user?.profilePicture ? (
              <Image
                source={{ uri: user.profilePicture }}
                style={styles.avatarImage}
              />
            ) : (
              <IconSymbol
                size={120}
                color="white"
                name="person.circle.fill"
                style={styles.avatar}
              />
            )}
          </View>
        </View>
      }>
      <ThemedView style={styles.profileHeader}>
        <View style={styles.nameContainer}>
          <ThemedText type="title" style={styles.displayName}>
            {displayName || 'User'}
          </ThemedText>
          <TouchableOpacity
            onPress={() => setIsEditing(!isEditing)}
            style={styles.editButton}>
            <IconSymbol 
              name={isEditing ? "xmark.circle" : "pencil.circle"} 
              size={24} 
              color="#6366F1" 
            />
          </TouchableOpacity>
        </View>
        
        {user && (
          <ThemedText style={styles.email}>{user.email}</ThemedText>
        )}
        {user?.username && (
          <ThemedText style={styles.username}>@{user.username}</ThemedText>
        )}
        
        {bio && !isEditing && (
          <ThemedText style={styles.bio}>{bio}</ThemedText>
        )}
      </ThemedView>

      {isEditing && (
        <ThemedView style={styles.editForm}>
          <ThemedText type="subtitle" style={styles.sectionTitle}>Edit Profile</ThemedText>
          
          <View style={styles.inputContainer}>
            <ThemedText style={styles.inputLabel}>Display Name</ThemedText>
            <ModernInput
              placeholder="Enter display name"
              value={displayName}
              onChangeText={setDisplayName}
              style={styles.input}
            />
          </View>

          <View style={styles.inputContainer}>
            <ThemedText style={styles.inputLabel}>Bio</ThemedText>
            <ModernInput
              placeholder="Tell us about yourself"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.textArea]}
            />
          </View>

          <View style={styles.toggleRow}>
            <ThemedText style={styles.inputLabel}>Location Enabled</ThemedText>
            <Switch value={locationEnabled} onValueChange={setLocationEnabled} />
          </View>

          <View style={styles.buttonRow}>
            <ModernButton
              title="Cancel"
              onPress={() => setIsEditing(false)}
              variant="outline"
              size="medium"
              style={styles.cancelButton}
            />
            <ModernButton
              title={isLoading ? "Saving..." : "Save"}
              onPress={handleSaveProfile}
              variant="primary"
              size="medium"
              disabled={isLoading}
              style={styles.saveButton}
            />
          </View>
        </ThemedView>
      )}

      <ThemedView style={styles.statsContainer}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Statistics</ThemedText>
        <View style={styles.statsGrid}>
          {profileStats.map((stat, index) => (
            <View key={index} style={styles.statItem}>
              <IconSymbol name={stat.icon} size={24} color="#6366F1" />
              <ThemedText style={styles.statValue}>{stat.value}</ThemedText>
              <ThemedText style={styles.statLabel}>{stat.label}</ThemedText>
            </View>
          ))}
        </View>
      </ThemedView>

      <ThemedView style={styles.actionsContainer}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Account</ThemedText>
        
        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.actionContent}>
            <IconSymbol name="gear" size={20} color="#6B7280" />
            <ThemedText style={styles.actionText}>Settings</ThemedText>
          </View>
          <IconSymbol name="chevron.right" size={16} color="#6B7280" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.actionContent}>
            <IconSymbol name="bell" size={20} color="#6B7280" />
            <ThemedText style={styles.actionText}>Notifications</ThemedText>
          </View>
          <IconSymbol name="chevron.right" size={16} color="#6B7280" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionItem}>
          <View style={styles.actionContent}>
            <IconSymbol name="questionmark.circle" size={20} color="#6B7280" />
            <ThemedText style={styles.actionText}>Help & Support</ThemedText>
          </View>
          <IconSymbol name="chevron.right" size={16} color="#6B7280" />
        </TouchableOpacity>

        <View style={styles.signOutContainer}>
          <ModernButton
            title="Sign Out"
            onPress={handleSignOut}
            variant="outline"
            size="large"
            leftIcon={<IconSymbol name="rectangle.portrait.and.arrow.right" size={18} color="#EF4444" />}
            style={styles.signOutButton}
          />
        </View>
      </ThemedView>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  headerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarContainer: {
    marginTop: 40,
  },
  avatar: {
    opacity: 0.9,
  },
  avatarImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  profileHeader: {
    alignItems: 'center',
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 114, 128, 0.2)',
    marginBottom: 20,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  displayName: {
    textAlign: 'center',
  },
  editButton: {
    padding: 4,
  },
  email: {
    fontSize: 16,
    opacity: 0.7,
    marginBottom: 8,
  },
  username: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 8,
  },
  bio: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.8,
    lineHeight: 20,
  },
  editForm: {
    gap: 16,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
  },
  sectionTitle: {
    marginBottom: 12,
  },
  inputContainer: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    borderRadius: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    borderColor: '#6B7280',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#6366F1',
  },
  statsContainer: {
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  statItem: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 8,
    color: '#6366F1',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: 'center',
    marginTop: 4,
  },
  actionsContainer: {
    gap: 16,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(107, 114, 128, 0.05)',
  },
  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '500',
  },
  signOutContainer: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 114, 128, 0.2)',
  },
  signOutButton: {
    borderColor: '#EF4444',
  },
});
