import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import { connectToDatabase } from "./config/db.js";
import { assertEnv, env } from "./config/env.js";
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import eventRoutes from "./routes/events.js";
import messageRoutes from "./routes/messages.js";
import notificationRoutes from "./routes/notifications.js";
import storyRoutes from "./routes/stories.js";
import uploadRoutes from "./routes/upload.js";
import userRoutes from "./routes/users.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

assertEnv();

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin === "*" ? true : env.corsOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
app.use(rateLimit({ windowMs: 60_000, max: 100 }));

// Serve uploaded files statically
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/auth", authRoutes);
app.use("/events", chatRoutes); // Chat routes are nested under /events/:eventId/messages
app.use("/events", eventRoutes);
app.use("/upload", uploadRoutes);
app.use("/notifications", notificationRoutes);
app.use("/users", userRoutes);
app.use("/stories", storyRoutes);
app.use("/messages", messageRoutes);

export async function init() {
  await connectToDatabase(env.mongoUri);
  return app;
}

export default app;
