import mongoose from "mongoose";
import NotificationLog from "../models/NotificationLog.js";
import Student from "../models/Student.js";
import { env } from "../config/env.js";
import { sendWhatsAppMessage } from "./whatsappService.js";
import { sendFcmMulticast } from "./fcmService.js";

const nextRetry = () => new Date(Date.now() + 5 * 60 * 1000);

/**
 * Generates trilingual absence notice in English, Telugu, and Tamil
 */
export const buildTrilingualAbsenceMessage = ({ studentName, rollNo, className, date }) => {
  return [
    `🏛️ *Gokula Krishna College of Engineering (GKCE)*`,
    `📢 *Student Absence Alert / గైర్హాజరు సమాచారం / வருகை தராத அறிவிப்பு*`,
    ``,
    `🇬🇧 *English:*`,
    `Dear Parent, your ward *${studentName}* (Roll: ${rollNo}, Class: ${className}) was *ABSENT* on *${date}*. Please ensure regular attendance.`,
    ``,
    `🇮🇳 *తెలుగు (Telugu):*`,
    `గౌరవనీయులైన తల్లిదండ్రులకు, మీ బిడ్డ *${studentName}* (${rollNo}) తేదీ *${date}* న కాలేజీకి రాలేదు (గైర్హాజరు). దయచేసి క్రమం తప్పకుండా కాలేజీకి పంపగలరు.`,
    ``,
    `🇮🇳 *தமிழ் (Tamil):*`,
    `அன்பான பெற்றோரே, உங்கள் பிள்ளை *${studentName}* (${rollNo}) *${date}* அன்று கல்லூரிக்கு வரவில்லை (வருகை தரவில்லை). தயவுசெய்து வழக்கமான வருகையை உறுதிப்படுத்தவும்.`,
    ``,
    `📞 GKCE Helpline: +91 86232 43126 | Parent Portal: https://gkce-ams-parent.loca.lt`,
  ].join("\n");
};

export const createAndSendAbsenceNotifications = async ({
  absentees,
  submission,
  date,
  recordedBy = "Class In-charge",
}) => {
  const hasWhatsApp = Boolean(env.META_WHATSAPP_TOKEN && env.META_PHONE_NUMBER_ID);
  const results = [];

  for (const student of absentees) {
    const className = student.className || submission.className || "Class";
    const title = `Absence Alert • ${student.name}`;
    const shortBody = `${student.name} (${student.rollNo}, ${className}) was marked ABSENT on ${date}.`;
    const trilingualMessage = buildTrilingualAbsenceMessage({
      studentName: student.name,
      rollNo: student.rollNo,
      className,
      date,
    });

    // 1. Dispatch System Push Notification + Offline Sync Data via FCM
    try {
      const fcmTokens = Array.isArray(student.parentFcmTokens)
        ? student.parentFcmTokens.filter(Boolean)
        : [];

      const appLog = await NotificationLog.create({
        student: student._id,
        attendanceSubmission: submission._id,
        parentPhone: student.parentPhone,
        channel: fcmTokens.length > 0 ? "fcm" : "in_app",
        title,
        date,
        className,
        message: shortBody,
        status: fcmTokens.length > 0 ? "pending" : "sent",
        attempts: fcmTokens.length > 0 ? 0 : 1,
      });

      if (fcmTokens.length > 0) {
        const pushResult = await sendFcmMulticast({
          tokens: fcmTokens,
          title,
          body: shortBody,
          data: {
            type: "ATTENDANCE_SYNC",
            status: "A",
            notificationId: String(appLog._id),
            studentId: String(student._id),
            rollNo: student.rollNo,
            studentName: student.name,
            className,
            date,
            month: String(submission.month || ""),
            year: String(submission.year || ""),
            recordedBy,
          },
        });

        if (pushResult.invalidTokens.length > 0) {
          await Student.updateOne(
            { _id: student._id },
            { $pull: { parentFcmTokens: { $in: pushResult.invalidTokens } } },
          );
        }

        if (!pushResult.configured) {
          appLog.channel = "in_app";
          appLog.status = "sent";
          appLog.attempts = 1;
        } else if (pushResult.successCount > 0) {
          appLog.status = "sent";
          appLog.attempts = 1;
          appLog.providerMessageId = pushResult.messageId || "";
        } else {
          appLog.status = "failed";
          appLog.attempts = 1;
          appLog.lastError = pushResult.error || "FCM delivery failed";
        }
        await appLog.save();
      }

      results.push(appLog);
    } catch (err) {
      console.warn(`Could not create/send parent app notification for ${student.name}:`, err.message);
    }

    // 2. Optional Meta WhatsApp Business API delivery
    if (hasWhatsApp) {
      try {
        const waLog = await NotificationLog.create({
          student: student._id,
          attendanceSubmission: submission._id,
          parentPhone: student.parentPhone,
          channel: "whatsapp",
          title,
          date,
          className,
          message: trilingualMessage,
        });

        results.push(await sendNotificationLog(waLog));
      } catch (err) {
        console.warn(`Could not create WhatsApp notification log for ${student.name}:`, err.message);
      }
    }
  }

  return results;
};

/**
 * Sends silent high-priority FCM data payloads to Present students' parents
 * so their offline 1-month mobile cache updates automatically without system alerts.
 */
export const sendPresentAttendanceSync = async ({
  presentStudents = [],
  submission,
  date,
  recordedBy = "Class In-charge",
}) => {
  let sentCount = 0;

  for (const student of presentStudents) {
    const fcmTokens = Array.isArray(student.parentFcmTokens)
      ? student.parentFcmTokens.filter(Boolean)
      : [];
    if (fcmTokens.length === 0) continue;

    const className = student.className || submission.className || "Class";
    try {
      const pushResult = await sendFcmMulticast({
        tokens: fcmTokens,
        silent: true,
        data: {
          type: "ATTENDANCE_SYNC",
          status: "P",
          studentId: String(student._id),
          rollNo: student.rollNo,
          studentName: student.name,
          className,
          date,
          month: String(submission.month || ""),
          year: String(submission.year || ""),
          recordedBy,
        },
      });

      if (pushResult.invalidTokens.length > 0) {
        await Student.updateOne(
          { _id: student._id },
          { $pull: { parentFcmTokens: { $in: pushResult.invalidTokens } } },
        );
      }

      if (pushResult.successCount > 0) {
        sentCount++;
      }
    } catch (err) {
      console.warn(`Could not send silent FCM sync for ${student.name}:`, err.message);
    }
  }

  return sentCount;
};

export const sendNotificationLog = async (log) => {
  try {
    const providerMessageId = await sendWhatsAppMessage({
      to: log.parentPhone,
      message: log.message,
    });

    log.status = "sent";
    log.providerMessageId = providerMessageId;
    log.attempts += 1;
    log.lastError = "";
  } catch (error) {
    log.status = "failed";
    log.attempts += 1;
    log.lastError = error.message;
    log.nextRetryAt = log.attempts < env.NOTIFICATION_RETRY_LIMIT ? nextRetry() : undefined;
  }

  try {
    await log.save();
  } catch (err) {
    console.warn("Failed to update notification log in database:", err.message);
  }
  return log;
};

export const retryPendingNotifications = async () => {
  // Only attempt if WhatsApp credentials are provided and MongoDB is connected
  if (!env.META_WHATSAPP_TOKEN || !env.META_PHONE_NUMBER_ID) {
    return 0;
  }

  if (mongoose.connection.readyState !== 1) {
    return 0;
  }

  try {
    const logs = await NotificationLog.find({
      channel: "whatsapp",
      status: "failed",
      attempts: { $lt: env.NOTIFICATION_RETRY_LIMIT },
      $or: [{ nextRetryAt: { $lte: new Date() } }, { nextRetryAt: { $exists: false } }],
    }).limit(25);

    for (const log of logs) {
      await sendNotificationLog(log);
    }

    return logs.length;
  } catch (err) {
    console.warn("Notification retry skipped due to DB connectivity:", err.message);
    return 0;
  }
};
