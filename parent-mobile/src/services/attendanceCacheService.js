import AsyncStorage from "@react-native-async-storage/async-storage";

const CACHE_KEY_PREFIX = "@gkce_parent_attendance_cache_";

const MONTH_NAMES = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const getCurrentMonthKey = (now = new Date()) => now.toISOString().slice(0, 7);

export const getCacheKeyForWard = (studentId) => `${CACHE_KEY_PREFIX}${String(studentId)}`;

export const isValidDateString = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());

export const pruneRecordsToMonth = (records = {}, monthKey) => {
  if (!records || typeof records !== "object" || !monthKey) return {};
  const prefix = `${monthKey}-`;
  const next = {};
  Object.entries(records).forEach(([dateStr, entry]) => {
    if (
      isValidDateString(dateStr) &&
      dateStr.startsWith(prefix) &&
      (entry?.status === "P" || entry?.status === "A")
    ) {
      next[dateStr] = {
        status: entry.status,
        className: entry.className || "",
        recordedBy: entry.recordedBy || "Class In-charge",
      };
    }
  });
  return next;
};

export const computeStandingDetails = ({ totalClasses, classesAttended, percentage }) => {
  if (totalClasses <= 0) {
    return {
      standing: "NO_DATA",
      classesNeededFor75: 0,
      statusMessage: "Attendance has not been recorded yet.",
    };
  }

  if (percentage < 65) {
    const classesNeededFor75 = Math.max(0, Math.ceil(3 * totalClasses - 4 * classesAttended));
    return {
      standing: "CRITICAL",
      classesNeededFor75,
      statusMessage: `Critical Attendance Alert! Shortage of attendance. Needs ${classesNeededFor75} consecutive classes to reach 75%.`,
    };
  }

  if (percentage < 75) {
    const classesNeededFor75 = Math.max(0, Math.ceil(3 * totalClasses - 4 * classesAttended));
    return {
      standing: "SHORTAGE",
      classesNeededFor75,
      statusMessage: `Attendance Warning: Needs ${classesNeededFor75} consecutive classes to reach mandatory 75%.`,
    };
  }

  return {
    standing: "GOOD",
    classesNeededFor75: 0,
    statusMessage: "Eligible for University Examinations (Above 75%)",
  };
};

export const buildAttendanceFromDateRecords = ({
  monthKey,
  dateRecords = {},
  now = new Date(),
}) => {
  const scopedRecords = pruneRecordsToMonth(dateRecords, monthKey);
  const dates = Object.keys(scopedRecords).sort((a, b) => b.localeCompare(a));

  let totalClasses = 0;
  let classesAttended = 0;
  const recentAbsences = [];

  dates.forEach((dateStr) => {
    const entry = scopedRecords[dateStr];
    totalClasses++;
    if (entry.status === "P") {
      classesAttended++;
    } else if (entry.status === "A") {
      recentAbsences.push({
        date: dateStr,
        className: entry.className || "",
        recordedBy: entry.recordedBy || "Class In-charge",
      });
    }
  });

  const classesAbsent = Math.max(0, totalClasses - classesAttended);
  const percentage =
    totalClasses > 0 ? Math.round((classesAttended / totalClasses) * 1000) / 10 : 0;
  const { standing, classesNeededFor75, statusMessage } = computeStandingDetails({
    totalClasses,
    classesAttended,
    percentage,
  });

  const weeklyStrip = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getUTCDay();
    const record = scopedRecords[dateStr];
    const status = record?.status || (dayOfWeek === 0 ? "Holiday" : "Not Conducted");

    weeklyStrip.push({
      date: dateStr,
      day: DAY_NAMES[dayOfWeek],
      dayNumber: String(d.getUTCDate()).padStart(2, "0"),
      status,
    });
  }

  const [yearStr, monthStr] = String(monthKey || getCurrentMonthKey(now)).split("-");
  const yearNum = parseInt(yearStr, 10) || now.getUTCFullYear();
  const monthNum = parseInt(monthStr, 10) || now.getUTCMonth() + 1;
  const monthName = MONTH_NAMES[monthNum] || `Month ${monthNum}`;

  const monthlyBreakdown =
    totalClasses > 0
      ? [
          {
            month: monthName,
            year: yearNum,
            total: totalClasses,
            attended: classesAttended,
            absent: classesAbsent,
            percent: percentage,
          },
        ]
      : [];

  return {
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
    activeMonthKey: monthKey,
    monthRecords: scopedRecords,
  };
};

export const getCachedWardAttendance = async (studentId) => {
  if (!studentId) return null;
  try {
    const raw = await AsyncStorage.getItem(getCacheKeyForWard(studentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.attendance) return null;

    const currentMonthKey = getCurrentMonthKey();
    if (parsed.monthKey && parsed.monthKey < currentMonthKey) {
      // New month has started; erase previous month's locally cached data
      await AsyncStorage.removeItem(getCacheKeyForWard(studentId));
      return null;
    }

    return parsed;
  } catch (err) {
    console.warn("[AttendanceCache] Failed to read cache:", err?.message || err);
    return null;
  }
};

export const saveServerSnapshot = async ({
  studentId,
  attendance,
  contacts = {},
  now = new Date(),
}) => {
  if (!studentId || !attendance) return null;

  const monthKey = attendance.activeMonthKey || getCurrentMonthKey(now);
  const existing = await getCachedWardAttendance(studentId);
  const baseRecords =
    existing?.monthKey === monthKey ? pruneRecordsToMonth(existing.dateRecords, monthKey) : {};

  if (attendance.monthRecords && typeof attendance.monthRecords === "object") {
    Object.assign(baseRecords, pruneRecordsToMonth(attendance.monthRecords, monthKey));
  }

  (attendance.weeklyStrip || []).forEach((item) => {
    if (
      isValidDateString(item?.date) &&
      item.date.startsWith(`${monthKey}-`) &&
      (item.status === "P" || item.status === "A")
    ) {
      baseRecords[item.date] = {
        status: item.status,
        className: baseRecords[item.date]?.className || "",
        recordedBy: baseRecords[item.date]?.recordedBy || "Class In-charge",
      };
    }
  });

  (attendance.recentAbsences || []).forEach((item) => {
    if (isValidDateString(item?.date) && item.date.startsWith(`${monthKey}-`)) {
      baseRecords[item.date] = {
        status: "A",
        className: item.className || "",
        recordedBy: item.recordedBy || "Class In-charge",
      };
    }
  });

  const scopedRecords = pruneRecordsToMonth(baseRecords, monthKey);
  const rebuiltAttendance = buildAttendanceFromDateRecords({
    monthKey,
    dateRecords: scopedRecords,
    now,
  });

  const snapshot = {
    studentId: String(studentId),
    monthKey,
    lastSyncedAt: now.toISOString(),
    syncSource: "server",
    dateRecords: scopedRecords,
    attendance: rebuiltAttendance,
    contacts: contacts || existing?.contacts || {},
  };

  try {
    await AsyncStorage.setItem(getCacheKeyForWard(studentId), JSON.stringify(snapshot));
  } catch (err) {
    console.warn("[AttendanceCache] Failed to save snapshot:", err?.message || err);
  }

  return snapshot;
};

/**
 * Extracts our normalized ATTENDANCE_SYNC payload from foreground notifications,
 * notification tap responses, or headless Expo background task payloads.
 */
export const extractSyncPayload = (rawEvent) => {
  if (!rawEvent || typeof rawEvent !== "object") return null;

  const candidates = [];
  if (rawEvent.notification?.request?.content?.data) {
    candidates.push(rawEvent.notification.request.content.data);
  }
  if (rawEvent.request?.content?.data) {
    candidates.push(rawEvent.request.content.data);
  }
  if (rawEvent.data?.dataString && typeof rawEvent.data.dataString === "string") {
    try {
      candidates.push(JSON.parse(rawEvent.data.dataString));
    } catch {
      // ignore malformed JSON string
    }
  }
  if (rawEvent.data && typeof rawEvent.data === "object") {
    candidates.push(rawEvent.data);
  }
  if (rawEvent.type === "ATTENDANCE_SYNC") {
    candidates.push(rawEvent);
  }

  for (const candidate of candidates) {
    if (
      candidate &&
      candidate.type === "ATTENDANCE_SYNC" &&
      candidate.studentId &&
      isValidDateString(candidate.date) &&
      (candidate.status === "P" || candidate.status === "A")
    ) {
      return {
        studentId: String(candidate.studentId),
        date: String(candidate.date).trim(),
        status: String(candidate.status).trim(),
        className: String(candidate.className || ""),
        recordedBy: String(candidate.recordedBy || "Class In-charge"),
      };
    }
  }

  return null;
};

export const applyFcmAttendanceSync = async (rawPayload, now = new Date()) => {
  const payload = rawPayload?.type === "ATTENDANCE_SYNC" ? rawPayload : extractSyncPayload(rawPayload);
  if (!payload || !payload.studentId || !isValidDateString(payload.date)) {
    return null;
  }

  const studentId = String(payload.studentId);
  const incomingMonthKey = payload.date.slice(0, 7);

  let existing = null;
  try {
    const raw = await AsyncStorage.getItem(getCacheKeyForWard(studentId));
    existing = raw ? JSON.parse(raw) : null;
  } catch {
    existing = null;
  }

  if (existing?.monthKey && incomingMonthKey < existing.monthKey) {
    // Ignore stale notification from a previous month
    return null;
  }

  const dateRecords =
    existing?.monthKey === incomingMonthKey
      ? pruneRecordsToMonth(existing.dateRecords, incomingMonthKey)
      : {};

  dateRecords[payload.date] = {
    status: payload.status,
    className: payload.className || "",
    recordedBy: payload.recordedBy || "Class In-charge",
  };

  const attendance = buildAttendanceFromDateRecords({
    monthKey: incomingMonthKey,
    dateRecords,
    now,
  });

  const updated = {
    studentId,
    monthKey: incomingMonthKey,
    lastSyncedAt: now.toISOString(),
    syncSource: "fcm",
    dateRecords,
    attendance,
    contacts: existing?.contacts || {},
  };

  try {
    await AsyncStorage.setItem(getCacheKeyForWard(studentId), JSON.stringify(updated));
  } catch (err) {
    console.warn("[AttendanceCache] Failed to save FCM update:", err?.message || err);
  }

  return updated;
};

export const clearAllAttendanceCaches = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter((k) => k.startsWith(CACHE_KEY_PREFIX));
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch (err) {
    console.warn("[AttendanceCache] Failed to clear caches:", err?.message || err);
  }
};
