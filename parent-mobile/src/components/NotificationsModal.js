import React from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { theme } from "../config/theme.js";
import { useLanguage } from "../context/LanguageContext.js";

const formatAlertTime = (isoString) => {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    return d.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

export const NotificationsModal = ({
  visible,
  notifications = [],
  unreadCount = 0,
  loading = false,
  onMarkRead,
  onMarkAllRead,
  onClose,
}) => {
  const { t } = useLanguage();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>🔔 {t("notificationsTitle")}</Text>
              <Text style={styles.subtitle}>
                {unreadCount > 0
                  ? t("notificationsUnread", { count: unreadCount })
                  : t("notificationsAllCaughtUp")}
              </Text>
            </View>
            <View style={styles.headerActions}>
              {unreadCount > 0 && (
                <TouchableOpacity style={styles.markAllBtn} onPress={onMarkAllRead}>
                  <Text style={styles.markAllText}>{t("markAllRead")}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                <Text style={styles.closeText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={theme.colors.primaryLight} />
            </View>
          ) : notifications.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTitle}>{t("noNotificationsTitle")}</Text>
              <Text style={styles.emptyDesc}>{t("noNotificationsDesc")}</Text>
            </View>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {notifications.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.itemCard, !item.isRead && styles.itemCardUnread]}
                  onPress={() => {
                    if (!item.isRead && onMarkRead) onMarkRead(item.id);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.itemTopRow}>
                    <View style={styles.itemTitleRow}>
                      {!item.isRead && <View style={styles.unreadDot} />}
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                    <Text style={styles.itemTime}>{formatAlertTime(item.createdAt)}</Text>
                  </View>

                  <Text style={styles.itemMessage}>{item.message}</Text>

                  <View style={styles.itemMetaRow}>
                    <Text style={styles.itemMetaTag}>
                      {item.rollNo ? `${item.rollNo} • ` : ""}
                      {item.className}
                    </Text>
                    {!item.isRead && <Text style={styles.newPill}>NEW</Text>}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: theme.colors.bgCard,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: "82%",
    paddingBottom: 24,
    borderTopWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderColor,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.md,
    fontWeight: "900",
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  markAllBtn: {
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.full,
  },
  markAllText: {
    color: theme.colors.primaryLight,
    fontSize: 11,
    fontWeight: "800",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.colors.bgSurface,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: "800",
  },
  centerBox: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyIcon: {
    fontSize: 32,
  },
  emptyTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.base,
    fontWeight: "800",
  },
  emptyDesc: {
    color: theme.colors.textMuted,
    fontSize: theme.typography.xs,
    textAlign: "center",
    lineHeight: 18,
  },
  list: {
    padding: 16,
  },
  itemCard: {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    gap: 6,
  },
  itemCardUnread: {
    backgroundColor: theme.colors.dangerBg,
    borderColor: theme.colors.dangerBorder,
  },
  itemTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  itemTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.danger,
  },
  itemTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sm,
    fontWeight: "800",
    flex: 1,
  },
  itemTime: {
    color: theme.colors.textMuted,
    fontSize: 10,
  },
  itemMessage: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  itemMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  itemMetaTag: {
    color: theme.colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
  },
  newPill: {
    backgroundColor: theme.colors.danger,
    color: theme.colors.white,
    fontSize: 9,
    fontWeight: "900",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
  },
});
