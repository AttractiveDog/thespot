import mongoose, { InferSchemaType, Schema } from "mongoose";

const DirectMessageSchema = new Schema(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    receiver: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false },
);

// Index for efficient querying of messages between two users
DirectMessageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
DirectMessageSchema.index({ receiver: 1, sender: 1, createdAt: -1 });

export type DirectMessageDocument = InferSchemaType<
  typeof DirectMessageSchema
> &
  mongoose.Document;

export const DirectMessage = mongoose.model<DirectMessageDocument>(
  "DirectMessage",
  DirectMessageSchema,
);
