import mongoose, { InferSchemaType, Schema } from 'mongoose';

const ChatMessageSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);

// Index for efficient querying of messages by event
ChatMessageSchema.index({ eventId: 1, createdAt: -1 });

export type ChatMessageDocument = InferSchemaType<typeof ChatMessageSchema> & mongoose.Document;

export const ChatMessage = mongoose.model<ChatMessageDocument>('ChatMessage', ChatMessageSchema);
