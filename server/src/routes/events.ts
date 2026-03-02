import { Router } from "express";
import { AuthenticatedRequest, requireAuth } from "../middleware/auth.js";
import { Event } from "../models/Event.js";

const router = Router();

// Create a new event
router.post("/", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      title,
      description,
      location,
      coordinates,
      date,
      time,
      tags,
      images,
      links,
      maxAttendees,
      isPublic,
    } = req.body;

    // Validate required fields
    if (!title || !description || !location || !date || !time) {
      return res.status(400).json({
        error: "Title, description, location, date, and time are required",
      });
    }

    // Validate coordinates if provided
    if (coordinates && (!coordinates.latitude || !coordinates.longitude)) {
      return res.status(400).json({
        error: "Invalid coordinates provided",
      });
    }

    // Parse tags if provided as comma-separated string
    let parsedTags = [];
    if (tags) {
      if (typeof tags === "string") {
        parsedTags = tags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0);
      } else if (Array.isArray(tags)) {
        parsedTags = tags.filter((tag) => tag && tag.trim().length > 0);
      }
    }

    // Validate images if provided
    const parsedImages = Array.isArray(images)
      ? images.filter((img) => typeof img === "string" && img.trim().length > 0)
      : [];

    // Validate links if provided
    const parsedLinks = Array.isArray(links)
      ? links.filter(
          (link) => typeof link === "string" && link.trim().length > 0,
        )
      : [];

    // Create the event
    const event = await Event.create({
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      coordinates: coordinates || null,
      date: new Date(date),
      time: time.trim(),
      tags: parsedTags,
      images: parsedImages,
      links: parsedLinks,
      createdBy: req.userId,
      maxAttendees: maxAttendees || null,
      isPublic: isPublic !== false, // Default to true
    });

    // Populate the createdBy field
    await event.populate("createdBy", "username displayName profilePicture");

    // NOTIFY ALL OTHER USERS about the new event
    try {
      const { User } = await import("../models/User.js");
      const Notification = (await import("../models/Notification.js")).default;
      const otherUsers = await User.find({ _id: { $ne: req.userId } }, "_id");
      const notificationDocs = otherUsers.map((user) => ({
        recipient: user._id,
        sender: req.userId,
        event: event._id,
        type: "NEW_NEARBY_EVENT",
        title: "New Event Nearby",
        message: `A new event "${event.title}" was just posted!`,
      }));
      if (notificationDocs.length > 0) {
        await Notification.insertMany(notificationDocs);
      }
    } catch (notifErr) {
      console.error("Error sending new event notifications:", notifErr);
    }

    return res.status(201).json({
      message: "Event created successfully",
      event: {
        id: event._id,
        title: event.title,
        description: event.description,
        location: event.location,
        date: event.date,
        time: event.time,
        tags: event.tags,
        images: event.images,
        links: event.links,
        createdBy: event.createdBy,
        attendees: event.attendees,
        maxAttendees: event.maxAttendees,
        isPublic: event.isPublic,
        status: event.status,
        createdAt: event.createdAt,
      },
    });
  } catch (error: any) {
    console.error("Error creating event:", error);
    return res.status(500).json({
      error: "Failed to create event",
      details: error.message,
    });
  }
});

// Get all public events
router.get("/", async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      tags,
      search,
      latitude,
      longitude,
      radius,
    } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    // Build query
    const query: any = { isPublic: true, status: "active" };

    // Filter by tags if provided
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      query.tags = { $in: tagArray };
    }

    // Search in title and description
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    let events;

    // If location and radius are provided, filter by distance
    if (latitude && longitude && radius) {
      const lat = parseFloat(latitude as string);
      const lng = parseFloat(longitude as string);
      const radiusInKm = parseFloat(radius as string);

      // Find all events matching the query
      const allEvents = await Event.find(query)
        .populate("createdBy", "username displayName profilePicture")
        .sort({ createdAt: -1 });

      // Calculate distance and filter
      events = allEvents
        .map((event: any) => {
          if (
            !event.coordinates ||
            !event.coordinates.latitude ||
            !event.coordinates.longitude
          ) {
            return null;
          }

          // Calculate distance using Haversine formula
          const distance = calculateDistance(
            lat,
            lng,
            event.coordinates.latitude,
            event.coordinates.longitude,
          );

          const eventObj = event.toObject();
          return {
            ...eventObj,
            id: eventObj._id.toString(),
            distance: parseFloat(distance.toFixed(2)),
          };
        })
        .filter((event: any) => event && event.distance <= radiusInKm)
        .sort((a: any, b: any) => a.distance - b.distance)
        .slice(skip, skip + Number(limit));
    } else {
      const rawEvents = await Event.find(query)
        .populate("createdBy", "username displayName profilePicture")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit));

      // Transform _id to id for consistency
      events = rawEvents.map((event: any) => {
        const eventObj = event.toObject();
        return {
          ...eventObj,
          id: eventObj._id.toString(),
        };
      });
    }

    const total = Array.isArray(events)
      ? events.length
      : await Event.countDocuments(query);

    return res.json({
      events,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error: any) {
    console.error("Error fetching events:", error);
    return res.status(500).json({
      error: "Failed to fetch events",
      details: error.message,
    });
  }
});

// Helper function to calculate distance between two coordinates using Haversine formula
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return distance;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

// Get a specific event by ID
router.get("/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("createdBy", "username displayName profilePicture")
      .populate("attendees", "username displayName profilePicture");

    if (!event) {
      return res.status(404).json({ error: "Event not found" });
    }

    const eventObj = event.toObject();
    return res.json({
      event: {
        ...eventObj,
        id: (eventObj as any)._id.toString(),
      },
    });
  } catch (error: any) {
    console.error("Error fetching event:", error);
    return res.status(500).json({
      error: "Failed to fetch event",
      details: error.message,
    });
  }
});

// Join an event
router.post(
  "/:id/join",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const event = await Event.findById(req.params.id);

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      if (event.status !== "active") {
        return res.status(400).json({ error: "Event is not active" });
      }

      // Check if user is already attending
      if ((event.attendees as any[]).includes(req.userId)) {
        return res
          .status(400)
          .json({ error: "You are already attending this event" });
      }

      // Check max attendees limit
      if (event.maxAttendees && event.attendees.length >= event.maxAttendees) {
        return res.status(400).json({ error: "Event is at maximum capacity" });
      }

      // Add user to attendees
      (event.attendees as any[]).push(req.userId);
      await event.save();

      // NOTIFY THE CREATOR that someone joined
      if (event.createdBy.toString() !== req.userId) {
        try {
          const Notification = (await import("../models/Notification.js"))
            .default;
          await Notification.create({
            recipient: event.createdBy,
            sender: req.userId,
            event: event._id,
            type: "EVENT_JOINED",
            title: "Someone joined your event",
            message: `A new user just joined your event "${event.title}".`,
          });
        } catch (notifErr) {
          console.error("Error creating EVENT_JOINED notification:", notifErr);
        }
      }

      return res.json({
        message: "Successfully joined event",
        attendeesCount: event.attendees.length,
      });
    } catch (error: any) {
      console.error("Error joining event:", error);
      return res.status(500).json({
        error: "Failed to join event",
        details: error.message,
      });
    }
  },
);

// Leave an event
router.post(
  "/:id/leave",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const event = await Event.findById(req.params.id);

      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Remove user from attendees
      event.attendees = event.attendees.filter(
        (attendeeId: any) => attendeeId.toString() !== req.userId,
      );
      await event.save();

      return res.json({
        message: "Successfully left event",
        attendeesCount: event.attendees.length,
      });
    } catch (error: any) {
      console.error("Error leaving event:", error);
      return res.status(500).json({
        error: "Failed to leave event",
        details: error.message,
      });
    }
  },
);

// Get user's created events
router.get(
  "/user/created",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const rawEvents = await Event.find({ createdBy: req.userId })
        .populate("attendees", "username displayName profilePicture")
        .sort({ createdAt: -1 });

      const events = rawEvents.map((event: any) => {
        const eventObj = event.toObject();
        return {
          ...eventObj,
          id: eventObj._id.toString(),
        };
      });

      return res.json({ events });
    } catch (error: any) {
      console.error("Error fetching user events:", error);
      return res.status(500).json({
        error: "Failed to fetch user events",
        details: error.message,
      });
    }
  },
);

// Get public events created by a specific user (for visitor profiles)
router.get(
  "/by-user/:userId",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const rawEvents = await Event.find({
        createdBy: req.params.userId,
        isPublic: true,
        status: "active",
      })
        .populate("createdBy", "username displayName profilePicture")
        .sort({ createdAt: -1 });

      const events = rawEvents.map((event: any) => {
        const eventObj = event.toObject();
        return { ...eventObj, id: eventObj._id.toString() };
      });

      return res.json({ events });
    } catch (error: any) {
      console.error("Error fetching user events:", error);
      return res
        .status(500)
        .json({ error: "Failed to fetch events", details: error.message });
    }
  },
);

// Get user's joined events
router.get(
  "/user/attending",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const rawEvents = await Event.find({
        attendees: req.userId,
        status: "active",
      })
        .populate("createdBy", "username displayName profilePicture")
        .sort({ date: 1 });

      const events = rawEvents.map((event: any) => {
        const eventObj = event.toObject();
        return {
          ...eventObj,
          id: eventObj._id.toString(),
        };
      });

      return res.json({ events });
    } catch (error: any) {
      console.error("Error fetching attending events:", error);
      return res.status(500).json({
        error: "Failed to fetch attending events",
        details: error.message,
      });
    }
  },
);

// Update an event
router.put("/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: "Event not found" });
    }

    if (event.createdBy.toString() !== req.userId) {
      return res
        .status(403)
        .json({ error: "Not authorized to update this event" });
    }

    const {
      title,
      description,
      location,
      coordinates,
      date,
      time,
      tags,
      images,
      links,
      maxAttendees,
      isPublic,
      status,
    } = req.body;

    // Validate coordinates if provided
    if (coordinates && (!coordinates.latitude || !coordinates.longitude)) {
      return res.status(400).json({ error: "Invalid coordinates provided" });
    }

    // Parse tags if provided
    let parsedTags = event.tags;
    if (tags !== undefined) {
      if (typeof tags === "string") {
        parsedTags = tags
          .split(",")
          .map((tag) => tag.trim())
          .filter((tag) => tag.length > 0);
      } else if (Array.isArray(tags)) {
        parsedTags = tags.filter((tag) => tag && tag.trim().length > 0);
      } else {
        parsedTags = [];
      }
    }

    // Assign updates
    if (title) event.title = title.trim();
    if (description) event.description = description.trim();
    if (location) event.location = location.trim();
    if (coordinates !== undefined) event.coordinates = coordinates || null;
    if (date) event.date = new Date(date);
    if (time) event.time = time.trim();
    if (tags !== undefined) event.tags = parsedTags;
    if (images !== undefined)
      event.images = Array.isArray(images)
        ? images.filter(
            (img) => typeof img === "string" && img.trim().length > 0,
          )
        : [];
    if (links !== undefined)
      event.links = Array.isArray(links)
        ? links.filter(
            (link) => typeof link === "string" && link.trim().length > 0,
          )
        : [];
    if (maxAttendees !== undefined) event.maxAttendees = maxAttendees || null;
    if (isPublic !== undefined) event.isPublic = isPublic;
    if (status !== undefined) event.status = status;

    await event.save();
    return res.json({ message: "Event updated successfully", event });
  } catch (error: any) {
    console.error("Error updating event:", error);
    return res
      .status(500)
      .json({ error: "Failed to update event", details: error.message });
  }
});

// Delete an event
router.delete("/:id", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: "Event not found" });
    }

    if (event.createdBy.toString() !== req.userId) {
      return res
        .status(403)
        .json({ error: "Not authorized to delete this event" });
    }

    await event.deleteOne();
    return res.json({ message: "Event deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting event:", error);
    return res
      .status(500)
      .json({ error: "Failed to delete event", details: error.message });
  }
});

export default router;
