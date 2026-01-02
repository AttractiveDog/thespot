import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useCallback, useEffect, useState } from 'react';

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  profilePicture?: string;
  message: string;
  timestamp: Date;
  isOwn: boolean;
}

export function useEventChat(eventId: string | null) {
  const { socket, connected } = useSocket();
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!socket || !connected || !eventId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    // Join the event chat room
    socket.emit('join_event', eventId);

    // Listen for message history
    const handleMessageHistory = (history: any[]) => {
      const formattedMessages = history.map((msg) => ({
        ...msg,
        timestamp: new Date(msg.timestamp),
        isOwn: msg.userId === user?.id,
      }));
      setMessages(formattedMessages);
      setLoading(false);
    };

    // Listen for new messages
    const handleNewMessage = (msg: any) => {
      const formattedMessage = {
        ...msg,
        timestamp: new Date(msg.timestamp),
        isOwn: msg.userId === user?.id,
      };
      setMessages((prev) => [...prev, formattedMessage]);
    };

    // Listen for user joined notifications
    const handleUserJoined = (data: { username: string }) => {
      console.log(`${data.username} joined the chat`);
    };

    // Listen for user left notifications
    const handleUserLeft = (data: { username: string }) => {
      console.log(`${data.username} left the chat`);
    };

    socket.on('message_history', handleMessageHistory);
    socket.on('new_message', handleNewMessage);
    socket.on('user_joined', handleUserJoined);
    socket.on('user_left', handleUserLeft);

    return () => {
      socket.off('message_history', handleMessageHistory);
      socket.off('new_message', handleNewMessage);
      socket.off('user_joined', handleUserJoined);
      socket.off('user_left', handleUserLeft);
      
      // Leave the event room when unmounting
      socket.emit('leave_event', eventId);
      setMessages([]);
      setLoading(true);
    };
  }, [socket, connected, eventId, user?.id]);

  const sendMessage = useCallback(
    (message: string) => {
      if (!socket || !connected || !eventId || !message.trim()) {
        return false;
      }

      socket.emit('send_message', {
        eventId,
        message: message.trim(),
      });

      return true;
    },
    [socket, connected, eventId]
  );

  return {
    messages,
    sendMessage,
    loading,
    connected,
  };
}
