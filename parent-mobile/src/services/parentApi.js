import AsyncStorage from "@react-native-async-storage/async-storage";

const LEGACY_STORAGE_KEY_API_URL = "@gkce_parent_api_url";
const LOCKED_API_URL = "https://ams.gkce-cse.in";

export const getApiUrl = async () => {
  try {
    await AsyncStorage.removeItem(LEGACY_STORAGE_KEY_API_URL);
  } catch {
    // ignore cleanup error
  }
  return LOCKED_API_URL;
};

const request = async (endpoint, options = {}) => {
  const baseUrl = await getApiUrl();
  const url = `${baseUrl}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    "bypass-tunnel-reminder": "true",
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers || {}),
  };

  try {
    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(data.message || data.error || `HTTP ${response.status} Request failed`);
      error.status = response.status;
      error.errorCode = data.errorCode;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    console.error(`[ParentAPI] Error on ${endpoint}:`, err.message);

    if (err.message && err.message.includes("CLEARTEXT")) {
      const error = new Error(
        `Android security blocked unencrypted HTTP communication. Please ensure HTTPS is used (${LOCKED_API_URL}).`
      );
      error.isCleartext = true;
      throw error;
    }

    throw err;
  }
};

export const parentApi = {
  getApiUrl,

  /**
   * Step 1: Verify Roll No + Parent Phone match + SIM check before password
   */
  verifyIdentity: ({ username, phone, simCheck }) => {
    return request("/api/parent/auth/verify-identity", {
      method: "POST",
      body: { username, phone, simCheck },
    });
  },

  /**
   * Step 2: Parent Login with Roll No, Phone, Password, and SIM check
   */
  login: ({ username, phone, password, simCheck }) => {
    return request("/api/parent/auth/login", {
      method: "POST",
      body: { username, phone, password, simCheck },
    });
  },

  /**
   * Legacy OTP compatibility
   */
  requestOtp: (phone) => {
    return request("/api/parent/auth/request-otp", {
      method: "POST",
      body: { phone },
    });
  },

  verifyOtpAndBind: ({ phone, otp }) => {
    return request("/api/parent/auth/verify-otp", {
      method: "POST",
      body: { phone, otp },
    });
  },

  /**
   * Get all registered wards for this parent
   */
  getWards: (token) => {
    return request("/api/parent/wards", {
      token,
    });
  },

  /**
   * Get complete attendance breakdown for a specific student
   */
  getWardAttendance: (studentId, token) => {
    return request(`/api/parent/attendance/${studentId}`, {
      token,
    });
  },

  /**
   * Register FCM device push token for real-time absence notifications
   */
  registerPushToken: (fcmToken, token) => {
    return request("/api/parent/notifications/register-token", {
      method: "POST",
      token,
      body: { fcmToken },
    });
  },

  /**
   * Unregister FCM device push token on logout
   */
  unregisterPushToken: (fcmToken, token) => {
    return request("/api/parent/notifications/unregister-token", {
      method: "POST",
      token,
      body: { fcmToken },
    });
  },

  /**
   * Fetch parent absence notification history & unread count
   */
  getNotifications: (token) => {
    return request("/api/parent/notifications", {
      token,
    });
  },

  /**
   * Mark a single notification as read
   */
  markNotificationRead: (id, token) => {
    return request(`/api/parent/notifications/${id}/read`, {
      method: "PATCH",
      token,
    });
  },

  /**
   * Mark all notifications as read
   */
  markAllNotificationsRead: (token) => {
    return request("/api/parent/notifications/read-all", {
      method: "PATCH",
      token,
    });
  },
};
