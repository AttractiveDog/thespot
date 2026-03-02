import bcrypt from "bcryptjs";
import { Router } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { User } from "../models/User.js";
import { signAccessToken } from "../utils/jwt.js";

const router = Router();

router.post("/register", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password)
    return res.status(400).json({ error: "Email and password are required" });
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ error: "Email already in use" });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ email, passwordHash });
  const token = signAccessToken(user.id);
  return res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      profileCompleted: user.profileCompleted,
      username: user.username,
      displayName: user.displayName,
      profilePicture: user.profilePicture,
      bio: user.bio,
      interests: user.interests,
      locationEnabled: user.locationEnabled,
      isPrivate: user.isPrivate,
    },
  });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password)
    return res.status(400).json({ error: "Email and password are required" });
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const valid = await user.comparePassword(password);
  if (!valid) return res.status(401).json({ error: "Invalid credentials" });
  const token = signAccessToken(user.id);
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      profileCompleted: user.profileCompleted,
      username: user.username,
      displayName: user.displayName,
      profilePicture: user.profilePicture,
      bio: user.bio,
      interests: user.interests,
      locationEnabled: user.locationEnabled,
      isPrivate: user.isPrivate,
    },
  });
});

router.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json({
    user: {
      id: user.id,
      email: user.email,
      profileCompleted: user.profileCompleted,
      username: user.username,
      displayName: user.displayName,
      profilePicture: user.profilePicture,
      bio: user.bio,
      interests: user.interests,
      locationEnabled: user.locationEnabled,
      isPrivate: user.isPrivate,
    },
  });
});

router.post(
  "/profile-setup",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    console.log("Raw request headers:", req.headers);
    console.log("Content-Type:", req.get("Content-Type"));
    console.log("Raw request body:", req.body);
    console.log("Request body type:", typeof req.body);

    const {
      username,
      displayName,
      bio,
      interests,
      profilePicture,
      locationEnabled,
    } = req.body ?? {};

    console.log("Profile setup request body:", req.body);
    console.log(
      "Username:",
      JSON.stringify(username),
      "DisplayName:",
      JSON.stringify(displayName),
    );
    console.log(
      "Username type:",
      typeof username,
      "DisplayName type:",
      typeof displayName,
    );
    console.log(
      "Username trimmed:",
      JSON.stringify(username?.trim()),
      "DisplayName trimmed:",
      JSON.stringify(displayName?.trim()),
    );

    const trimmedUsername = username?.trim();
    const trimmedDisplayName = displayName?.trim();

    console.log(
      "Trimmed values - Username:",
      JSON.stringify(trimmedUsername),
      "DisplayName:",
      JSON.stringify(trimmedDisplayName),
    );
    console.log(
      "Validation check - Username valid:",
      !!trimmedUsername,
      "DisplayName valid:",
      !!trimmedDisplayName,
    );

    if (!trimmedUsername || !trimmedDisplayName) {
      console.log("Validation failed - empty values after trim");
      return res
        .status(400)
        .json({ error: "Username and display name are required" });
    }

    // Check if username is already taken
    const existingUser = await User.findOne({
      username: trimmedUsername,
      _id: { $ne: req.userId },
    });
    if (existingUser) {
      return res.status(409).json({ error: "Username is already taken" });
    }

    try {
      const user = await User.findByIdAndUpdate(
        req.userId,
        {
          username: trimmedUsername,
          displayName: trimmedDisplayName,
          bio: bio?.trim() || null,
          interests: Array.isArray(interests)
            ? interests.filter((i) => i?.trim())
            : [],
          profilePicture: profilePicture || null,
          locationEnabled: Boolean(locationEnabled),
          profileCompleted: true,
          isPrivate:
            req.body.isPrivate !== undefined
              ? Boolean(req.body.isPrivate)
              : undefined,
        },
        { new: true },
      );

      if (!user) return res.status(404).json({ error: "User not found" });

      return res.json({
        user: {
          id: user.id,
          email: user.email,
          profileCompleted: user.profileCompleted,
          username: user.username,
          displayName: user.displayName,
          profilePicture: user.profilePicture,
          bio: user.bio,
          interests: user.interests,
          locationEnabled: user.locationEnabled,
          isPrivate: user.isPrivate,
        },
      });
    } catch (error: any) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "Username is already taken" });
      }
      return res.status(500).json({ error: "Failed to update profile" });
    }
  },
);

export default router;
