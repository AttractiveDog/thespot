import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ModernButton } from '@/components/ui/modern-button';
import { ModernInput } from '@/components/ui/modern-input';
import { Colors } from '@/constants/theme';
import { Event, getEvent, joinEvent, leaveEvent } from '@/lib/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    useColorScheme,
    View
} from 'react-native';

const { width } = Dimensions.get('window');

interface ChatMessage {
    id: string;
    userId: string;
    username: string;
    message: string;
    timestamp: Date;
}

export default function EventDetailScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const colorScheme = useColorScheme() ?? 'light';
    const isDark = colorScheme === 'dark';
    const colors = Colors[colorScheme];

    const [event, setEvent] = useState<Event | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isAttending, setIsAttending] = useState(false);
    const [attendeesCount, setAttendeesCount] = useState(0);

    // Chat state
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const scrollViewRef = useRef<ScrollView>(null);

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;

    useEffect(() => {
        loadEventDetails();

        // Entrance animations
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                tension: 50,
                friction: 7,
                useNativeDriver: true,
            }),
        ]).start();
    }, [params.eventId]);

    const loadEventDetails = async () => {
        try {
            setLoading(true);
            const response = await getEvent(params.eventId as string);
            setEvent(response.event);
            setAttendeesCount(response.event.attendees?.length || 0);

            // Mock chat messages for demo
            setChatMessages([
                {
                    id: '1',
                    userId: '1',
                    username: 'Sarah',
                    message: 'Looking forward to this event!',
                    timestamp: new Date(Date.now() - 3600000),
                },
                {
                    id: '2',
                    userId: '2',
                    username: 'Mike',
                    message: 'Same here! Should be fun 🎉',
                    timestamp: new Date(Date.now() - 1800000),
                },
                {
                    id: '3',
                    userId: '3',
                    username: 'Alex',
                    message: 'Anyone bringing snacks?',
                    timestamp: new Date(Date.now() - 900000),
                },
            ]);

            setError(null);
        } catch (err: any) {
            console.error('Error loading event:', err);
            setError(err.message || 'Failed to load event details');
        } finally {
            setLoading(false);
        }
    };

    const handleJoinLeave = async () => {
        if (!event) return;

        try {
            // TODO: Get actual token from auth context
            const token = 'mock-token';

            if (isAttending) {
                const response = await leaveEvent(event.id, token);
                setAttendeesCount(response.attendeesCount);
                setIsAttending(false);
            } else {
                const response = await joinEvent(event.id, token);
                setAttendeesCount(response.attendeesCount);
                setIsAttending(true);
            }
        } catch (err: any) {
            console.error('Error joining/leaving event:', err);
            // Handle error - show toast/alert
        }
    };

    const handleSendMessage = () => {
        if (!newMessage.trim()) return;

        const message: ChatMessage = {
            id: Date.now().toString(),
            userId: 'current-user',
            username: 'You',
            message: newMessage.trim(),
            timestamp: new Date(),
        };

        setChatMessages([...chatMessages, message]);
        setNewMessage('');

        // Scroll to bottom
        setTimeout(() => {
            scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 100);
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const formatMessageTime = (date: Date) => {
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(minutes / 60);

        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        return date.toLocaleDateString();
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <ThemedText style={styles.loadingText}>Loading event details...</ThemedText>
                </View>
            </View>
        );
    }

    if (error || !event) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.errorContainer}>
                    <IconSymbol name="exclamationmark.triangle.fill" size={48} color={colors.notification} />
                    <ThemedText style={[styles.errorText, { color: colors.notification }]}>
                        {error || 'Event not found'}
                    </ThemedText>
                    <ModernButton title="Go Back" onPress={() => router.back()} style={styles.backButton} />
                </View>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            {/* Header */}
            <Animated.View
                style={[
                    styles.header,
                    {
                        backgroundColor: colors.card,
                        borderBottomColor: colors.border,
                        opacity: fadeAnim,
                    }
                ]}
            >
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <IconSymbol name="chevron.left" size={24} color={colors.text} />
                </TouchableOpacity>
                <ThemedText style={styles.headerTitle} type="defaultSemiBold">Event Details</ThemedText>
                <TouchableOpacity style={styles.shareButton}>
                    <IconSymbol name="square.and.arrow.up" size={24} color={colors.text} />
                </TouchableOpacity>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero Section */}
                <Animated.View
                    style={[
                        styles.heroSection,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideAnim }],
                        }
                    ]}
                >
                    <View style={[styles.heroGradient, { backgroundColor: colors.primary }]}>
                        <View style={styles.heroContent}>
                            <ThemedText style={[styles.eventTitle, { color: colors.background }]} type="title">
                                {event.title}
                            </ThemedText>
                            <View style={styles.heroMeta}>
                                <View style={[styles.statusBadge, { backgroundColor: colors.background }]}>
                                    <ThemedText style={[styles.statusText, { color: colors.primary }]}>
                                        {event.status}
                                    </ThemedText>
                                </View>
                                {event.distance !== undefined && (
                                    <View style={[styles.distanceBadge, { backgroundColor: colors.background }]}>
                                        <IconSymbol name="location.fill" size={14} color={colors.primary} />
                                        <ThemedText style={[styles.distanceText, { color: colors.primary }]}>
                                            {event.distance}km away
                                        </ThemedText>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>
                </Animated.View>

                {/* Event Info Cards */}
                <Animated.View
                    style={[
                        styles.infoSection,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideAnim }],
                        }
                    ]}
                >
                    {/* Date & Time Card */}
                    <View style={[styles.infoCard, { backgroundColor: colors.card, shadowColor: colors.text }]}>
                        <View style={[styles.infoIconContainer, { backgroundColor: colors.primary }]}>
                            <IconSymbol name="calendar" size={24} color={colors.background} />
                        </View>
                        <View style={styles.infoContent}>
                            <ThemedText style={styles.infoLabel}>Date & Time</ThemedText>
                            <ThemedText style={styles.infoValue} type="defaultSemiBold">
                                {formatDate(event.date)}
                            </ThemedText>
                            <ThemedText style={[styles.infoSubtext, { color: colors.secondary }]}>
                                {event.time}
                            </ThemedText>
                        </View>
                    </View>

                    {/* Location Card */}
                    <View style={[styles.infoCard, { backgroundColor: colors.card, shadowColor: colors.text }]}>
                        <View style={[styles.infoIconContainer, { backgroundColor: colors.secondary }]}>
                            <IconSymbol name="location.fill" size={24} color={colors.background} />
                        </View>
                        <View style={styles.infoContent}>
                            <ThemedText style={styles.infoLabel}>Location</ThemedText>
                            <ThemedText style={styles.infoValue} type="defaultSemiBold" numberOfLines={2}>
                                {event.location}
                            </ThemedText>
                            <TouchableOpacity>
                                <ThemedText style={[styles.infoLink, { color: colors.primary }]}>
                                    View on map →
                                </ThemedText>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Attendees Card */}
                    <View style={[styles.infoCard, { backgroundColor: colors.card, shadowColor: colors.text }]}>
                        <View style={[styles.infoIconContainer, { backgroundColor: colors.accent }]}>
                            <IconSymbol name="person.2.fill" size={24} color={colors.background} />
                        </View>
                        <View style={styles.infoContent}>
                            <ThemedText style={styles.infoLabel}>Attendees</ThemedText>
                            <ThemedText style={styles.infoValue} type="defaultSemiBold">
                                {attendeesCount}
                                {event.maxAttendees ? `/${event.maxAttendees}` : ''} people
                            </ThemedText>
                            <ThemedText style={[styles.infoSubtext, { color: colors.icon }]}>
                                {isAttending ? 'You are attending' : 'Join to see attendees'}
                            </ThemedText>
                        </View>
                    </View>
                </Animated.View>

                {/* Description */}
                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                        }
                    ]}
                >
                    <ThemedText style={styles.sectionTitle} type="defaultSemiBold">About this event</ThemedText>
                    <View style={[styles.descriptionCard, { backgroundColor: colors.card }]}>
                        <ThemedText style={styles.description}>{event.description}</ThemedText>
                    </View>
                </Animated.View>

                {/* Tags */}
                {event.tags && event.tags.length > 0 && (
                    <Animated.View
                        style={[
                            styles.section,
                            {
                                opacity: fadeAnim,
                            }
                        ]}
                    >
                        <ThemedText style={styles.sectionTitle} type="defaultSemiBold">Tags</ThemedText>
                        <View style={styles.tagsContainer}>
                            {event.tags.map((tag, index) => (
                                <View key={index} style={[styles.tag, { backgroundColor: colors.primary }]}>
                                    <ThemedText style={[styles.tagText, { color: colors.background }]}>
                                        {tag}
                                    </ThemedText>
                                </View>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* Organizer */}
                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                        }
                    ]}
                >
                    <ThemedText style={styles.sectionTitle} type="defaultSemiBold">Organized by</ThemedText>
                    <View style={[styles.organizerCard, { backgroundColor: colors.card }]}>
                        <View style={[styles.organizerAvatar, { backgroundColor: colors.primary }]}>
                            <ThemedText style={[styles.organizerInitial, { color: colors.background }]}>
                                {event.createdBy.displayName?.[0] || event.createdBy.username[0]}
                            </ThemedText>
                        </View>
                        <View style={styles.organizerInfo}>
                            <ThemedText style={styles.organizerName} type="defaultSemiBold">
                                {event.createdBy.displayName || event.createdBy.username}
                            </ThemedText>
                            <ThemedText style={[styles.organizerUsername, { color: colors.icon }]}>
                                @{event.createdBy.username}
                            </ThemedText>
                        </View>
                        <TouchableOpacity style={[styles.messageButton, { backgroundColor: colors.background }]}>
                            <IconSymbol name="message.fill" size={20} color={colors.primary} />
                        </TouchableOpacity>
                    </View>
                </Animated.View>

                {/* Live Chat Section */}
                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                        }
                    ]}
                >
                    <ThemedText style={styles.sectionTitle} type="defaultSemiBold">Live Chat</ThemedText>
                    <View style={[styles.chatContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <ScrollView
                            ref={scrollViewRef}
                            style={styles.chatMessages}
                            contentContainerStyle={styles.chatMessagesContent}
                            showsVerticalScrollIndicator={false}
                        >
                            {chatMessages.map((msg) => (
                                <View
                                    key={msg.id}
                                    style={[
                                        styles.chatMessage,
                                        msg.username === 'You' && styles.chatMessageOwn,
                                    ]}
                                >
                                    <View style={[
                                        styles.chatBubble,
                                        { backgroundColor: msg.username === 'You' ? colors.primary : colors.background },
                                    ]}>
                                        <ThemedText
                                            style={[
                                                styles.chatUsername,
                                                { color: msg.username === 'You' ? colors.background : colors.primary }
                                            ]}
                                            type="defaultSemiBold"
                                        >
                                            {msg.username}
                                        </ThemedText>
                                        <ThemedText
                                            style={[
                                                styles.chatText,
                                                { color: msg.username === 'You' ? colors.background : colors.text }
                                            ]}
                                        >
                                            {msg.message}
                                        </ThemedText>
                                        <ThemedText
                                            style={[
                                                styles.chatTime,
                                                { color: msg.username === 'You' ? colors.background : colors.icon }
                                            ]}
                                        >
                                            {formatMessageTime(msg.timestamp)}
                                        </ThemedText>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>

                        <View style={[styles.chatInputContainer, { borderTopColor: colors.border }]}>
                            <ModernInput
                                placeholder="Type a message..."
                                value={newMessage}
                                onChangeText={setNewMessage}
                                style={styles.chatInput}
                                onSubmitEditing={handleSendMessage}
                                returnKeyType="send"
                            />
                            <TouchableOpacity
                                style={[
                                    styles.sendButton,
                                    { backgroundColor: newMessage.trim() ? colors.primary : colors.background }
                                ]}
                                onPress={handleSendMessage}
                                disabled={!newMessage.trim()}
                            >
                                <IconSymbol
                                    name="paperplane.fill"
                                    size={20}
                                    color={newMessage.trim() ? colors.background : colors.icon}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                </Animated.View>

                {/* Bottom Spacing */}
                <View style={{ height: 100 }} />
            </ScrollView>

            {/* Fixed Bottom Action Button */}
            <Animated.View
                style={[
                    styles.bottomAction,
                    {
                        backgroundColor: colors.card,
                        borderTopColor: colors.border,
                        opacity: fadeAnim,
                    }
                ]}
            >
                <ModernButton
                    title={isAttending ? 'Leave Event' : 'Join Event'}
                    onPress={handleJoinLeave}
                    variant={isAttending ? 'outline' : 'primary'}
                    style={styles.actionButton}
                />
            </Animated.View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 16,
        opacity: 0.6,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    errorText: {
        marginTop: 16,
        textAlign: 'center',
        fontSize: 16,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 16,
        borderBottomWidth: 1,
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 18,
    },
    shareButton: {
        padding: 8,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 20,
    },
    heroSection: {
        width: '100%',
        height: 200,
    },
    heroGradient: {
        flex: 1,
        justifyContent: 'flex-end',
        padding: 24,
    },
    heroContent: {
        gap: 12,
    },
    eventTitle: {
        fontSize: 32,
        lineHeight: 38,
    },
    heroMeta: {
        flexDirection: 'row',
        gap: 12,
    },
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    distanceBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        gap: 4,
    },
    distanceText: {
        fontSize: 12,
        fontWeight: '600',
    },
    infoSection: {
        padding: 16,
        gap: 12,
    },
    infoCard: {
        flexDirection: 'row',
        padding: 16,
        borderRadius: 16,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
        gap: 16,
    },
    infoIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    infoContent: {
        flex: 1,
        gap: 4,
    },
    infoLabel: {
        fontSize: 12,
        opacity: 0.6,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    infoValue: {
        fontSize: 16,
    },
    infoSubtext: {
        fontSize: 14,
    },
    infoLink: {
        fontSize: 14,
        fontWeight: '600',
        marginTop: 4,
    },
    section: {
        padding: 16,
    },
    sectionTitle: {
        fontSize: 20,
        marginBottom: 12,
    },
    descriptionCard: {
        padding: 16,
        borderRadius: 16,
    },
    description: {
        fontSize: 15,
        lineHeight: 24,
        opacity: 0.9,
    },
    tagsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    tag: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    tagText: {
        fontSize: 14,
        fontWeight: '600',
    },
    organizerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        gap: 12,
    },
    organizerAvatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
    },
    organizerInitial: {
        fontSize: 24,
        fontWeight: 'bold',
    },
    organizerInfo: {
        flex: 1,
    },
    organizerName: {
        fontSize: 16,
    },
    organizerUsername: {
        fontSize: 14,
        marginTop: 2,
    },
    messageButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    chatContainer: {
        borderRadius: 16,
        borderWidth: 1,
        overflow: 'hidden',
        height: 400,
    },
    chatMessages: {
        flex: 1,
    },
    chatMessagesContent: {
        padding: 16,
        gap: 12,
    },
    chatMessage: {
        marginBottom: 12,
    },
    chatMessageOwn: {
        alignItems: 'flex-end',
    },
    chatBubble: {
        maxWidth: width * 0.7,
        padding: 12,
        borderRadius: 16,
        gap: 4,
    },
    chatUsername: {
        fontSize: 12,
    },
    chatText: {
        fontSize: 15,
        lineHeight: 20,
    },
    chatTime: {
        fontSize: 10,
        marginTop: 4,
    },
    chatInputContainer: {
        flexDirection: 'row',
        padding: 12,
        gap: 8,
        borderTopWidth: 1,
    },
    chatInput: {
        flex: 1,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    bottomAction: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 16,
        borderTopWidth: 1,
    },
    actionButton: {
        width: '100%',
    },
});
