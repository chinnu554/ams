import express from "express";
import {
  verifyParentIdentity,
  loginParent,
  requestOtp,
  verifyOtpAndBindDevice,
  protectParent,
  getWards,
  getWardAttendance,
  registerParentPushToken,
  unregisterParentPushToken,
  getParentNotifications,
  markParentNotificationsRead,
} from "../controllers/parentController.js";

const router = express.Router();

// Step 1: Verify Roll No + Registered Parent Phone + SIM check before password
router.post("/auth/verify-identity", verifyParentIdentity);

// Step 2: Parent Login (Roll No + Mobile No + Password + SIM verification)
router.route("/auth/login").get(loginParent).post(loginParent);

// OTP compatibility
router.route("/auth/request-otp").get(requestOtp).post(requestOtp);
router.route("/auth/verify-otp").get(verifyOtpAndBindDevice).post(verifyOtpAndBindDevice);

// Protected Parent Endpoints (Requires valid Parent JWT)
router.get("/wards", protectParent, getWards);
router.get("/attendance/:studentId", protectParent, getWardAttendance);

// Parent Push Token & Notification Inbox Endpoints
router.post("/notifications/register-token", protectParent, registerParentPushToken);
router.post("/notifications/unregister-token", protectParent, unregisterParentPushToken);
router.get("/notifications", protectParent, getParentNotifications);
router.patch("/notifications/read-all", protectParent, markParentNotificationsRead);
router.patch("/notifications/:id/read", protectParent, markParentNotificationsRead);

export default router;
