import mongoose, { Document, Schema } from "mongoose";

export interface IStory extends Document {
  user: mongoose.Types.ObjectId;
  mediaUrl: string;
  createdAt: Date;
}

const StorySchema = new Schema<IStory>({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  mediaUrl: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 86400 }, // Expire after 24h
});

export const Story = mongoose.model<IStory>("Story", StorySchema);
