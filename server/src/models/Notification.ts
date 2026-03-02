import mongoose, { Document, Schema } from "mongoose";

export interface INotification extends Document {
  recipient: mongoose.Types.ObjectId;
  sender?: mongoose.Types.ObjectId;
  event?: mongoose.Types.ObjectId;
  type:
    | "NEW_NEARBY_EVENT"
    | "EVENT_JOINED"
    | "NEW_CHAT_MESSAGE"
    | "FOLLOW_REQUEST"
    | "FOLLOW_ACCEPTED";
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

const NotificationSchema: Schema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User" },
    event: { type: Schema.Types.ObjectId, ref: "Event" },
    type: {
      type: String,
      enum: [
        "NEW_NEARBY_EVENT",
        "EVENT_JOINED",
        "NEW_CHAT_MESSAGE",
        "FOLLOW_REQUEST",
        "FOLLOW_ACCEPTED",
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model<INotification>(
  "Notification",
  NotificationSchema,
);
