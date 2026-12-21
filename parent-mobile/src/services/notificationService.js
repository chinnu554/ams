import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Configures Android notification channel, requests runtime notification permission,
 * and retrieves the raw FCM device push token (when running in a native/EAS build).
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
    // Expected in Expo Go on SDK 53+ where remote Android push requires a native/EAS build
    console.warn("[Notifications] Push token unavailable:", err?.message || err);
    return null;
  }
};

/**
 * Subscribes to foreground notifications and notification tap events.
 */
export const subscribeToNotificationEvents = ({ onReceive, onRespond } = {}) => {
  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    if (onReceive) onReceive(notification);
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (onRespond) onRespond(response);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
};
