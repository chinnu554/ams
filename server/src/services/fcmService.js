import fs from "fs";
import path from "path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { env } from "../config/env.js";

let initAttempted = false;
let fcmReady = false;

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

/**
 * Lazily initializes Firebase Admin SDK from env JSON or service account file.
 */
const ensureFirebaseInitialized = () => {
  if (fcmReady && getApps().length > 0) return true;
  if (initAttempted) return fcmReady;
  initAttempted = true;

  try {
    let serviceAccount = null;

    if (env.FIREBASE_SERVICE_ACCOUNT_JSON && env.FIREBASE_SERVICE_ACCOUNT_JSON.trim()) {
      serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } else {
      const candidatePaths = [
        env.FIREBASE_SERVICE_ACCOUNT_PATH,
        "configs/firebase-service-account.json",
        "src/config/firebase-service-account.json",
      ].filter(Boolean);

      for (const candidate of candidatePaths) {
        const resolvedPath = path.resolve(process.cwd(), candidate);
        if (fs.existsSync(resolvedPath)) {
          serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
          break;
        }
      }
    }

    if (!serviceAccount) {
      console.warn(
        `[FCM] Service account not found at "${env.FIREBASE_SERVICE_ACCOUNT_PATH}". Push delivery is disabled until provided.`,
      );
      fcmReady = false;
      return false;
    }

    if (getApps().length === 0) {
      initializeApp({
        credential: cert(serviceAccount),
      });
    }
    fcmReady = true;
    console.log(`[FCM] Firebase Admin initialized for project "${serviceAccount.project_id}"`);
    return true;
  } catch (err) {
    console.error("[FCM] Failed to initialize Firebase Admin:", err.message);
    fcmReady = false;
    return false;
  }
};

export const isFcmConfigured = () => ensureFirebaseInitialized();

/**
 * Sends a push notification (or silent data-only sync when silent=true)
 * to one or more FCM registration tokens for a student.
 */
export const sendFcmMulticast = async ({
  tokens = [],
  title,
  body,
  data = {},
  silent = false,
}) => {
  const uniqueTokens = [...new Set((tokens || []).map((t) => String(t || "").trim()).filter(Boolean))];
  if (uniqueTokens.length === 0) {
    return { configured: ensureFirebaseInitialized(), successCount: 0, failureCount: 0, invalidTokens: [], messageId: "" };
  }

  if (!ensureFirebaseInitialized()) {
    return { configured: false, successCount: 0, failureCount: 0, invalidTokens: [], messageId: "" };
  }

  const stringData = Object.fromEntries(
    Object.entries(data || {}).map(([k, v]) => [String(k), String(v ?? "")]),
  );

  const payload = {
    tokens: uniqueTokens,
    data: stringData,
    android: silent
      ? { priority: "high" }
      : {
          priority: "high",
          notification: {
            channelId: "absence-alerts",
            sound: "default",
            priority: "high",
          },
        },
  };

  if (!silent && (title || body)) {
    payload.notification = {
      title: title || "",
      body: body || "",
    };
  }

  const response = await getMessaging().sendEachForMulticast(payload);

  const invalidTokens = [];
  let firstMessageId = "";
  let firstError = "";

  response.responses.forEach((resp, idx) => {
    if (resp.success) {
      if (!firstMessageId && resp.messageId) firstMessageId = resp.messageId;
    } else {
      const code = resp.error?.code || "";
      if (INVALID_TOKEN_CODES.has(code)) {
        invalidTokens.push(uniqueTokens[idx]);
      }
      if (!firstError && resp.error?.message) {
        firstError = resp.error.message;
      }
    }
  });

  return {
    configured: true,
    successCount: response.successCount,
    failureCount: response.failureCount,
    invalidTokens,
    messageId: firstMessageId,
    error: firstError,
  };
};
