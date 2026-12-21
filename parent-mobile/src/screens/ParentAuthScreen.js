import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Image,
} from "react-native";
import { theme } from "../config/theme.js";
import { useLanguage } from "../context/LanguageContext.js";
import { useParentAuth } from "../context/ParentAuthContext.js";
import { LanguageToggle } from "../components/LanguageToggle.js";

export const ParentAuthScreen = () => {
  const { t, isTelugu } = useLanguage();
  const { verifyIdentity, login } = useParentAuth();

  const [username, setUsername] = useState("24F81A0531");
  const [phone, setPhone] = useState("+918019797340");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState(null); // { student, simStatus, simCheck }
  const [errorMessage, setErrorMessage] = useState("");

  // SIM Security Alert Modal State
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [securityModalText, setSecurityModalText] = useState("");

  const handleVerifyIdentity = async () => {
    if (!username || !username.trim()) {
      setErrorMessage(t("invalidRollNo"));
      return;
    }

    if (!phone || phone.replace(/\D/g, "").slice(-10).length < 10) {
      setErrorMessage(t("invalidPhone"));
      return;
    }

    setVerifying(true);
    setErrorMessage("");
    setVerifiedInfo(null);

    try {
      const res = await verifyIdentity({
        username: username.trim(),
        phone: phone.trim(),
      });
      if (res && res.verified) {
        setVerifiedInfo(res);
      }
    } catch (err) {
      if (
        err.errorCode === "SIM_NUMBER_MISMATCH" ||
        err.errorCode === "NO_SIM_CARD" ||
        err.errorCode === "SIM_PERMISSION_REQUIRED"
      ) {
        setSecurityModalText(err.message);
        setShowSecurityModal(true);
      } else {
        setErrorMessage(
          err.message ||
          (isTelugu
            ? "రోల్ నంబర్ మరియు మొబైల్ నంబర్ నిర్ధారణ విఫలమైంది."
            : "Could not verify Roll No and parent mobile number.")
        );
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleLogin = async () => {
    if (!verifiedInfo) {
      await handleVerifyIdentity();
      return;
    }

    if (!password || !password.trim()) {
      setErrorMessage(t("invalidPassword"));
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      await login({
        username: username.trim(),
        phone: phone.trim(),
        password: password.trim(),
        simCheck: verifiedInfo.simCheck || null,
      });
    } catch (err) {
      if (
        err.errorCode === "SIM_NUMBER_MISMATCH" ||
        err.errorCode === "NO_SIM_CARD" ||
        err.errorCode === "SIM_PERMISSION_REQUIRED"
      ) {
        setSecurityModalText(err.message);
        setShowSecurityModal(true);
      } else {
        setErrorMessage(
          err.message ||
          (isTelugu
            ? "లాగిన్ విఫలమైంది. దయచేసి వివరాలు సరిచూసుకోండి."
            : "Login failed. Please check your credentials.")
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const fillJailabdin = () => {
    setUsername("24F81A0531");
    setPhone("+918019797340");
    setPassword("");
    setVerifiedInfo(null);
    setErrorMessage("");
  };

  const fillKeerthana = () => {
    setUsername("24F81A0532");
    setPhone("+917013996678");
    setPassword("");
    setVerifiedInfo(null);
    setErrorMessage("");
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Bar with Language Selector */}
        <View style={styles.topBar}>
          <View style={styles.collegeBadge}>
            <Text style={styles.collegeBadgeText}>GKCE • SULLURPETA</Text>
          </View>
          <LanguageToggle />
        </View>

        {/* Brand Header */}
        <View style={styles.brandContainer}>
          <View style={styles.logoWrapper}>
            <Image
              source={require("../../assets/GKCE-LOGO.png")}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appTitle}>{t("appName")}</Text>
          <Text style={styles.appSubtitle}>{t("appSubtitle")}</Text>
        </View>

        {/* Main Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardHeading}>{t("loginTitle")}</Text>
          <Text style={styles.cardInstruction}>{t("loginSubtitle")}</Text>

          {/* 1. Username / Student Roll No */}
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>{t("usernameLabel")}</Text>
            <TextInput
              style={[styles.input, verifiedInfo && styles.inputLocked]}
              placeholder={t("usernamePlaceholder")}
              placeholderTextColor={theme.colors.textMuted}
              value={username}
              editable={!verifiedInfo}
              onChangeText={(val) => {
                setUsername(val);
                setVerifiedInfo(null);
                setErrorMessage("");
              }}
              autoCapitalize="characters"
            />
          </View>

          {/* 2. Registered Mobile Number */}
          <View style={styles.inputWrapper}>
            <Text style={styles.inputLabel}>{t("phoneLabel")}</Text>
            <View style={styles.phoneInputRow}>
              <View style={styles.countryCodeBox}>
                <Text style={styles.countryCodeText}>🇮🇳 +91</Text>
              </View>
              <TextInput
                style={[styles.phoneInput, verifiedInfo && styles.inputLocked]}
                placeholder="8019797340"
                placeholderTextColor={theme.colors.textMuted}
                value={phone.replace(/^\+91/, "")}
                editable={!verifiedInfo}
                onChangeText={(val) => {
                  const clean = val.replace(/[^0-9]/g, "");
                  setPhone(clean ? `+91${clean}` : "");
                  setVerifiedInfo(null);
                  setErrorMessage("");
                }}
                keyboardType="phone-pad"
                maxLength={10}
              />
            </View>
          </View>

          {/* Verified Step-1 Student + SIM Card Banner */}
          {verifiedInfo?.student && (
            <View style={styles.verifiedBox}>
              <View style={styles.verifiedBoxLeft}>
                <Text style={styles.verifiedTitle}>✓ {t("verifiedBannerTitle")}</Text>
                <Text style={styles.verifiedStudentText}>
                  {verifiedInfo.student.name} ({verifiedInfo.student.rollNo} • {verifiedInfo.student.className})
                </Text>
                <Text style={styles.verifiedSimText}>
                  {verifiedInfo.simStatus?.numberMatchedOnSim
                    ? "🔒 SIM number verified on this device"
                    : verifiedInfo.simStatus?.hasSimCard
                      ? "🔒 Active SIM card detected"
                      : "🔒 Roll No & mobile number verified"}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setVerifiedInfo(null);
                  setPassword("");
                  setErrorMessage("");
                }}
                style={styles.changeBtn}
              >
                <Text style={styles.changeBtnText}>{t("changeDetails")}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* 3. Password (Only after Step 1 Roll No + Parent Number match passes) */}
          {verifiedInfo && (
            <>
              <View style={styles.inputWrapper}>
                <View style={styles.passwordLabelRow}>
                  <Text style={styles.inputLabel}>{t("passwordLabel")}</Text>
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.showHideText}>
                      {showPassword ? `🙈 ${t("hidePassword")}` : `👁️ ${t("showPassword")}`}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder={t("passwordPlaceholder")}
                  placeholderTextColor={theme.colors.textMuted}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    setErrorMessage("");
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
              </View>

              {/* Default Password Hint */}
              <View style={styles.hintBox}>
                <Text style={styles.hintText}>
                  💡 <Text style={styles.boldText}>{t("defaultPasswordHint")}</Text>
                </Text>
              </View>
            </>
          )}

          {/* Error Message Container */}
          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorIcon}>⚠️</Text>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Primary Action Button: Step 1 Verify OR Step 2 Login */}
          {!verifiedInfo ? (
            <TouchableOpacity
              style={[styles.primaryButton, verifying && styles.buttonDisabled]}
              onPress={handleVerifyIdentity}
              disabled={verifying}
              activeOpacity={0.85}
            >
              {verifying ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={theme.colors.white} />
                  <Text style={styles.primaryButtonText}>{t("verifying")}</Text>
                </View>
              ) : (
                <Text style={styles.primaryButtonText}>🔍 {t("verifyBtn")}</Text>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={theme.colors.white} />
                  <Text style={styles.primaryButtonText}>{t("loggingIn")}</Text>
                </View>
              ) : (
                <Text style={styles.primaryButtonText}>🚀 {t("loginBtn")}</Text>
              )}
            </TouchableOpacity>
          )}

          {/* Quick Demo Fill Helpers */}
          <View style={styles.demoButtonsRow}>
            <TouchableOpacity
              style={styles.demoFillButton}
              onPress={fillJailabdin}
              activeOpacity={0.7}
            >
              <Text style={styles.demoFillText}>⚡ SK Jailabdin (8019797340)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.demoFillButton}
              onPress={fillKeerthana}
              activeOpacity={0.7}
            >
              <Text style={styles.demoFillText}>⚡ K. Keerthana (7013996678)</Text>
            </TouchableOpacity>
          </View>

          {/* Security Notice Footer */}
          <View style={styles.securityFooter}>
            <Text style={styles.securityIcon}>🛡️</Text>
            <Text style={styles.securityText}>{t("securityNoticeDesc")}</Text>
          </View>
        </View>
      </ScrollView>

      {/* SIM Verification Alert Modal */}
      <Modal visible={showSecurityModal} transparent={true} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.securityIconBox}>
              <Text style={styles.bigAlertIcon}>🚫</Text>
            </View>
            <Text style={styles.securityAlertTitle}>
              {t("unauthorizedDeviceTitle")}
            </Text>
            <Text style={styles.securityAlertSub}>
              {t("unauthorizedDeviceSubtitle")}
            </Text>

            <View style={styles.alertMessageBox}>
              <Text style={styles.alertMessageText}>
                {securityModalText ||
                  (isTelugu
                    ? "ఈ మొబైల్‌లో నమోదైన తల్లిదండ్రుల SIM నంబర్ సరిపోలలేదు."
                    : "The registered parent mobile number could not be verified on this phone's SIM.")}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.alertDismissBtn}
              onPress={() => setShowSecurityModal(false)}
            >
              <Text style={styles.alertDismissBtnText}>
                {t("unauthorizedDeviceDismiss")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bgDark,
  },
  scrollContainer: {
    padding: 20,
    justifyContent: "center",
    minHeight: "100%",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    marginTop: Platform.OS === "ios" ? 20 : 10,
  },
  collegeBadge: {
    backgroundColor: theme.colors.bgSurface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  collegeBadgeText: {
    color: theme.colors.primaryLight,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  brandContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  logoWrapper: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: theme.colors.bgSurface,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 2,
    borderColor: theme.colors.primaryLight,
    ...theme.shadows.md,
  },
  logoImage: {
    width: 54,
    height: 54,
  },
  appTitle: {
    fontSize: theme.typography.xl,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
    textAlign: "center",
  },
  appSubtitle: {
    fontSize: theme.typography.xs,
    color: theme.colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
  },
  card: {
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.borderRadius.xl,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    ...theme.shadows.lg,
  },
  cardHeading: {
    fontSize: theme.typography.lg,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 4,
  },
  cardInstruction: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 18,
  },
  boldText: {
    fontWeight: "800",
    color: theme.colors.textPrimary,
  },
  inputWrapper: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: theme.typography.xs,
    color: theme.colors.textMuted,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
  },
  passwordLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  showHideText: {
    color: theme.colors.primaryLight,
    fontSize: 12,
    fontWeight: "700",
  },
  phoneInputRow: {
    flexDirection: "row",
    gap: 8,
  },
  countryCodeBox: {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  countryCodeText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.base,
    fontWeight: "800",
  },
  phoneInput: {
    flex: 1,
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    color: theme.colors.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: theme.typography.base,
    fontWeight: "700",
  },
  input: {
    backgroundColor: theme.colors.bgSurface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    color: theme.colors.textPrimary,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: theme.typography.base,
  },
  inputLocked: {
    opacity: 0.72,
  },
  verifiedBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderRadius: theme.borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.35)",
    marginBottom: 14,
    gap: 10,
  },
  verifiedBoxLeft: {
    flex: 1,
    gap: 2,
  },
  verifiedTitle: {
    color: "#34d399",
    fontSize: 12,
    fontWeight: "900",
  },
  verifiedStudentText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  verifiedSimText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  changeBtn: {
    backgroundColor: theme.colors.bgSurface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  changeBtnText: {
    color: theme.colors.primaryLight,
    fontSize: 11,
    fontWeight: "800",
  },
  hintBox: {
    backgroundColor: "rgba(37, 99, 235, 0.08)",
    padding: 10,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
    marginBottom: 14,
  },
  hintText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    ...theme.shadows.md,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  primaryButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: "900",
  },
  demoButtonsRow: {
    marginTop: 12,
    gap: 8,
    alignItems: "center",
  },
  demoFillButton: {
    paddingVertical: 4,
    alignItems: "center",
  },
  demoFillText: {
    color: theme.colors.primaryLight,
    fontSize: 11,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.dangerBg,
    borderRadius: theme.borderRadius.md,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
    gap: 8,
  },
  errorIcon: {
    fontSize: 16,
  },
  errorText: {
    flex: 1,
    color: theme.colors.dangerText,
    fontSize: theme.typography.xs,
    fontWeight: "700",
    lineHeight: 16,
  },
  securityFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderColor,
  },
  securityIcon: {
    fontSize: 16,
  },
  securityText: {
    flex: 1,
    fontSize: 11,
    color: theme.colors.textMuted,
    lineHeight: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: theme.colors.bgCard,
    borderRadius: theme.borderRadius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.borderColor,
  },
  securityIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.dangerBg,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },
  bigAlertIcon: {
    fontSize: 30,
  },
  securityAlertTitle: {
    color: theme.colors.dangerText,
    fontSize: theme.typography.md,
    fontWeight: "900",
    textAlign: "center",
  },
  securityAlertSub: {
    color: theme.colors.textMuted,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 14,
    textTransform: "uppercase",
  },
  alertMessageBox: {
    backgroundColor: theme.colors.dangerBg,
    padding: 14,
    borderRadius: theme.borderRadius.md,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.dangerBorder,
  },
  alertMessageText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.xs,
    lineHeight: 18,
    textAlign: "center",
  },
  alertDismissBtn: {
    backgroundColor: theme.colors.danger,
    paddingVertical: 12,
    borderRadius: theme.borderRadius.md,
    alignItems: "center",
  },
  alertDismissBtnText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: "800",
  },
});
