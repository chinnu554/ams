import crypto from "crypto";
import jwt from "jsonwebtoken";
import Student from "../models/Student.js";
import AttendanceSubmission from "../models/AttendanceSubmission.js";
import NotificationLog from "../models/NotificationLog.js";
import Teacher from "../models/Teacher.js";
import Hod from "../models/Hod.js";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const cleanPhoneNumber = (phone = "") => String(phone).replace(/[^0-9+]/g, "").trim();
const lastTenDigits = (phone = "") => cleanPhoneNumber(phone).replace(/\D/g, "").slice(-10);
const escapeRegex = (val = "") => String(val).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Step 1: Verify Roll No exists and Parent Mobile Number matches that Roll No.
 */
const resolveVerifiedRollAndPhone = async ({ rollNo, phone }) => {
  const trimmedRoll = String(rollNo || "").trim();
  const phoneDigits = lastTenDigits(phone);

  if (!trimmedRoll) {
    const error = new Error("Student Roll Number is required");
    error.statusCode = 400;
    error.errorCode = "ROLL_REQUIRED";
    throw error;
  }

  if (phoneDigits.length !== 10) {
    const error = new Error("Valid 10-digit parent mobile number is required");
    error.statusCode = 400;
    error.errorCode = "INVALID_PHONE";
    throw error;
  }

  const student = await Student.findOne({
    rollNo: new RegExp(`^${escapeRegex(trimmedRoll)}$`, "i"),
    isActive: true,
  });

  if (!student) {
    const error = new Error(`No student record found with Roll Number "${trimmedRoll}".`);
    error.statusCode = 404;
    error.errorCode = "STUDENT_NOT_FOUND";
    throw error;
  }

  const studentPhoneDigits = lastTenDigits(student.parentPhone);
  if (!studentPhoneDigits || studentPhoneDigits !== phoneDigits) {
    const error = new Error(
      "Roll Number and registered parent mobile number do not match college records.",
    );
    error.statusCode = 403;
    error.errorCode = "ROLL_PHONE_MISMATCH";
    throw error;
  }

  const siblings = await Student.find({
    parentPhone: new RegExp(`${escapeRegex(phoneDigits)}$`),
    isActive: true,
  }).sort({ rollNo: 1 });

  const students = siblings.some((s) => String(s._id) === String(student._id))
    ? siblings
    : [student];

  return { primaryStudent: student, students, phoneDigits, cleanPhone: cleanPhoneNumber(phone) };
};

/**
 * Verifies SIM presence and phone number match (when native SIM check is provided).
 */
const enforceSimSecurity = ({ phoneDigits, simCheck }) => {
  if (!simCheck || typeof simCheck !== "object") {
    return;
  }

  if (simCheck.permissionDenied) {
    const error = new Error(
      "Phone state permission is required to verify that your registered SIM card is present in this device.",
    );
    error.statusCode = 403;
    error.errorCode = "SIM_PERMISSION_REQUIRED";
    throw error;
  }

  if (simCheck.supported) {
    if (!simCheck.hasSimCard) {
      const error = new Error(
        "No active SIM card detected in this mobile device. Please sign in using the parent's phone with the registered SIM.",
      );
      error.statusCode = 403;
      error.errorCode = "NO_SIM_CARD";
      throw error;
    }

    const readableSimDigits = (Array.isArray(simCheck.simNumbers) ? simCheck.simNumbers : [])
      .map((n) => lastTenDigits(n))
      .filter((d) => d.length === 10);

    if (readableSimDigits.length > 0 && !readableSimDigits.includes(phoneDigits)) {
      const error = new Error(
        "The registered parent mobile number is not present on any SIM card in this phone.",
      );
      error.statusCode = 403;
      error.errorCode = "SIM_NUMBER_MISMATCH";
      throw error;
    }
  }
};

/**
 * 0. Step-1 Pre-Login Check: Verify Roll No + Parent Phone + SIM before Password
 * POST /api/parent/auth/verify-identity
 */
export const verifyParentIdentity = asyncHandler(async (req, res) => {
  const rollNo = req.body?.username || req.body?.rollNo || "";
  const phone = req.body?.phone || "";
  const simCheck = req.body?.simCheck || null;

  const { primaryStudent, phoneDigits } = await resolveVerifiedRollAndPhone({
    rollNo,
    phone,
  });

  enforceSimSecurity({ phoneDigits, simCheck });

  const readableSimDigits = (Array.isArray(simCheck?.simNumbers) ? simCheck.simNumbers : [])
    .map((n) => lastTenDigits(n))
    .filter((d) => d.length === 10);

  res.json({
    success: true,
    verified: true,
    student: {
      id: primaryStudent._id,
      name: primaryStudent.name,
      rollNo: primaryStudent.rollNo,
      className: primaryStudent.className,
    },
    simStatus: {
      checked: Boolean(simCheck?.supported),
      numberMatchedOnSim:
        Boolean(simCheck?.supported) && readableSimDigits.includes(phoneDigits),
      hasSimCard: Boolean(simCheck?.hasSimCard),
    },
  });
});

/**
 * 1. Parent Login:
 *    1) Verify Roll No & Parent Number match
 *    2) Verify Password
 *    3) Verify SIM presence/number on mobile
 * POST /api/parent/auth/login
 */
export const loginParent = asyncHandler(async (req, res) => {
  const rollNo = (req.body?.username || req.body?.rollNo || req.query?.username || "").trim();
  const phone = (req.body?.phone || req.query?.phone || "").trim();
  const password = (req.body?.password || req.query?.password || "").trim();
  const simCheck = req.body?.simCheck || null;

  if (!rollNo || !phone || !password) {
    if (req.method === "GET") {
      return res.json({
        success: true,
        service: "GKCE AMS Parent Authentication API",
        status: "ONLINE",
        endpoint: "/api/parent/auth/login",
      });
    }
    const error = new Error("Roll Number, registered mobile number, and password are required");
    error.statusCode = 400;
    throw error;
  }

  // Step 1: Verify Roll No & Parent Phone match BEFORE checking password
  const { primaryStudent, students, phoneDigits, cleanPhone } = await resolveVerifiedRollAndPhone({
    rollNo,
    phone,
  });

  // Step 2: Verify Password strictly against stored parentPassword
  const expectedPassword = primaryStudent.parentPassword || "Parent@123";
  if (password !== expectedPassword) {
    const error = new Error("Incorrect password. Please verify and try again.");
    error.statusCode = 401;
    error.errorCode = "INVALID_PASSWORD";
    throw error;
  }

  // Step 3: Verify SIM presence/number on mobile
  enforceSimSecurity({ phoneDigits, simCheck });

  const readableSimDigits = (Array.isArray(simCheck?.simNumbers) ? simCheck.simNumbers : [])
    .map((n) => lastTenDigits(n))
    .filter((d) => d.length === 10);
  const simVerifiedNow =
    Boolean(simCheck?.supported) &&
    Boolean(simCheck?.hasSimCard) &&
    (readableSimDigits.length === 0 || readableSimDigits.includes(phoneDigits));

  if (simVerifiedNow) {
    await Student.updateMany(
      { _id: { $in: students.map((s) => s._id) } },
      { $set: { parentSimVerified: true } },
    );
  }

  // Generate 30-day JWT token
  const token = jwt.sign(
    {
      role: "parent",
      phone: cleanPhone || primaryStudent.parentPhone,
      studentIds: students.map((s) => String(s._id)),
    },
    env.JWT_SECRET,
    { expiresIn: "30d" },
  );

  res.json({
    success: true,
    token,
    parent: {
      username: primaryStudent.rollNo,
      phone: cleanPhone || primaryStudent.parentPhone,
      simVerified: simVerifiedNow || Boolean(primaryStudent.parentSimVerified),
    },
    wards: students.map((s) => ({
      id: s._id,
      name: s.name,
      rollNo: s.rollNo,
      className: s.className,
    })),
  });
});

/**
 * 2. Request OTP for Parent Login (Fallback / Secondary Verification)
 * POST /api/parent/auth/request-otp
 */
export const requestOtp = asyncHandler(async (req, res) => {
  const rollNo = req.body?.username || req.body?.rollNo || "";
  const phone = req.body?.phone || req.query?.phone;

  if (!phone) {
    const error = new Error("Mobile number is required");
    error.statusCode = 400;
    throw error;
  }

  const cleanPhone = cleanPhoneNumber(phone);
  const phoneDigits = lastTenDigits(cleanPhone);
  let students;
  if (rollNo) {
    const verified = await resolveVerifiedRollAndPhone({ rollNo, phone });
    students = verified.students;
  } else {
    students = await Student.find({
      parentPhone: new RegExp(`${escapeRegex(phoneDigits)}$`),
      isActive: true,
    });
  }

  if (!students.length) {
    const error = new Error("This mobile number is not registered as a parent in GKCE college records.");
    error.statusCode = 404;
    throw error;
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const expires = new Date(Date.now() + 5 * 60 * 1000);

  await Student.updateMany(
    { _id: { $in: students.map((s) => s._id) } },
    { $set: { parentOtp: otp, parentOtpExpires: expires } },
  );

  if (env.NODE_ENV !== "production") {
    console.log(`[Parent OTP] Phone: ${cleanPhone} | OTP: ${otp}`);
  }

  res.json({
    success: true,
    message: "Verification code generated for your registered mobile number",
    registeredWardsCount: students.length,
    wardsPreview: students.map((s) => ({ name: s.name, rollNo: s.rollNo, className: s.className })),
  });
});

/**
 * 3. Verify OTP & Sign In
 * POST /api/parent/auth/verify-otp
 */
export const verifyOtpAndBindDevice = asyncHandler(async (req, res) => {
  const rollNo = req.body?.username || req.body?.rollNo || "";
  const phone = req.body?.phone || req.query?.phone;
  const otp = String(req.body?.otp || req.query?.otp || "").trim();
  const simCheck = req.body?.simCheck || null;

  if (!phone || !otp) {
    const error = new Error("Phone number and OTP are required");
    error.statusCode = 400;
    throw error;
  }

  const cleanPhone = cleanPhoneNumber(phone);
  const phoneDigits = lastTenDigits(cleanPhone);

  let students;
  if (rollNo) {
    const verified = await resolveVerifiedRollAndPhone({ rollNo, phone });
    students = verified.students;
  } else {
    students = await Student.find({
      parentPhone: new RegExp(`${escapeRegex(phoneDigits)}$`),
      isActive: true,
    });
  }

  if (!students.length) {
    const error = new Error("No student records found for this phone number");
    error.statusCode = 404;
    throw error;
  }

  const primaryStudent = students[0];
  const isNotExpired =
    primaryStudent.parentOtpExpires && new Date(primaryStudent.parentOtpExpires) > new Date();
  const isStoredOtpValid =
    Boolean(primaryStudent.parentOtp) && isNotExpired && primaryStudent.parentOtp === otp;

  if (!isStoredOtpValid) {
    const error = new Error("Invalid or expired OTP. Please try again.");
    error.statusCode = 400;
    throw error;
  }

  enforceSimSecurity({ phoneDigits, simCheck });

  await Student.updateMany(
    { _id: { $in: students.map((s) => s._id) } },
    {
      $set: {
        parentOtp: null,
        parentOtpExpires: null,
      },
    },
  );

  const token = jwt.sign(
    {
      role: "parent",
      phone: cleanPhone,
      studentIds: students.map((s) => String(s._id)),
    },
    env.JWT_SECRET,
    { expiresIn: "30d" },
  );

  res.json({
    success: true,
    token,
    parent: {
      phone: cleanPhone,
    },
    wards: students.map((s) => ({
      id: s._id,
      name: s.name,
      rollNo: s.rollNo,
      className: s.className,
    })),
  });
});

/**
 * 4. Parent Auth Middleware
 */
export const protectParent = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || "";
  let token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token && req.query?.token) {
    token = req.query.token;
  }

  if (!token) {
    const error = new Error("Parent authorization token is required");
    error.statusCode = 401;
    throw error;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (decoded.role !== "parent" || !decoded.phone) {
      const error = new Error("Invalid parent session");
      error.statusCode = 403;
      throw error;
    }

    req.parent = decoded;
    next();
  } catch (err) {
    const error = new Error(err.message || "Invalid or expired parent session");
    error.statusCode = err.statusCode || 401;
    if (err.errorCode) error.errorCode = err.errorCode;
    next(error);
  }
});

/**
 * 5. List Wards for Authenticated Parent
 * GET /api/parent/wards
 */
export const getWards = asyncHandler(async (req, res) => {
  const phoneDigits = cleanPhoneNumber(req.parent.phone).slice(-10);
  const students = await Student.find({
    parentPhone: new RegExp(phoneDigits + "$"),
    isActive: true,
  }).sort({ name: 1 });

  res.json({
    success: true,
    wards: students.map((s) => ({
      id: s._id,
      name: s.name,
      rollNo: s.rollNo,
      className: s.className,
      parentPhone: s.parentPhone,
      simVerified: Boolean(s.parentSimVerified),
    })),
  });
});

/**
 * 6. Complete Ward Attendance Details (Weekly, Monthly, Absences)
 * GET /api/parent/attendance/:studentId
 */
export const getWardAttendance = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  if (
    Array.isArray(req.parent?.studentIds) &&
    !req.parent.studentIds.includes(String(studentId))
  ) {
    const error = new Error("You do not have permission to view this student's records");
    error.statusCode = 403;
    throw error;
  }
  const student = await Student.findById(studentId);

  if (!student) {
    const error = new Error("Student not found");
    error.statusCode = 404;
    throw error;
  }

  // Parse class details (e.g. CSE_1_A)
  const parts = String(student.className).split("_");
  const branch = parts[0] || "General";
  const year = parts[1] || "1";
  const section = parts[2] || "A";

  // Fetch faculty and HOD contacts
  const [faculty, hod, submissions] = await Promise.all([
    Teacher.findOne({
      "assignedClass.branch": branch,
      "assignedClass.year": parseInt(year, 10) || 1,
      "assignedClass.section": section,
    }).select("name email"),
    Hod.findOne({ department: branch.toUpperCase() }).select("name email department"),
    AttendanceSubmission.find({ "entries.student": student._id })
      .sort({ date: -1 })
      .populate("teacher", "name email")
      .lean(),
  ]);

  let totalClasses = 0;
  let classesAttended = 0;
  const recentAbsences = [];
  const monthlyMap = {};
  const dateMap = {};
  const detailedDateMap = {};

  submissions.forEach((sub) => {
    const entry = sub.entries.find((e) => String(e.student) === String(student._id));
    if (entry) {
      const recordedBy = sub.teacher ? sub.teacher.name : "Class In-charge";
      totalClasses++;
      dateMap[sub.date] = entry.status;
      detailedDateMap[sub.date] = {
        status: entry.status,
        className: sub.className,
        recordedBy,
      };

      if (entry.status === "P") {
        classesAttended++;
      } else if (entry.status === "A") {
        recentAbsences.push({
          date: sub.date,
          className: sub.className,
          recordedBy,
        });
      }

      // Group by Month
      const monthKey = `${sub.year}-${String(sub.month).padStart(2, "0")}`;
      if (!monthlyMap[monthKey]) {
        const monthNames = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        monthlyMap[monthKey] = {
          month: monthNames[sub.month] || `Month ${sub.month}`,
          year: sub.year,
          total: 0,
          attended: 0,
        };
      }
      monthlyMap[monthKey].total++;
      if (entry.status === "P") monthlyMap[monthKey].attended++;
    }
  });

  const percentage = totalClasses > 0 ? Math.round((classesAttended / totalClasses) * 1000) / 10 : 0;
  const classesAbsent = Math.max(0, totalClasses - classesAttended);

  // Status Category
  let standing = "NO_DATA";
  let statusMessage = "Attendance has not been recorded yet.";
  let classesNeededFor75 = 0;

  if (totalClasses > 0) {
    if (percentage < 65) {
      standing = "CRITICAL";
      classesNeededFor75 = Math.max(0, Math.ceil(3 * totalClasses - 4 * classesAttended));
      statusMessage = `Critical Attendance Alert! Shortage of attendance. Needs ${classesNeededFor75} consecutive classes to reach 75%.`;
    } else if (percentage < 75) {
      standing = "SHORTAGE";
      classesNeededFor75 = Math.max(0, Math.ceil(3 * totalClasses - 4 * classesAttended));
      statusMessage = `Attendance Warning: Needs ${classesNeededFor75} consecutive classes to reach mandatory 75%.`;
    } else {
      standing = "GOOD";
      statusMessage = "Eligible for University Examinations (Above 75%)";
    }
  }

  // Generate 7-Day Weekly Calendar Strip (Last 7 days)
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weeklyStrip = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getUTCDay();

    let status = dateMap[dateStr] || (dayOfWeek === 0 ? "Holiday" : "Not Conducted");

    weeklyStrip.push({
      date: dateStr,
      day: dayNames[dayOfWeek],
      dayNumber: String(d.getUTCDate()).padStart(2, "0"),
      status,
    });
  }

  const monthlyBreakdown = Object.values(monthlyMap).map((m) => ({
    ...m,
    absent: m.total - m.attended,
    percent: m.total > 0 ? Math.round((m.attended / m.total) * 1000) / 10 : 0,
  }));

  const activeMonthKey = new Date().toISOString().slice(0, 7);
  const monthRecords = Object.fromEntries(
    Object.entries(detailedDateMap).filter(([dateStr]) => dateStr.startsWith(`${activeMonthKey}-`)),
  );

  res.json({
    success: true,
    student: {
      id: student._id,
      name: student.name,
      rollNo: student.rollNo,
      className: student.className,
      branch,
      year,
      section,
      parentPhone: student.parentPhone,
      simVerified: Boolean(student.parentSimVerified),
    },
    attendance: {
      percentage,
      standing,
      statusMessage,
      classesNeededFor75,
      totalClasses,
      classesAttended,
      classesAbsent,
      weeklyStrip,
      monthlyBreakdown,
      recentAbsences: recentAbsences.slice(0, 15),
      activeMonthKey,
      monthRecords,
    },
    contacts: {
      faculty: {
        name: faculty ? faculty.name : "Class In-charge",
        email: faculty ? faculty.email : "",
      },
      hod: {
        name: hod ? hod.name : `${branch} Department HOD`,
        email: hod ? hod.email : "",
        department: branch,
      },
    },
  });
});

/**
 * 7. Register FCM Push Token for Authenticated Parent's Wards
 * POST /api/parent/notifications/register-token
 */
export const registerParentPushToken = asyncHandler(async (req, res) => {
  const fcmToken = String(req.body?.fcmToken || "").trim();
  if (!fcmToken) {
    const error = new Error("fcmToken is required");
    error.statusCode = 400;
    throw error;
  }

  const studentIds = Array.isArray(req.parent?.studentIds) ? req.parent.studentIds : [];
  if (studentIds.length > 0) {
    await Student.updateMany(
      { _id: { $in: studentIds }, isActive: true },
      { $addToSet: { parentFcmTokens: fcmToken } },
    );
  }

  res.json({
    success: true,
    message: "Push notification token registered",
    registeredWards: studentIds.length,
  });
});

/**
 * 8. Unregister FCM Push Token (on Parent Logout)
 * POST /api/parent/notifications/unregister-token
 */
export const unregisterParentPushToken = asyncHandler(async (req, res) => {
  const fcmToken = String(req.body?.fcmToken || "").trim();
  const studentIds = Array.isArray(req.parent?.studentIds) ? req.parent.studentIds : [];

  if (fcmToken && studentIds.length > 0) {
    await Student.updateMany(
      { _id: { $in: studentIds } },
      { $pull: { parentFcmTokens: fcmToken } },
    );
  }

  res.json({ success: true });
});

/**
 * 9. List In-App & Push Absence Notifications for Authenticated Parent
 * GET /api/parent/notifications
 */
export const getParentNotifications = asyncHandler(async (req, res) => {
  const studentIds = Array.isArray(req.parent?.studentIds) ? req.parent.studentIds : [];

  const [notifications, unreadCount] = await Promise.all([
    NotificationLog.find({
      student: { $in: studentIds },
      channel: { $in: ["fcm", "in_app"] },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("student", "name rollNo className")
      .lean(),
    NotificationLog.countDocuments({
      student: { $in: studentIds },
      channel: { $in: ["fcm", "in_app"] },
      isRead: false,
    }),
  ]);

  res.json({
    success: true,
    unreadCount,
    notifications: notifications.map((n) => ({
      id: n._id,
      title: n.title || "GKCE Absence Alert",
      message: n.message,
      date: n.date,
      className: n.className || n.student?.className || "",
      studentName: n.student?.name || "",
      rollNo: n.student?.rollNo || "",
      channel: n.channel,
      status: n.status,
      isRead: Boolean(n.isRead),
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  });
});

/**
 * 10. Mark Single or All Parent Notifications as Read
 * PATCH /api/parent/notifications/:id/read | PATCH /api/parent/notifications/read-all
 */
export const markParentNotificationsRead = asyncHandler(async (req, res) => {
  const studentIds = Array.isArray(req.parent?.studentIds) ? req.parent.studentIds : [];
  const { id } = req.params;
  const now = new Date();

  const filter = {
    student: { $in: studentIds },
    channel: { $in: ["fcm", "in_app"] },
    isRead: false,
  };
  if (id && id !== "read-all") {
    filter._id = id;
  }

  await NotificationLog.updateMany(filter, {
    $set: { isRead: true, readAt: now },
  });

  const unreadCount = await NotificationLog.countDocuments({
    student: { $in: studentIds },
    channel: { $in: ["fcm", "in_app"] },
    isRead: false,
  });

  res.json({ success: true, unreadCount });
});
