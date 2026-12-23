import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  AppState,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../config/theme.js";
import { useLanguage } from "../context/LanguageContext.js";
import { useParentAuth } from "../context/ParentAuthContext.js";
import { parentApi } from "../services/parentApi.js";
import { subscribeToAttendanceSyncEvents } from "../services/notificationService.js";
import {
  getCachedWardAttendance,
  saveServerSnapshot,
} from "../services/attendanceCacheService.js";

// Components
import { ParentHeader } from "../components/ParentHeader.js";
import { ChildSelector } from "../components/ChildSelector.js";
import { TodayStatusCard } from "../components/TodayStatusCard.js";
import { AttendanceCard } from "../components/AttendanceCard.js";
import { WeeklyAttendanceStrip } from "../components/WeeklyAttendanceStrip.js";
import { MonthlyBreakdownCard } from "../components/MonthlyBreakdownCard.js";
import { AbsenceHistoryList } from "../components/AbsenceHistoryList.js";
import { ContactCard } from "../components/ContactCard.js";
import { CollegeHelplineCard } from "../components/CollegeHelplineCard.js";
import { DeviceSecurityNotice } from "../components/DeviceSecurityNotice.js";

const formatSyncTime = (isoString) => {
  if (!isoString) return "";
  try {
    const dt = new Date(isoString);
    return dt.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

export const ParentHomeScreen = () => {
  const { t, isTelugu } = useLanguage();
  const {
    parentToken,
    parentProfile,
    wards,
    selectedWard,
    selectWard,
    logout,
  } = useParentAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [attendanceData, setAttendanceData] = useState(null);
  const [contactsData, setContactsData] = useState({});
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);

  const loadCachedIntoState = useCallback(async (wardId) => {
    const cached = await getCachedWardAttendance(wardId);
    if (cached?.attendance) {
      setAttendanceData(cached.attendance);
      setContactsData(cached.contacts || {});
      setLastSyncedAt(cached.lastSyncedAt || "");
      return cached;
    }
    return null;
  }, []);

  const fetchAttendance = useCallback(
    async (wardId, { showLoadingIfEmpty = true } = {}) => {
      if (!wardId || !parentToken) {
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const existingCache = await loadCachedIntoState(wardId);
      if (existingCache) {
        setLoading(false);
      } else if (showLoadingIfEmpty) {
        setLoading(true);
      }

      try {
        const response = await parentApi.getWardAttendance(wardId, parentToken);
        if (response.success) {
          const saved = await saveServerSnapshot({
            studentId: wardId,
            attendance: response.attendance,
            contacts: response.contacts || {},
          });
          setAttendanceData(saved?.attendance || response.attendance);
          setContactsData(saved?.contacts || response.contacts || {});
          setLastSyncedAt(saved?.lastSyncedAt || new Date().toISOString());
          setIsOfflineFallback(false);
        }
      } catch (err) {
        const fallbackCache = (await loadCachedIntoState(wardId)) || existingCache;
        if (fallbackCache) {
          setIsOfflineFallback(true);
        } else {
          console.warn("[ParentHome] Fetch error without cache:", err?.message || err);
          Alert.alert(
            isTelugu ? "సమాచారం లోడ్ కాలేదు" : "Unable to load attendance",
            err.message,
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [parentToken, isTelugu, loadCachedIntoState],
  );

  useEffect(() => {
    if (selectedWard?.id) {
      fetchAttendance(selectedWard.id);
    }
  }, [selectedWard, fetchAttendance]);

  // Listen for FCM push/data sync events and foreground resume
  useEffect(() => {
    const unsubscribe = subscribeToAttendanceSyncEvents({
      onSyncUpdate: (updatedCache) => {
        if (updatedCache && String(updatedCache.studentId) === String(selectedWard?.id)) {
          setAttendanceData(updatedCache.attendance);
          setContactsData(updatedCache.contacts || {});
          setLastSyncedAt(updatedCache.lastSyncedAt || "");
        }
      },
    });

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && selectedWard?.id) {
        fetchAttendance(selectedWard.id, { showLoadingIfEmpty: false });
      }
    });

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [fetchAttendance, selectedWard]);

  const onRefresh = () => {
    setRefreshing(true);
    if (selectedWard?.id) {
      fetchAttendance(selectedWard.id, { showLoadingIfEmpty: false });
    } else {
      setRefreshing(false);
    }
  };

  const formattedSyncTime = formatSyncTime(lastSyncedAt);

  return (
    <View style={styles.container}>
      {/* Top Header with Menu Button */}
      <ParentHeader
        onLogout={logout}
        onRefreshPress={onRefresh}
        parentPhone={parentProfile?.phone || selectedWard?.parentPhone}
        selectedWardName={selectedWard?.name}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primaryLight}
            colors={[theme.colors.primaryLight]}
          />
        }
      >
        {/* Child Profile & Multi-Ward Selector */}
        <ChildSelector
          wards={wards}
          selectedWard={selectedWard}
          onSelectWard={selectWard}
          parentPhone={parentProfile?.phone || selectedWard?.parentPhone}
        />

        {/* Subtle Sync / Offline Cache Status Pill */}
        {Boolean(formattedSyncTime) && (
          <View style={[styles.syncStrip, isOfflineFallback && styles.syncStripOffline]}>
            <Ionicons
              name={isOfflineFallback ? "cloud-offline-outline" : "cloud-done-outline"}
              size={14}
              color={isOfflineFallback ? theme.colors.warningText : theme.colors.successText}
            />
            <Text style={[styles.syncText, isOfflineFallback && styles.syncTextOffline]}>
              {isOfflineFallback
                ? isTelugu
                  ? `ఆఫ్‌లైన్ సేవ్ చేసిన డేటా • చివరి అప్‌డేట్: ${formattedSyncTime}`
                  : `Offline saved month data • Last synced: ${formattedSyncTime}`
                : isTelugu
                  ? `1 నెల హాజరు సేవ్ చేయబడింది • ${formattedSyncTime}`
                  : `1-month data synced • ${formattedSyncTime}`}
            </Text>
          </View>
        )}

        {/* Loading Indicator */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingText}>{t("loadingData")}</Text>
          </View>
        ) : attendanceData ? (
          <View>
            {/* 1. Today's Attendance Status (Immediate Answer for Parents) */}
            <TodayStatusCard weeklyData={attendanceData.weeklyStrip || []} />

            {/* 2. Primary Attendance Score & Standing Card */}
            <AttendanceCard attendance={attendanceData} />

            {/* 3. Last 7 Days Weekly Trail */}
            <WeeklyAttendanceStrip weeklyData={attendanceData.weeklyStrip || []} />

            {/* 4. Monthly Performance Breakdown */}
            <MonthlyBreakdownCard monthlyData={attendanceData.monthlyBreakdown || []} />

            {/* 5. Absence History Record (Missed Classes) */}
            <AbsenceHistoryList absences={attendanceData.recentAbsences || []} />

            {/* 6. Direct Teacher & HOD Contact Card (Call/SMS/Email) */}
            <ContactCard contacts={contactsData} studentName={selectedWard?.name} />

            {/* 7. College Office Helpline */}
            <CollegeHelplineCard />

            {/* 8. Device Hardware Security Notice */}
            <DeviceSecurityNotice />
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>{t("noRecordsFound")}</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bgDark,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  syncStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.successBg,
    borderColor: theme.colors.successBorder,
    borderWidth: 1,
    borderRadius: theme.borderRadius.md,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 8,
  },
  syncStripOffline: {
    backgroundColor: theme.colors.warningBg,
    borderColor: theme.colors.warningBorder,
  },
  syncText: {
    flex: 1,
    color: theme.colors.successText,
    fontSize: 11,
    fontWeight: "700",
  },
  syncTextOffline: {
    color: theme.colors.warningText,
  },
  loadingContainer: {
    paddingVertical: 80,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.sm,
    fontWeight: "600",
  },
  emptyContainer: {
    paddingVertical: 80,
    alignItems: "center",
    paddingHorizontal: 20,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.base,
    textAlign: "center",
    lineHeight: 22,
  },
});
