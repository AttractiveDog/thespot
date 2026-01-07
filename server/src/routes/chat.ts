import { Router } from 'express';
import { AuthenticatedRequest, requireAuth } from '../middleware/auth.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Event } from '../models/Event.js';

const router = Router();

// Get messages for an event
router.get('/:eventId/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { eventId } = req.params;
    const { limit = 50 } = req.query;

    // Verify event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // Get messages
    const messages = await ChatMessage.find({ eventId })
      .populate('userId', 'username displayName profilePicture')
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();

    // Format and reverse to show oldest first
    const formattedMessages = messages.reverse().map((msg: any) => ({
      id: msg._id.toString(),
      userId: msg.userId._id.toString(),
      username: msg.userId.displayName || msg.userId.username,
      profilePicture: msg.userId.profilePicture,
      message: msg.message,
      timestamp: msg.createdAt,
    }));

    return res.json({ messages: formattedMessages });
  } catch (error: any) {
    console.error('Error fetching messages:', error);
    return res.status(500).json({ error: 'Failed to fetch messages', details: error.message });
  }
});

// Send a message to an event
router.post('/:eventId/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { eventId } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (message.length > 500) {
      return res.status(400).json({ error: 'Message too long (max 500 characters)' });
    }

    // Verify event exists
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // Create message
    const chatMessage = await ChatMessage.create({
      eventId,
      userId: req.userId,
      message: message.trim(),
    });

    // Populate user data
    await chatMessage.populate('userId', 'username displayName profilePicture');

    const formattedMessage = {
      id: (chatMessage._id as any).toString(),
      userId: req.userId,
      username: (chatMessage.userId as any).displayName || (chatMessage.userId as any).username,
      profilePicture: (chatMessage.userId as any).profilePicture,
      message: chatMessage.message,
      timestamp: chatMessage.createdAt,
    };

    return res.status(201).json({ message: formattedMessage });
  } catch (error: any) {
    console.error('Error sending message:', error);
    return res.status(500).json({ error: 'Failed to send message', details: error.message });
  }
});

export default router;
