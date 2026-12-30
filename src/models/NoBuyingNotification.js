import mongoose from "mongoose";

const NoBuyingNotificationSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    commodity: { type: String, default: "no buying" },
    date: { type: String, required: true },
    updateTime: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

NoBuyingNotificationSchema.index({ date: 1, createdAt: -1 });

export default mongoose.models.NoBuyingNotification ||
  mongoose.model("NoBuyingNotification", NoBuyingNotificationSchema);
