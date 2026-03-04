import { Router } from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Configure multer for profile picture uploads
const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../../uploads/profile-pictures"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "profile-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const profileUpload = multer({
  storage: profileStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG and WebP are allowed."));
    }
  },
});

// Configure multer for event image uploads
const eventStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../../uploads/event-images"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "event-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const eventUpload = multer({
  storage: eventStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max per image
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG and WebP are allowed."));
    }
  },
});

router.post(
  "/profile-picture",
  requireAuth,
  profileUpload.single("image"),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Return the file URL
      const fileUrl = `/uploads/profile-pictures/${req.file.filename}`;

      return res.json({
        url: fileUrl,
        filename: req.file.filename,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      return res
        .status(500)
        .json({ error: error.message || "Failed to upload file" });
    }
  },
);

router.post(
  "/event-images",
  requireAuth,
  eventUpload.array("images", 5),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        return res.status(400).json({ error: "No files uploaded" });
      }

      // Return URLs for all uploaded images
      const imageUrls = (req.files as Express.Multer.File[]).map(
        (file) => `/uploads/event-images/${file.filename}`,
      );

      return res.json({
        urls: imageUrls,
        count: (req.files as Express.Multer.File[]).length,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      return res
        .status(500)
        .json({ error: error.message || "Failed to upload files" });
    }
  },
);

router.post(
  "/story-image",
  requireAuth,
  eventUpload.single("image"),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Return the file URL
      const fileUrl = `/uploads/event-images/${req.file.filename}`;

      return res.json({
        url: fileUrl,
        filename: req.file.filename,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      return res
        .status(500)
        .json({ error: error.message || "Failed to upload file" });
    }
  },
);

export default router;
