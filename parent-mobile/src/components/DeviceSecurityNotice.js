import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useLanguage } from "../context/LanguageContext.js";
import { theme } from "../config/theme.js";

export const DeviceSecurityNotice = () => {
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <View style={styles.badgeRow}>
        <Text style={styles.lockIcon}>🛡️</Text>
        <View style={styles.textColumn}>
          <Text style={styles.badgeTitle}>{t("securityNoticeTitle")}</Text>
          <Text style={styles.badgeDesc}>{t("securityNoticeDesc")}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 10,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    padding: 12,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.2)",
    gap: 10,
  },
  lockIcon: {
    fontSize: 20,
  },
  textColumn: {
    flex: 1,
  },
  badgeTitle: {
    color: theme.colors.successText,
    fontSize: theme.typography.xs,
    fontWeight: "800",
  },
  badgeDesc: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
});
