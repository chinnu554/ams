import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_KEY = "attendance-management-session";
const LEGACY_SERVER_URL_KEY = "attendance-management-server-url";

export const DEFAULT_API_URL = "https://ams.gkce-cse.in";

export const loadSession = async () => {
  try {
    const value = await AsyncStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.warn("Failed to load session:", error);
    return null;
  }
};

export const saveSession = async (session) => {
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    console.warn("Failed to save session:", error);
  }
};

export const clearSession = async () => {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.warn("Failed to clear session:", error);
  }
};

export const loadServerUrl = async () => {
  try {
    await AsyncStorage.removeItem(LEGACY_SERVER_URL_KEY);
  } catch {
    // ignore cleanup error
  }
  return DEFAULT_API_URL;
};
