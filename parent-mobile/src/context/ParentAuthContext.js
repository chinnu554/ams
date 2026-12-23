import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { parentApi } from "../services/parentApi.js";
import { verifySimPresenceForPhone } from "../services/simService.js";
import { registerForFcmNotificationsAsync } from "../services/notificationService.js";
import { clearAllAttendanceCaches } from "../services/attendanceCacheService.js";

const ParentAuthContext = createContext(null);

const STORAGE_KEYS = {
  TOKEN: "@gkce_parent_token",
  PROFILE: "@gkce_parent_profile",
  WARDS: "@gkce_parent_wards",
  SELECTED_WARD_ID: "@gkce_parent_selected_ward_id",
};

export const ParentAuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [parentToken, setParentToken] = useState(null);
  const [parentProfile, setParentProfile] = useState(null);
  const [wards, setWards] = useState([]);
  const [selectedWard, setSelectedWard] = useState(null);
  const fcmTokenRef = useRef(null);

  // Restore saved session on startup
  useEffect(() => {
    const initialize = async () => {
      try {
        const savedToken = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
        const savedProfile = await AsyncStorage.getItem(STORAGE_KEYS.PROFILE);
        const savedWards = await AsyncStorage.getItem(STORAGE_KEYS.WARDS);
        const savedWardId = await AsyncStorage.getItem(STORAGE_KEYS.SELECTED_WARD_ID);

        if (savedToken && savedProfile) {
          const parsedProfile = JSON.parse(savedProfile);
          const parsedWards = savedWards ? JSON.parse(savedWards) : [];

          setParentToken(savedToken);
          setParentProfile(parsedProfile);
          setWards(parsedWards);

          const active = parsedWards.find((w) => w.id === savedWardId) || parsedWards[0] || null;
          setSelectedWard(active);
          setIsAuthenticated(true);
        }
      } catch (error) {
        console.error("[ParentAuth] Session restoration failed:", error);
      } finally {
        setIsLoading(false);
      }
    };

    initialize();
  }, []);

  /**
   * Step 1: Check SIM presence/number on mobile & verify Roll No + Parent Phone match before password
   */
  const verifyIdentity = async ({ username = "", phone = "" }) => {
    const simCheck = await verifySimPresenceForPhone(phone.trim());

    if (simCheck.permissionDenied) {
      const error = new Error(
        "Phone permission is required to verify that your registered SIM card is in this mobile.",
      );
      error.errorCode = "SIM_PERMISSION_REQUIRED";
      throw error;
    }

    if (simCheck.supported && !simCheck.hasSimCard) {
      const error = new Error(
        "No active SIM card detected in this mobile. Please use the parent's phone with the registered SIM.",
      );
      error.errorCode = "NO_SIM_CARD";
      throw error;
    }

    const readableNumbers = (simCheck.simNumbers || []).filter((n) => String(n).replace(/\D/g, "").length >= 10);
    if (simCheck.supported && readableNumbers.length > 0 && !simCheck.matchedNumberOnSim) {
      const error = new Error(
        "The entered mobile number is not present on any SIM card in this phone.",
      );
      error.errorCode = "SIM_NUMBER_MISMATCH";
      throw error;
    }

    const res = await parentApi.verifyIdentity({
      username: username.trim(),
      phone: phone.trim(),
      simCheck,
    });

    return { ...res, simCheck };
  };

  /**
   * Step 2: Login after Roll No + Parent Phone + SIM verification
   */
  const login = async ({ username = "", phone = "", password = "", simCheck: passedSimCheck = null }) => {
    const simCheck = passedSimCheck || (await verifySimPresenceForPhone(phone.trim()));

    const response = await parentApi.login({
      username: username.trim(),
      phone: phone.trim(),
      password: password.trim(),
      simCheck,
    });

    if (response.success && response.token) {
      setParentToken(response.token);
      setParentProfile(response.parent);
      setWards(response.wards || []);

      const firstWard = (response.wards && response.wards[0]) || null;
      setSelectedWard(firstWard);
      setIsAuthenticated(true);

      // Persist to storage
      await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, response.token);
      await AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(response.parent));
      await AsyncStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(response.wards || []));
      if (firstWard) {
        await AsyncStorage.setItem(STORAGE_KEYS.SELECTED_WARD_ID, firstWard.id);
      }

      return response;
    }

    throw new Error(response.message || "Login failed");
  };

  const loginWithOtp = async ({ phone, otp }) => {
    return login({ phone, password: otp });
  };

  const selectWard = async (ward) => {
    setSelectedWard(ward);
    if (ward?.id) {
      await AsyncStorage.setItem(STORAGE_KEYS.SELECTED_WARD_ID, ward.id);
    }
  };

  const refreshWards = async () => {
    if (!parentToken) return;
    try {
      const response = await parentApi.getWards(parentToken);
      if (response.success && response.wards) {
        setWards(response.wards);
        await AsyncStorage.setItem(STORAGE_KEYS.WARDS, JSON.stringify(response.wards));
        if (selectedWard) {
          const updated = response.wards.find((w) => w.id === selectedWard.id);
          if (updated) setSelectedWard(updated);
        }
      }
    } catch (err) {
      console.error("[ParentAuth] Refresh wards error:", err);
    }
  };

  // Register FCM push token whenever parent is authenticated
  useEffect(() => {
    let cancelled = false;
    const syncPushToken = async () => {
      if (!isAuthenticated || !parentToken) return;
      const fcmToken = await registerForFcmNotificationsAsync();
      if (cancelled || !fcmToken) return;
      fcmTokenRef.current = fcmToken;
      try {
        await parentApi.registerPushToken(fcmToken, parentToken);
      } catch (err) {
        console.warn("[ParentAuth] Could not register push token:", err?.message || err);
      }
    };
    syncPushToken();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, parentToken]);

  const logout = async () => {
    const activeToken = parentToken;
    const activeFcm = fcmTokenRef.current;

    if (activeToken && activeFcm) {
      parentApi.unregisterPushToken(activeFcm, activeToken).catch(() => {});
    }

    fcmTokenRef.current = null;
    setIsAuthenticated(false);
    setParentToken(null);
    setParentProfile(null);
    setWards([]);
    setSelectedWard(null);

    await AsyncStorage.multiRemove([
      STORAGE_KEYS.TOKEN,
      STORAGE_KEYS.PROFILE,
      STORAGE_KEYS.WARDS,
      STORAGE_KEYS.SELECTED_WARD_ID,
    ]);
    await clearAllAttendanceCaches();
  };

  return (
    <ParentAuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        parentToken,
        parentProfile,
        wards,
        selectedWard,
        verifyIdentity,
        login,
        loginWithOtp,
        selectWard,
        refreshWards,
        logout,
      }}
    >
      {children}
    </ParentAuthContext.Provider>
  );
};

export const useParentAuth = () => {
  const context = useContext(ParentAuthContext);
  if (!context) {
    throw new Error("useParentAuth must be used within a ParentAuthProvider");
  }
  return context;
};
