import { NativeModules, PermissionsAndroid, Platform } from "react-native";

const { SimVerification } = NativeModules;

const lastTenDigits = (phone = "") => String(phone).replace(/\D/g, "").slice(-10);

/**
 * Requests Android runtime permissions needed to inspect active SIM cards & numbers,
 * then checks whether the entered parent mobile number is present on this phone.
 */
export const verifySimPresenceForPhone = async (enteredPhone = "") => {
  const targetDigits = lastTenDigits(enteredPhone);

  if (Platform.OS !== "android" || !SimVerification) {
    return {
      supported: false,
      hasSimCard: false,
      simNumbers: [],
      simSubscriptionIds: [],
      matchedNumberOnSim: false,
      permissionDenied: false,
    };
  }

  try {
    const permissionsToRequest = [PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE];
    if (Platform.Version >= 30 && PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS) {
      permissionsToRequest.push(PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS);
    }

    const grantedMap = await PermissionsAndroid.requestMultiple(permissionsToRequest);
    const hasPhoneState =
      grantedMap[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] ===
      PermissionsAndroid.RESULTS.GRANTED;
    const hasPhoneNumbers =
      Platform.Version < 30 ||
      !PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS ||
      grantedMap[PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS] ===
        PermissionsAndroid.RESULTS.GRANTED;

    if (!hasPhoneState && !hasPhoneNumbers) {
      return {
        supported: true,
        hasSimCard: false,
        simNumbers: [],
        simSubscriptionIds: [],
        matchedNumberOnSim: false,
        permissionDenied: true,
      };
    }

    const status = await SimVerification.getSimStatus();
    if (!status?.permissionGranted) {
      return {
        supported: true,
        hasSimCard: false,
        simNumbers: [],
        simSubscriptionIds: [],
        matchedNumberOnSim: false,
        permissionDenied: true,
      };
    }

    const simNumbers = Array.isArray(status.simNumbers) ? status.simNumbers : [];
    const simSubscriptionIds = Array.isArray(status.simSubscriptionIds)
      ? status.simSubscriptionIds
      : [];

    const readableDigits = simNumbers
      .map((n) => lastTenDigits(n))
      .filter((d) => d.length === 10);

    const matchedNumberOnSim =
      Boolean(targetDigits) && readableDigits.includes(targetDigits);

    return {
      supported: true,
      hasSimCard: Boolean(status.hasSimCard),
      simNumbers,
      simSubscriptionIds,
      matchedNumberOnSim,
      permissionDenied: false,
    };
  } catch (err) {
    console.warn("[SimService] Error checking SIM status:", err);
    return {
      supported: false,
      hasSimCard: false,
      simNumbers: [],
      simSubscriptionIds: [],
      matchedNumberOnSim: false,
      permissionDenied: false,
    };
  }
};
