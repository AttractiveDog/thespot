import { useAuth } from '@/contexts/AuthContext';
import { getBaseUrl } from '@/lib/api';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  profilePicture?: string;
  message: string;
  timestamp: Date;
  isOwn: boolean;
}

// Polling-based chat (temporary solution until Socket.IO compatibility is resolved)
export function useEventChat(eventId: string | null) {
  const { user, token } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);

  // Fetch messages from the server
  const fetchMessages = useCallback(async () => {
    if (!eventId || !token) return;

    try {
      const baseUrl = getBaseUrl();
      const response = await fetch(`${baseUrl}/events/${eventId}/messages?limit=50`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const formattedMessages = data.messages.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
          isOwn: msg.userId === user?.id,
        }));
        
        setMessages(formattedMessages);
        if (formattedMessages.length > 0) {
          lastMessageIdRef.current = formattedMessages[formattedMessages.length - 1].id;
        }
        setConnected(true);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
      setConnected(false);
    } finally {
      setLoading(false);
    }
  }, [eventId, token, user?.id]);

  // Poll for new messages
  useEffect(() => {
    if (!eventId) {
      setLoading(false);
      return;
    }

    // Initial fetch
    fetchMessages();

    // Poll every 2 seconds for new messages
    pollingIntervalRef.current = setInterval(() => {
      fetchMessages();
    }, 2000);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
      setMessages([]);
      setLoading(true);
      lastMessageIdRef.current = null;
    };
  }, [eventId, fetchMessages]);

  const sendMessage = useCallback(
    async (message: string) => {
      if (!eventId || !token || !message.trim()) {
        return false;
      }

      try {
        const baseUrl = getBaseUrl();
        const response = await fetch(`${baseUrl}/events/${eventId}/messages`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message: message.trim() }),
        });

        if (response.ok) {
          // Immediately fetch to get the new message
          await fetchMessages();
          return true;
        }
        return false;
      } catch (error) {
        console.error('Error sending message:', error);
        return false;
      }
    },
    [eventId, token, fetchMessages]
  );

  return {
    messages,
    sendMessage,
    loading,
    connected,
  };
}
