import { Server as HTTPServer } from "http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { env } from "./config/env.js";
import { ChatMessage } from "./models/ChatMessage.js";
import { User } from "./models/User.js";

interface SocketUser {
  userId: string;
  username: string;
  displayName?: string;
}

interface ChatMessageData {
  eventId: string;
  message: string;
}

export function setupSocket(httpServer: HTTPServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin === "*" ? true : env.corsOrigin,
      credentials: true,
    },
  });

  // Authentication middleware for Socket.IO
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const decoded = jwt.verify(token, env.jwtSecret) as { userId: string };

      // Fetch user details
      const user = await User.findById(decoded.userId).select(
        "username displayName profilePicture",
      );

      if (!user) {
        return next(new Error("User not found"));
      }

      // Attach user data to socket
      socket.data.user = {
        userId: (user._id as any).toString(),
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
      };

      next();
    } catch (error) {
      next(new Error("Invalid authentication token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`User connected: ${socket.data.user.username} (${socket.id})`);

    // Join event chat room
    socket.on("join_event", async (eventId: string) => {
      try {
        // Leave all other rooms except the default room
        Array.from(socket.rooms).forEach((room) => {
          if (room !== socket.id) {
            socket.leave(room);
          }
        });

        // Join the new event room
        socket.join(`event:${eventId}`);
        console.log(`${socket.data.user.username} joined event ${eventId}`);

        // Load recent messages (last 50)
        const messages = await ChatMessage.find({ eventId })
          .populate("userId", "username displayName profilePicture")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean();

        // Reverse to show oldest first
        const formattedMessages = messages.reverse().map((msg: any) => ({
          id: msg._id.toString(),
          userId: msg.userId._id.toString(),
          username: msg.userId.displayName || msg.userId.username,
          profilePicture: msg.userId.profilePicture,
          message: msg.message,
          timestamp: msg.createdAt,
          isOwn: msg.userId._id.toString() === socket.data.user.userId,
        }));

        // Send message history to the user
        socket.emit("message_history", formattedMessages);

        // Notify others in the room
        socket.to(`event:${eventId}`).emit("user_joined", {
          username: socket.data.user.displayName || socket.data.user.username,
        });
      } catch (error) {
        console.error("Error joining event:", error);
        socket.emit("error", { message: "Failed to join event chat" });
      }
    });

    // Send message to event chat
    socket.on("send_message", async (data: ChatMessageData) => {
      try {
        const { eventId, message } = data;

        if (!message || !message.trim()) {
          return;
        }

        if (message.length > 500) {
          socket.emit("error", {
            message: "Message too long (max 500 characters)",
          });
          return;
        }

        // Save message to database
        const chatMessage = await ChatMessage.create({
          eventId,
          userId: socket.data.user.userId,
          message: message.trim(),
        });

        // Populate user data
        await chatMessage.populate(
          "userId",
          "username displayName profilePicture",
        );

        const formattedMessage = {
          id: (chatMessage._id as any).toString(),
          userId: socket.data.user.userId,
          username: socket.data.user.displayName || socket.data.user.username,
          profilePicture: socket.data.user.profilePicture,
          message: chatMessage.message,
          timestamp: chatMessage.createdAt,
          isOwn: false, // Will be determined by client
        };

        // Broadcast message to all users in the event room (including sender)
        io.to(`event:${eventId}`).emit("new_message", formattedMessage);

        const { Event } = await import("./models/Event.js");
        const Notification = (await import("./models/Notification.js")).default;

        const eventItem = await Event.findById(eventId);
        if (eventItem) {
          const attendees = eventItem.attendees.map((id: any) => id.toString());
          if (!attendees.includes(eventItem.createdBy.toString())) {
            attendees.push(eventItem.createdBy.toString());
          }

          const recipients = attendees.filter(
            (id: string) => id !== socket.data.user.userId,
          );

          if (recipients.length > 0) {
            const title = `New message in ${eventItem.title}`;
            const preview =
              chatMessage.message.length > 50
                ? chatMessage.message.substring(0, 50) + "..."
                : chatMessage.message;

            const docs = recipients.map((rId) => ({
              recipient: rId,
              sender: socket.data.user.userId,
              event: eventItem._id,
              type: "NEW_CHAT_MESSAGE",
              title,
              message: `${formattedMessage.username}: ${preview}`,
            }));
            await Notification.insertMany(docs);
          }
        }
      } catch (error) {
        console.error("Error sending message via socket:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    });

    // Leave event chat room
    socket.on("leave_event", (eventId: string) => {
      socket.leave(`event:${eventId}`);
      console.log(`${socket.data.user.username} left event ${eventId}`);

      socket.to(`event:${eventId}`).emit("user_left", {
        username: socket.data.user.displayName || socket.data.user.username,
      });
    });

    socket.on("disconnect", () => {
      console.log(
        `User disconnected: ${socket.data.user.username} (${socket.id})`,
      );
    });
  });

  return io;
}
