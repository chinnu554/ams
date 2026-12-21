import mongoose from "mongoose";

const notificationLogSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    attendanceSubmission: { type: mongoose.Schema.Types.ObjectId, ref: "AttendanceSubmission", required: true },
    parentPhone: { type: String, required: true },
    channel: { type: String, enum: ["fcm", "whatsapp", "in_app"], default: "in_app" },
    title: { type: String, default: "GKCE Absence Alert" },
    date: { type: String, default: "" },
    className: { type: String, default: "" },
    message: { type: String, required: true },
    status: { type: String, enum: ["pending", "sent", "failed"], default: "pending", index: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    providerMessageId: { type: String, default: "" },
    nextRetryAt: { type: Date },
  },
  { timestamps: true },
);

notificationLogSchema.index({ student: 1, createdAt: -1 });

export default mongoose.model("NotificationLog", notificationLogSchema);
