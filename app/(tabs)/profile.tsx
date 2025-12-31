import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { Colors, Fonts } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { getUserAttendingEvents, getUserCreatedEvents, updateProfile, uploadProfilePicture } from '@/lib/api';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  useColorScheme
} from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

export default function ProfileScreen() {
  const { user, token, updateUser, signOut } = useAuth();
  const colorScheme = useColorScheme() ?? 'dark';
  const colors = Colors[colorScheme];

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || user?.email?.split('@')[0] || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [locationEnabled, setLocationEnabled] = useState<boolean>(!!user?.locationEnabled);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [stats, setStats] = useState({
    eventsCreated: 0,
    eventsAttending: 0,
    loading: true,
  });

  useEffect(() => {
    setDisplayName(user?.displayName || user?.email?.split('@')[0] || '');
    setBio(user?.bio || '');
    setLocationEnabled(!!user?.locationEnabled);
  }, [user]);

  useEffect(() => {
    loadStats();
  }, [token]);

  const loadStats = async () => {
    if (!token) return;
    try {
      const [created, attending] = await Promise.all([
        getUserCreatedEvents(token),
        getUserAttendingEvents(token),
      ]);
      setStats({
        eventsCreated: created.events.length,
        eventsAttending: attending.events.length,
        loading: false,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      setStats({ eventsCreated: 0, eventsAttending: 0, loading: false });
    }
  };

  const handlePickImage = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant permission to access your photos');
        return;
      }

      // Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) return;

      setIsUploadingImage(true);
      const imageUri = result.assets[0].uri;

      // Upload to server
      if (!token) throw new Error('Not authenticated');
      const uploadResult = await uploadProfilePicture(imageUri, token);

      // Update profile with new picture URL
      const fullUrl = uploadResult.url.startsWith('http')
        ? uploadResult.url
        : `${await import('@/lib/api').then(m => m.getBaseUrl())}${uploadResult.url} `;

      const resp = await updateProfile({
        username: user?.username || '',
        displayName: displayName || '',
        bio: bio || null,
        interests: user?.interests || [],
        profilePicture: fullUrl,
        locationEnabled,
      }, token);

      updateUser(resp.user);
      Alert.alert('Success!', 'Profile picture updated!');
    } catch (error: any) {
      console.error('Error updating profile picture:', error);
      Alert.alert('Error', error.message || 'Failed to update profile picture');
    } finally {
      setIsUploadingImage(false);
    }
  };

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

  return (
    <Animated.View entering={FadeIn.duration(800)} style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header - Matching other tabs */}
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View>
          <ThemedText style={styles.headerTitle} type="title">Profile</ThemedText>
          <ThemedText style={styles.headerSubtitle}>
            Manage your account and preferences
          </ThemedText>
        </View>
        <Pressable
          onPress={() => setIsEditing(!isEditing)}
          style={[styles.editIconButton, { backgroundColor: colors.primary + '20' }]}
        >
          <IconSymbol
            name={isEditing ? "xmark" : "pencil"}
            size={20}
            color={colors.primary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(600)}
          style={[styles.profileCard, { backgroundColor: colors.card }]}
        >
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <Pressable onPress={isEditing ? handlePickImage : undefined} disabled={!isEditing || isUploadingImage}>
              <View style={[styles.avatarContainer, { borderColor: colors.primary }]}>
                {user?.profilePicture ? (
                  <Image
                    source={{ uri: user.profilePicture }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary + '20' }]}>
                    <IconSymbol
                      size={48}
                      color={colors.primary}
                      name="person.fill"
                    />
                  </View>
                )}
                {/* Upload overlay - only show in edit mode */}
                {isEditing && (
                  <View style={[styles.avatarOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
                    {isUploadingImage ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <IconSymbol name="pencil" size={24} color="#FFF" />
                    )}
                  </View>
                )}
              </View>
            </Pressable>

            <View style={styles.profileInfo}>
              <ThemedText style={[styles.displayName, { fontFamily: Fonts.displayRegular }]}>
                {displayName || 'User'}
              </ThemedText>
              {user?.username && (
                <ThemedText style={styles.username}>@{user.username}</ThemedText>
              )}
              {user?.email && (
                <ThemedText style={styles.email}>{user.email}</ThemedText>
              )}
            </View>
          </View>

          {/* Bio Section */}
          {!isEditing && bio && (
            <View style={styles.bioSection}>
              <ThemedText style={[styles.bio, { fontFamily: Fonts.body }]}>{bio}</ThemedText>
            </View>
          )}
        </Animated.View>

        {/* Edit Form Modal */}
        {isEditing && (
          <Animated.View
            entering={FadeInDown.delay(200).duration(600)}
            style={[styles.editCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.editHeader}>
              <IconSymbol name="pencil.circle.fill" size={24} color={colors.primary} />
              <ThemedText style={[styles.editTitle, { fontFamily: Fonts.displayRegular }]}>
                Edit Profile
              </ThemedText>
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}>
                Display Name
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    fontFamily: Fonts.body,
                  },
                ]}
                placeholder="Enter display name"
                placeholderTextColor={colors.tabIconDefault}
                value={displayName}
                onChangeText={setDisplayName}
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={[styles.inputLabel, { fontFamily: Fonts.bodyBold }]}>
                Bio
              </ThemedText>
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                    fontFamily: Fonts.body,
                  },
                ]}
                placeholder="Tell us about yourself..."
                placeholderTextColor={colors.tabIconDefault}
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={4}
              />
            </View>

            <View style={styles.toggleContainer}>
              <View style={styles.toggleLeft}>
                <IconSymbol name="location.fill" size={20} color={colors.primary} />
                <View>
                  <ThemedText style={[styles.toggleLabel, { fontFamily: Fonts.bodyBold }]}>
                    Location Services
                  </ThemedText>
                  <ThemedText style={styles.toggleSubtext}>
                    Enable to find nearby events
                  </ThemedText>
                </View>
              </View>
              <Switch
                value={locationEnabled}
                onValueChange={setLocationEnabled}
                trackColor={{ false: colors.border, true: colors.primary + '60' }}
                thumbColor={locationEnabled ? colors.primary : colors.tabIconDefault}
              />
            </View>

            <View style={styles.editActions}>
              <ModernButton
                title="Cancel"
                onPress={() => {
                  setIsEditing(false);
                  setDisplayName(user?.displayName || user?.email?.split('@')[0] || '');
                  setBio(user?.bio || '');
                  setLocationEnabled(!!user?.locationEnabled);
                }}
                variant="secondary"
                size="medium"
                style={styles.actionButton}
              />
              <ModernButton
                title={isLoading ? "Saving..." : "Save"}
                onPress={handleSaveProfile}
                variant="primary"
                size="medium"
                disabled={isLoading}
                style={[styles.actionButton, { backgroundColor: colors.primary }]}
              />
            </View>
          </Animated.View>
        )}

        {/* Stats Section */}
        <Animated.View
          entering={FadeInDown.delay(300).duration(600)}
          style={[styles.statsCard, { backgroundColor: colors.card }]}
        >
          <View style={styles.statsHeader}>
            <IconSymbol name="chart.bar.fill" size={20} color={colors.primary} />
            <ThemedText style={[styles.statsTitle, { fontFamily: Fonts.displayRegular }]}>
              Activity
            </ThemedText>
          </View>

          {stats.loading ? (
            <View style={styles.statsLoading}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <View style={styles.statsGrid}>
              <View style={[styles.statItem, { backgroundColor: colors.background }]}>
                <IconSymbol name="plus.circle.fill" size={32} color={colors.primary} />
                <ThemedText style={[styles.statValue, { color: colors.primary, fontFamily: Fonts.displayRegular }]}>
                  {stats.eventsCreated}
                </ThemedText>
                <ThemedText style={[styles.statLabel, { fontFamily: Fonts.body }]}>
                  Events Created
                </ThemedText>
              </View>

              <View style={[styles.statItem, { backgroundColor: colors.background }]}>
                <IconSymbol name="checkmark.circle.fill" size={32} color={colors.secondary} />
                <ThemedText style={[styles.statValue, { color: colors.secondary, fontFamily: Fonts.displayRegular }]}>
                  {stats.eventsAttending}
                </ThemedText>
                <ThemedText style={[styles.statLabel, { fontFamily: Fonts.body }]}>
                  Events Attending
                </ThemedText>
              </View>
            </View>
          )}
        </Animated.View>

        {/* Settings Section */}
        <Animated.View
          entering={FadeInDown.delay(400).duration(600)}
          style={[styles.settingsCard, { backgroundColor: colors.card }]}
        >
          <View style={styles.settingsHeader}>
            <IconSymbol name="gear" size={20} color={colors.primary} />
            <ThemedText style={[styles.settingsTitle, { fontFamily: Fonts.displayRegular }]}>
              Settings
            </ThemedText>
          </View>

          <Pressable style={[styles.settingItem, { borderBottomColor: colors.border }]}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.primary + '20' }]}>
                <IconSymbol name="bell.fill" size={18} color={colors.primary} />
              </View>
              <ThemedText style={[styles.settingText, { fontFamily: Fonts.body }]}>
                Notifications
              </ThemedText>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.icon} />
          </Pressable>

          <Pressable style={[styles.settingItem, { borderBottomColor: colors.border }]}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.secondary + '20' }]}>
                <IconSymbol name="lock.fill" size={18} color={colors.secondary} />
              </View>
              <ThemedText style={[styles.settingText, { fontFamily: Fonts.body }]}>
                Privacy
              </ThemedText>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.icon} />
          </Pressable>

          <Pressable style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.accent + '20' }]}>
                <IconSymbol name="questionmark.circle.fill" size={18} color={colors.accent} />
              </View>
              <ThemedText style={[styles.settingText, { fontFamily: Fonts.body }]}>
                Help & Support
              </ThemedText>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.icon} />
          </Pressable>
        </Animated.View>

        {/* Sign Out Button */}
        <Animated.View
          entering={FadeInDown.delay(500).duration(600)}
          style={styles.signOutSection}
        >
          <ModernButton
            title="Sign Out"
            onPress={handleSignOut}
            variant="outline"
            size="large"
            leftIcon={<IconSymbol name="rectangle.portrait.and.arrow.right" size={20} color="#EF4444" />}
            style={[styles.signOutButton, { borderColor: '#EF4444' }]}
          />
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
  },
  headerSubtitle: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 4,
  },
  editIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  profileCard: {
    borderRadius: 16,
    padding: 24,
    gap: 20,
  },
  avatarSection: {
    alignItems: 'center',
    gap: 16,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 50,
  },
  profileInfo: {
    alignItems: 'center',
    gap: 4,
  },
  displayName: {
    fontSize: 24,
    fontWeight: '600',
  },
  username: {
    fontSize: 14,
    opacity: 0.7,
  },
  email: {
    fontSize: 13,
    opacity: 0.5,
  },
  bioSection: {
    paddingTop: 8,
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    opacity: 0.8,
  },
  editCard: {
    borderRadius: 16,
    padding: 20,
    gap: 20,
    borderWidth: 1,
  },
  editHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editTitle: {
    fontSize: 20,
  },
  inputGroup: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 14,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    minHeight: 48,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  toggleLabel: {
    fontSize: 14,
  },
  toggleSubtext: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 2,
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
  },
  statsCard: {
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statsTitle: {
    fontSize: 18,
  },
  statsLoading: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  statItem: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.7,
    textAlign: 'center',
  },
  settingsCard: {
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  settingsTitle: {
    fontSize: 18,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingText: {
    fontSize: 15,
  },
  signOutSection: {
    marginTop: 8,
  },
  signOutButton: {
    borderWidth: 1.5,
  },
});
