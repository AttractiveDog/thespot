import { Response, Router } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import Notification from "../models/Notification.js";
import { User } from "../models/User.js";

const router = Router();

// ─── /me/* routes MUST come BEFORE /:id to avoid Express matching "me" as an ID ───

// Toggle account privacy (private/public)
router.patch(
  "/me/privacy",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId;
      const { isPrivate } = req.body;

      if (typeof isPrivate !== "boolean") {
        res.status(400).json({ error: "isPrivate must be a boolean" });
        return;
      }

      const user = await User.findById(currentUserId);
      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      (user as any).isPrivate = isPrivate;

      // If switching to public, automatically accept all pending follow requests
      if (!isPrivate && (user as any).followRequests?.length > 0) {
        const requests = [...(user as any).followRequests];
        for (const requesterId of requests) {
          const requester = await User.findById(requesterId);
          if (requester) {
            user.followers = user.followers || [];
            requester.following = requester.following || [];
            user.followers.push(requesterId);
            requester.following.push(currentUserId as any);
            await requester.save();
          }
        }
        (user as any).followRequests = [];
      }

      await user.save();

      res.json({
        message: `Account is now ${isPrivate ? "private" : "public"}`,
        isPrivate,
      });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Get pending follow requests (for the current user)
router.get(
  "/me/follow-requests",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = await User.findById(req.userId)
        .populate("followRequests", "username displayName profilePicture bio")
        .lean();

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({ followRequests: (user as any).followRequests || [] });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// ─── Search users ────────────────────────────────────────────────────────────

// GET /users/search?q=<query>  – must be before /:id
router.get(
  "/search",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const q = ((req.query.q as string) || "").trim();
      if (!q) {
        res.json({ users: [] });
        return;
      }

      const regex = new RegExp(q, "i");
      const users = await User.find({
        _id: { $ne: req.userId },
        $or: [{ username: regex }, { displayName: regex }],
      })
        .select("username displayName profilePicture bio")
        .limit(20)
        .lean();

      res.json({ users });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// ─── /:id routes ───────────────────────────────────────────────────────────────

// Get profile by userId
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = await User.findById(req.params.id)
        .select("-passwordHash")
        .lean();

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const currentUserId = req.userId;
      const isFollowing = user.followers?.some(
        (id) => id.toString() === currentUserId,
      );

      const hasRequested = (user as any).followRequests?.some(
        (id: any) => id.toString() === currentUserId,
      );

      res.json({
        user: {
          ...user,
          followersCount: user.followers?.length || 0,
          followingCount: user.following?.length || 0,
          isFollowing: !!isFollowing,
          followRequestPending: !isFollowing && !!hasRequested,
          isPrivate: (user as any).isPrivate || false,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Follow a user (or send a follow request if private)
router.post(
  "/:id/follow",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId;
      const targetUserId = req.params.id;

      if (currentUserId === targetUserId) {
        res.status(400).json({ error: "You cannot follow yourself" });
        return;
      }

      const targetUser = await User.findById(targetUserId);
      const currentUser = await User.findById(currentUserId);

      if (!targetUser || !currentUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const alreadyFollowing = targetUser.followers?.some(
        (id: any) => id.toString() === currentUserId,
      );

      if (alreadyFollowing) {
        res.status(400).json({ error: "Already following this user" });
        return;
      }

      // Private account → send follow request
      if ((targetUser as any).isPrivate) {
        const alreadyRequested = (targetUser as any).followRequests?.some(
          (id: any) => id.toString() === currentUserId,
        );
        if (alreadyRequested) {
          res.status(400).json({ error: "Follow request already sent" });
          return;
        }

        (targetUser as any).followRequests = [
          ...((targetUser as any).followRequests || []),
          currentUserId,
        ];
        await targetUser.save();

        // Notify the target about the follow request
        await Notification.create({
          recipient: targetUserId,
          sender: currentUserId,
          type: "FOLLOW_REQUEST",
          title: "New Follow Request",
          message: `${currentUser.displayName || currentUser.username || "Someone"} sent you a follow request`,
        });

        res.json({
          message: "Follow request sent",
          followRequestPending: true,
          isFollowing: false,
          followersCount: targetUser.followers?.length || 0,
        });
        return;
      }

      // Public account → follow immediately
      targetUser.followers?.push(currentUserId as any);
      currentUser.following?.push(targetUserId as any);

      await targetUser.save();
      await currentUser.save();

      res.json({
        message: "Successfully followed user",
        isFollowing: true,
        followRequestPending: false,
        followersCount: targetUser.followers?.length,
      });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Cancel a pending follow request (called by the requester)
router.post(
  "/:id/cancel-request",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId;
      const targetUserId = req.params.id;

      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      (targetUser as any).followRequests = (
        (targetUser as any).followRequests || []
      ).filter((id: any) => id.toString() !== currentUserId);
      await targetUser.save();

      // Remove the notification too
      await Notification.deleteOne({
        recipient: targetUserId,
        sender: currentUserId,
        type: "FOLLOW_REQUEST",
      });

      res.json({
        message: "Follow request cancelled",
        followRequestPending: false,
      });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Accept a follow request (called by the target user)
router.post(
  "/:requesterId/accept-request",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId; // the one accepting
      const requesterId = req.params.requesterId;

      const currentUser = await User.findById(currentUserId);
      const requester = await User.findById(requesterId);

      if (!currentUser || !requester) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const requestIndex = (
        (currentUser as any).followRequests || []
      ).findIndex((id: any) => id.toString() === requesterId);

      if (requestIndex === -1) {
        res.status(400).json({ error: "No follow request found" });
        return;
      }

      // Remove from requests
      (currentUser as any).followRequests.splice(requestIndex, 1);

      // Add to followers/following
      currentUser.followers = currentUser.followers || [];
      requester.following = requester.following || [];
      currentUser.followers.push(requesterId as any);
      requester.following.push(currentUserId as any);

      await currentUser.save();
      await requester.save();

      // Notify the requester their request was accepted
      await Notification.create({
        recipient: requesterId,
        sender: currentUserId,
        type: "FOLLOW_ACCEPTED",
        title: "Follow Request Accepted",
        message: `${currentUser.displayName || currentUser.username || "Someone"} accepted your follow request`,
      });

      // Remove the original follow request notification
      await Notification.deleteOne({
        recipient: currentUserId,
        sender: requesterId,
        type: "FOLLOW_REQUEST",
      });

      res.json({ message: "Follow request accepted" });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Decline a follow request (called by the target user)
router.post(
  "/:requesterId/decline-request",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId;
      const requesterId = req.params.requesterId;

      const currentUser = await User.findById(currentUserId);
      if (!currentUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      (currentUser as any).followRequests = (
        (currentUser as any).followRequests || []
      ).filter((id: any) => id.toString() !== requesterId);

      await currentUser.save();

      // Remove the follow request notification
      await Notification.deleteOne({
        recipient: currentUserId,
        sender: requesterId,
        type: "FOLLOW_REQUEST",
      });

      res.json({ message: "Follow request declined" });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Unfollow a user
router.post(
  "/:id/unfollow",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentUserId = req.userId;
      const targetUserId = req.params.id;

      if (currentUserId === targetUserId) {
        res.status(400).json({ error: "You cannot unfollow yourself" });
        return;
      }

      const targetUser = await User.findById(targetUserId);
      const currentUser = await User.findById(currentUserId);

      if (!targetUser || !currentUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      targetUser.followers = targetUser.followers?.filter(
        (id: any) => id.toString() !== currentUserId,
      );
      currentUser.following = currentUser.following?.filter(
        (id: any) => id.toString() !== targetUserId,
      );

      await targetUser.save();
      await currentUser.save();

      res.json({
        message: "Successfully unfollowed user",
        isFollowing: false,
        followersCount: targetUser.followers?.length,
      });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Get followers
router.get(
  "/:id/followers",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = await User.findById(req.params.id)
        .populate("followers", "username displayName profilePicture bio")
        .lean();

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({ followers: user.followers || [] });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

// Get following
router.get(
  "/:id/following",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = await User.findById(req.params.id)
        .populate("following", "username displayName profilePicture bio")
        .lean();

      if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      res.json({ following: user.following || [] });
    } catch (err: any) {
      res.status(500).json({ error: "Server error", details: err.message });
    }
  },
);

export default router;
