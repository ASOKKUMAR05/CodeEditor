import mongoose from "mongoose";

const versionSchema = new mongoose.Schema(
  {
    // Unique jobId makes worker redelivery safe (idempotent).
    jobId: {
      type: String,
      required: true,
      unique: true
    },
    roomId: {
      type: String,
      required: true,
      index: true
    },
    code: {
      type: String,
      default: ""
    },
    createdBy: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { versionKey: false }
);

versionSchema.index({ roomId: 1, createdAt: -1 });

const Version = mongoose.model("Version", versionSchema);

export default Version;
