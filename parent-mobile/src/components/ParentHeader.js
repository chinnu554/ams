import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Modal,
  Pressable,
  Platform,
  StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLanguage } from "../context/LanguageContext.js";
import { LanguageToggle } from "./LanguageToggle.js";
import { theme } from "../config/theme.js";

export const ParentHeader = ({
  onLogout = () => {},
  onRefreshPress,
  parentPhone,
  selectedWardName,
}) => {
  const { t } = useLanguage();
  const [menuVisible, setMenuVisible] = useState(false);

  const handleLogoutPress = () => {
    setMenuVisible(false);
    Alert.alert(
      t("logoutConfirmTitle"),
      t("logoutConfirmMessage"),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("logout"), style: "destructive", onPress: onLogout },
      ],
    );
  };

  const handleMenuRefresh = () => {
    setMenuVisible(false);
    if (onRefreshPress) onRefreshPress();
  };

  return (
    <>
      <View style={styles.header}>
        <View style={styles.leftRow}>
          <View style={styles.logoFrame}>
            <Image
              source={require("../../assets/GKCE-LOGO.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <View style={styles.titleColumn}>
            <Text style={styles.collegeName} numberOfLines={1}>
              {t("collegeShort")}
            </Text>
            <Text style={styles.portalTag} numberOfLines={1}>
              {t("portalTag")}
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity
            style={[styles.iconBtn, styles.menuBtn]}
            onPress={() => setMenuVisible(true)}
            activeOpacity={0.75}
            accessibilityLabel={t("menu")}
          >
            <Ionicons name="menu" size={22} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Menu Sheet Modal */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuVisible(false)}>
          <Pressable style={styles.menuSheet} onPress={(e) => e.stopPropagation()}>
            {/* Sheet Top Row */}
            <View style={styles.menuHeader}>
              <View style={styles.menuBrandRow}>
                <View style={styles.menuLogoFrame}>
                  <Image
                    source={require("../../assets/GKCE-LOGO.png")}
                    style={styles.menuLogo}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.menuTitleWrap}>
                  <Text style={styles.menuTitle}>{t("menu")}</Text>
                  {(selectedWardName || parentPhone) ? (
                    <Text style={styles.menuSubtitle} numberOfLines={1}>
                      {[selectedWardName, parentPhone].filter(Boolean).join(" • ")}
                    </Text>
                  ) : (
                    <Text style={styles.menuSubtitle} numberOfLines={1}>
                      {t("portalTag")}
                    </Text>
                  )}
                </View>
              </View>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setMenuVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Menu Action Items */}
            {onRefreshPress && (
              <View style={styles.menuItems}>
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={handleMenuRefresh}
                  activeOpacity={0.75}
                >
                  <View style={[styles.menuRowIcon, { backgroundColor: theme.colors.primaryMuted }]}>
                    <Ionicons name="refresh-outline" size={18} color={theme.colors.primaryLight} />
                  </View>
                  <Text style={styles.menuRowLabel}>{t("refreshData")}</Text>
                  <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              </View>
            )}

            {/* Language Switcher Section */}
            <View style={styles.languageSection}>
              <View style={styles.languageLabelRow}>
                <Ionicons name="language-outline" size={16} color={theme.colors.primaryLight} />
                <Text style={styles.languageSectionLabel}>{t("languageLabel")}</Text>
              </View>
              <View style={styles.languageToggleWrap}>
                <LanguageToggle />
              </View>
            </View>

            {/* Log Out Button */}
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={handleLogoutPress}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={18} color={theme.colors.dangerText} />
              <Text style={styles.logoutBtnText}>{t("logout")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const topPadding = Platform.OS === "ios"
  ? 52
  : Math.max((StatusBar.currentHeight || 0) + 12, 16);

const styles = StyleSheet.create({
  header: {
    backgroundColor: theme.colors.bgCard,
    paddingTop: topPadding,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderColor,
    gap: 12,
    ...theme.shadows.sm,
  },
  leftRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  logoFrame: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: theme.colors.white,
    alignItems: "center",
    justifyContent: "center",
    padding: 3,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  titleColumn: {
    flex: 1,
    justifyContent: "center",
    minWidth: 0,
  },
  collegeName: {
    color: theme.colors.primaryLight,
    fontSize: theme.typography.sm,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  portalTag: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 1,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    position: "relative",
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: theme.colors.bgSurface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  menuBtn: {
    backgroundColor: theme.colors.bgElevated,
    borderColor: theme.colors.borderLight,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 10, 22, 0.72)",
    justifyContent: "flex-start",
    paddingTop: topPadding + 8,
    paddingHorizontal: 16,
  },
  menuSheet: {
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.borderRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    gap: 14,
    ...theme.shadows.lg,
  },
  menuHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderColor,
  },
  menuBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  menuLogoFrame: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: theme.colors.white,
    padding: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLogo: {
    width: "100%",
    height: "100%",
  },
  menuTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  menuTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.base,
    fontWeight: "800",
  },
  menuSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: theme.colors.bgSurface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  menuItems: {
    gap: 8,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    gap: 10,
  },
  menuRowIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  menuRowLabel: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sm,
    fontWeight: "700",
  },
  languageSection: {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    gap: 10,
  },
  languageLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  languageSectionLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.xs,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  languageToggleWrap: {
    alignItems: "flex-start",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.dangerBg,
    borderRadius: theme.borderRadius.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    gap: 8,
  },
  logoutBtnText: {
    color: theme.colors.dangerText,
    fontSize: theme.typography.sm,
    fontWeight: "800",
  },
});
