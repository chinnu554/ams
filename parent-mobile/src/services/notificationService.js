import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { applyFcmAttendanceSync, extractSyncPayload } from "./attendanceCacheService.js";

export const BACKGROUND_NOTIFICATION_TASK = "GKCE-PARENT-ATTENDANCE-FCM-SYNC";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

if (!TaskManager.isTaskDefined(BACKGROUND_NOTIFICATION_TASK)) {
  TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async ({ data, error }) => {
    if (error) {
      return Notifications.BackgroundNotificationTaskResult.Failed;
    }

    const syncPayload = extractSyncPayload(data);
    if (!syncPayload) {
      return Notifications.BackgroundNotificationTaskResult.NoData;
    }

    const updated = await applyFcmAttendanceSync(syncPayload);
    return updated
      ? Notifications.BackgroundNotificationTaskResult.NewData
      : Notifications.BackgroundNotificationTaskResult.NoData;
  });
}

let backgroundTaskPromise = null;

/**
 * Registers the headless background FCM handler so silent attendance updates
 * and absence alerts save into local storage even when the app is closed.
 */
export const ensureBackgroundNotificationTaskRegistered = async () => {
  if (backgroundTaskPromise) return backgroundTaskPromise;

  backgroundTaskPromise = (async () => {
    try {
      const alreadyRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_NOTIFICATION_TASK);
      if (!alreadyRegistered) {
        await Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK);
      }
      return true;
    } catch (err) {
      // Expected in Expo Go / non-native environments
      console.warn("[Notifications] Background task registration skipped:", err?.message || err);
      return false;
    }
  })();

  return backgroundTaskPromise;
};

/**
 * Configures Android notification channel, requests runtime notification permission,
 * ensures background task registration, and retrieves the raw FCM device push token.
 */
export const registerForFcmNotificationsAsync = async () => {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("absence-alerts", {
        name: "Absence Alerts",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#ef4444",
        sound: "default",
      });
    }

    await ensureBackgroundNotificationTaskRegistered();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return null;
    }

    const tokenResponse = await Notifications.getDevicePushTokenAsync();
    return tokenResponse?.data ? String(tokenResponse.data) : null;
  } catch (err) {
    console.warn("[Notifications] Push token unavailable:", err?.message || err);
    return null;
  }
};

/**
 * Subscribes to foreground FCM deliveries and notification taps, saving every
 * ATTENDANCE_SYNC update directly into the local 1-month AsyncStorage cache.
 */
export const subscribeToAttendanceSyncEvents = ({ onSyncUpdate } = {}) => {
  ensureBackgroundNotificationTaskRegistered().catch(() => {});

  const processEvent = async (eventObj) => {
    const syncPayload = extractSyncPayload(eventObj);
    if (!syncPayload) return;
    const updated = await applyFcmAttendanceSync(syncPayload);
    if (updated && onSyncUpdate) {
      onSyncUpdate(updated);
    }
  };

  // Apply payload if the app cold-started from tapping a system push notification
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) processEvent(response);
    })
    .catch(() => {});

  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    processEvent(notification);
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    processEvent(response);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
};
