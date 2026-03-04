import express, { Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { Story } from "../models/Story.js";
import { User } from "../models/User.js";

const router = express.Router();

router.get(
  "/feed",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response): Promise<any> => {
    try {
      const defaultUser = await User.findById(req.userId);
      if (!defaultUser)
        return res.status(404).json({ error: "User not found" });

      // get stories of users I follow and myself
      const usersToFetch = [...(defaultUser.following || []), defaultUser._id];

      // Group stories by user so the frontend can display them like circles
      const stories = await Story.find({ user: { $in: usersToFetch } })
        .populate("user", "username displayName profilePicture _id")
        .sort({ createdAt: 1 }); // oldest first because usually we watch from old to new

      // format them in groups for the UI:
      // { user: User, stories: [Story, Story...] }
      const groupedStories = new Map<string, any>();
      stories.forEach((story: any) => {
        const uId = story.user._id.toString();
        if (!groupedStories.has(uId)) {
          groupedStories.set(uId, {
            user: story.user,
            stories: [],
          });
        }
        groupedStories.get(uId).stories.push({
          _id: story._id,
          mediaUrl: story.mediaUrl,
          createdAt: story.createdAt,
        });
      });

      res.json({ feed: Array.from(groupedStories.values()) });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch stories" });
    }
  },
);

router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response): Promise<any> => {
    try {
      const { mediaUrl } = req.body;
      if (!mediaUrl)
        return res.status(400).json({ error: "mediaUrl is required" });

      const story = new Story({
        user: req.userId,
        mediaUrl,
      });

      await story.save();

      res.status(201).json({ story });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to create story" });
    }
  },
);

router.delete(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response): Promise<any> => {
    try {
      const story = await Story.findOne({
        _id: req.params.id,
        user: req.userId,
      });
      if (!story) {
        return res
          .status(404)
          .json({ error: "Story not found or unauthorized" });
      }

      await story.deleteOne();
      res.json({ message: "Story deleted successfully" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to delete story" });
    }
  },
);

export default router;
