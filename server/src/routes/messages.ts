import express, { Response } from "express";
import mongoose from "mongoose";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { DirectMessage } from "../models/DirectMessage.js";
import { User } from "../models/User.js";

const router = express.Router();

// Get list of conversations
router.get(
  "/conversations",
  requireAuth as any,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.userId!;

      // Aggregate to get latest message per conversation
      const conversationsRaw = await DirectMessage.aggregate([
        {
          $match: {
            $or: [
              { sender: new mongoose.Types.ObjectId(userId) },
              { receiver: new mongoose.Types.ObjectId(userId) },
            ],
          },
        },
        {
          $sort: { createdAt: -1 },
        },
        {
          $group: {
            _id: {
              $cond: [
                {
                  $eq: ["$sender", new mongoose.Types.ObjectId(userId)],
                },
                "$receiver",
                "$sender",
              ],
            },
            lastMessage: { $first: "$message" },
            lastMessageAt: { $first: "$createdAt" },
            unreadCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      {
                        $eq: ["$receiver", new mongoose.Types.ObjectId(userId)],
                      },
                      { $eq: ["$read", false] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        { $unwind: "$user" },
        {
          $project: {
            _id: 0,
            user: {
              _id: "$user._id",
              username: "$user.username",
              displayName: "$user.displayName",
              profilePicture: "$user.profilePicture",
            },
            lastMessage: 1,
            lastMessageAt: 1,
            unreadCount: 1,
          },
        },
        { $sort: { lastMessageAt: -1 } },
      ]);

      res.json({ conversations: conversationsRaw });
    } catch (err) {
      console.error("Fetch conversations error:", err);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  },
);

// Get messages with a specific user
router.get(
  "/:otherUserId",
  requireAuth as any,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const { otherUserId } = req.params;

      // Mark messages from other user as read
      await DirectMessage.updateMany(
        { sender: otherUserId, receiver: userId, read: false },
        { $set: { read: true } },
      );

      const messages = await DirectMessage.find({
        $or: [
          { sender: userId, receiver: otherUserId },
          { sender: otherUserId, receiver: userId },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate("sender", "username displayName profilePicture");

      res.json({ messages: messages.reverse() });
    } catch (err) {
      console.error("Fetch messages error:", err);
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  },
);

// Send a message
router.post(
  "/:otherUserId",
  requireAuth as any,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.userId!;
      const { otherUserId } = req.params;
      const { message } = req.body;

      if (!message || typeof message !== "string" || message.trim() === "") {
        return res.status(400).json({ error: "Message is required" });
      }

      const otherUser = await User.findById(otherUserId);
      if (!otherUser) {
        return res.status(404).json({ error: "User not found" });
      }

      const newMessage = await DirectMessage.create({
        sender: userId,
        receiver: otherUserId,
        message: message.trim(),
      });

      await newMessage.populate(
        "sender",
        "username displayName profilePicture",
      );

      res.status(201).json({ message: newMessage });
    } catch (err) {
      console.error("Send message error:", err);
      res.status(500).json({ error: "Failed to send message" });
    }
  },
);

export default router;
