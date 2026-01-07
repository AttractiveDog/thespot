import mongoose, { InferSchemaType, Schema } from 'mongoose';

const EventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    coordinates: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true }
    },
    date: { type: Date, required: true },
    time: { type: String, required: true }, // Store as string for flexibility
    tags: [{ type: String, trim: true }], // Array of tags
    images: [{ type: String }], // Array of image URLs
    links: [{ type: String, trim: true }], // Array of related links
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attendees: [{ type: Schema.Types.ObjectId, ref: 'User' }], // Users who joined the event
    maxAttendees: { type: Number, default: null }, // Optional max attendees limit
    isPublic: { type: Boolean, default: true },
    status: { 
      type: String, 
      enum: ['active', 'cancelled', 'completed'], 
      default: 'active' 
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

// Update the updatedAt field before saving
EventSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export type EventDocument = InferSchemaType<typeof EventSchema> & mongoose.Document;

export const Event = mongoose.model<EventDocument>('Event', EventSchema);
