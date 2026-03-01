import express from "express";
import { Types } from "mongoose";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import Notification from "../models/Notification.js";

const router = express.Router();

// Get user notifications
router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).userId!;
    const notifications = await Notification.find({ recipient: userId })
      .sort({ createdAt: -1 })
      .populate("sender", "username displayName profilePicture")
      .populate("event", "title")
      .limit(50);
    res.json({ notifications });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

// Mark notification as read
router.patch("/:id/read", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = (req as AuthenticatedRequest).userId!;

    if (!Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid notification ID" });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { read: true },
      { new: true },
    );

    if (!notification) {
      return res.status(404).json({ error: "Notification not found" });
    }

    res.json({ notification });
  } catch (error) {
    console.error("Error updating notification:", error);
    res.status(500).json({ error: "Failed to update notification" });
  }
});

// Mark all as read
router.patch("/read-all", requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthenticatedRequest).userId!;
    await Notification.updateMany(
      { recipient: userId, read: false },
      { read: true },
    );
    res.json({ message: "All notifications marked as read" });
  } catch (error) {
    console.error("Error updating notifications:", error);
    res.status(500).json({ error: "Failed to update notifications" });
  }
});

export default router;
