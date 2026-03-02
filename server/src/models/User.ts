import bcrypt from "bcryptjs";
import mongoose, { InferSchemaType, Schema } from "mongoose";

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    profileCompleted: { type: Boolean, default: false },
    username: { type: String, unique: true, sparse: true, trim: true },
    displayName: { type: String, trim: true },
    profilePicture: { type: String },
    bio: { type: String, trim: true },
    interests: [{ type: String, trim: true }],
    locationEnabled: { type: Boolean, default: false },
    followers: [{ type: Schema.Types.ObjectId, ref: "User" }],
    following: [{ type: Schema.Types.ObjectId, ref: "User" }],
    followRequests: [{ type: Schema.Types.ObjectId, ref: "User" }],
    isPrivate: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

UserSchema.methods.comparePassword = async function (password: string) {
  return bcrypt.compare(password, this.passwordHash);
};

export interface UserMethods {
  comparePassword(password: string): Promise<boolean>;
}

export type UserDocument = InferSchemaType<typeof UserSchema> &
  mongoose.Document &
  UserMethods;

export const User = mongoose.model<UserDocument>("User", UserSchema);
