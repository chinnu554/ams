import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  AppState,
} from "react-native";
import { theme } from "../config/theme.js";
import { useLanguage } from "../context/LanguageContext.js";
import { useParentAuth } from "../context/ParentAuthContext.js";
import { parentApi } from "../services/parentApi.js";
import { subscribeToNotificationEvents } from "../services/notificationService.js";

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
import { NotificationsModal } from "../components/NotificationsModal.js";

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
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!parentToken) return;
    try {
      const res = await parentApi.getNotifications(parentToken);
      if (res?.success) {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } catch (err) {
      console.warn("[ParentHome] Notifications fetch error:", err?.message || err);
    }
  }, [parentToken]);

  const fetchAttendance = useCallback(
    async (wardId) => {
      if (!wardId || !parentToken) return;
      try {
        const response = await parentApi.getWardAttendance(wardId, parentToken);
        if (response.success) {
          setAttendanceData(response.attendance);
          setContactsData(response.contacts || {});
        }
      } catch (err) {
        console.error("[ParentHome] Fetch error:", err);
        Alert.alert(
          isTelugu ? "సమాచారం లోడ్ కాలేదు" : "Unable to load attendance",
          err.message
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [parentToken, isTelugu]
  );

  useEffect(() => {
    if (selectedWard?.id) {
      setLoading(true);
      fetchAttendance(selectedWard.id);
    }
  }, [selectedWard, fetchAttendance]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Listen for incoming real-time push notifications and foreground app resume
  useEffect(() => {
    const unsubscribe = subscribeToNotificationEvents({
      onReceive: () => {
        fetchNotifications();
        if (selectedWard?.id) fetchAttendance(selectedWard.id);
      },
      onRespond: () => {
        fetchNotifications();
        setShowNotificationsModal(true);
      },
    });

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        fetchNotifications();
        if (selectedWard?.id) fetchAttendance(selectedWard.id);
      }
    });

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [fetchNotifications, fetchAttendance, selectedWard]);

  const handleOpenNotifications = async () => {
    setShowNotificationsModal(true);
    setLoadingNotifications(true);
    try {
      await fetchNotifications();
    } finally {
      setLoadingNotifications(false);
    }
  };

  const handleMarkNotificationRead = async (id) => {
    if (!parentToken) return;
    try {
      const res = await parentApi.markNotificationRead(id, parentToken);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      if (res?.unreadCount !== undefined) setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!parentToken) return;
    try {
      await parentApi.markAllNotificationsRead(parentToken);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
    if (selectedWard?.id) {
      fetchAttendance(selectedWard.id);
    } else {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Header with Branding, Notifications Bell & Language Switcher */}
      <ParentHeader
        onLogout={logout}
        unreadCount={unreadCount}
        onNotificationsPress={handleOpenNotifications}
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

        {/* Unread Absence Alert Banner */}
        {unreadCount > 0 && (
          <TouchableOpacity
            style={styles.alertBanner}
            onPress={handleOpenNotifications}
            activeOpacity={0.85}
          >
            <Text style={styles.alertBannerIcon}>📢</Text>
            <View style={styles.alertBannerTextWrap}>
              <Text style={styles.alertBannerTitle}>
                {t("notificationsUnread", { count: unreadCount })}
              </Text>
              <Text style={styles.alertBannerSub} numberOfLines={1}>
                {notifications[0]?.message || t("notificationsTapToView")}
              </Text>
            </View>
            <Text style={styles.alertBannerCta}>View →</Text>
          </TouchableOpacity>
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

      <NotificationsModal
        visible={showNotificationsModal}
        notifications={notifications}
        unreadCount={unreadCount}
        loading={loadingNotifications}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onClose={() => setShowNotificationsModal(false)}
      />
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
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.dangerBg,
    borderColor: theme.colors.dangerBorder,
    borderWidth: 1,
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    gap: 10,
  },
  alertBannerIcon: {
    fontSize: 20,
  },
  alertBannerTextWrap: {
    flex: 1,
  },
  alertBannerTitle: {
    color: theme.colors.dangerText,
    fontSize: theme.typography.xs,
    fontWeight: "900",
  },
  alertBannerSub: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  alertBannerCta: {
    color: theme.colors.dangerText,
    fontSize: 11,
    fontWeight: "800",
  },
});
