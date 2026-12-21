const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
  AndroidConfig,
} = require("expo/config-plugins");

const buildSimVerificationModuleKt = (packageName) => `package ${packageName}

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class SimVerificationModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "SimVerification"

  @ReactMethod
  fun getDeviceHardwareId(promise: Promise) {
    try {
      val androidId = Settings.Secure.getString(
        reactContext.contentResolver,
        Settings.Secure.ANDROID_ID
      ) ?: ""
      promise.resolve(androidId)
    } catch (e: Exception) {
      promise.reject("DEVICE_ID_ERROR", e.message, e)
    }
  }

  @SuppressLint("MissingPermission", "HardwareIds")
  @Suppress("DEPRECATION")
  @ReactMethod
  fun getSimStatus(promise: Promise) {
    try {
      val hasPhoneState = ContextCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.READ_PHONE_STATE
      ) == PackageManager.PERMISSION_GRANTED

      val hasPhoneNumbers = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        ContextCompat.checkSelfPermission(
          reactContext,
          Manifest.permission.READ_PHONE_NUMBERS
        ) == PackageManager.PERMISSION_GRANTED
      } else {
        hasPhoneState
      }

      if (!hasPhoneState && !hasPhoneNumbers) {
        val result = Arguments.createMap().apply {
          putBoolean("permissionGranted", false)
          putBoolean("hasSimCard", false)
          putArray("simNumbers", Arguments.createArray())
          putArray("simSubscriptionIds", Arguments.createArray())
        }
        promise.resolve(result)
        return
      }

      val telephonyManager =
        reactContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
      val subscriptionManager =
        reactContext.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager

      val numbersSet = LinkedHashSet<String>()
      val subIdsSet = LinkedHashSet<String>()
      var hasSimCard = telephonyManager?.simState == TelephonyManager.SIM_STATE_READY

      try {
        val activeSubs = subscriptionManager?.activeSubscriptionInfoList
        if (activeSubs != null && activeSubs.isNotEmpty()) {
          hasSimCard = true
          for (sub in activeSubs) {
            subIdsSet.add(sub.subscriptionId.toString())
            val rawNum = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              subscriptionManager.getPhoneNumber(sub.subscriptionId)
            } else {
              sub.number
            }
            if (!rawNum.isNullOrBlank()) {
              numbersSet.add(rawNum.trim())
            }
          }
        }
      } catch (_: SecurityException) {
        // Ignore if carrier/OS restricts subscription info
      }

      if (numbersSet.isEmpty() && telephonyManager != null) {
        try {
          val line1 = telephonyManager.line1Number
          if (!line1.isNullOrBlank()) {
            numbersSet.add(line1.trim())
          }
        } catch (_: SecurityException) {
          // Ignore if OS restricts line1Number
        }
      }

      val numbersArr = Arguments.createArray()
      for (n in numbersSet) {
        numbersArr.pushString(n)
      }

      val subIdsArr = Arguments.createArray()
      for (id in subIdsSet) {
        subIdsArr.pushString(id)
      }

      val result = Arguments.createMap().apply {
        putBoolean("permissionGranted", true)
        putBoolean("hasSimCard", hasSimCard)
        putArray("simNumbers", numbersArr)
        putArray("simSubscriptionIds", subIdsArr)
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("SIM_STATUS_ERROR", e.message, e)
    }
  }
}
`;

const buildSimVerificationPackageKt = (packageName) => `package ${packageName}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class SimVerificationPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(SimVerificationModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

const withSimVerification = (config) => {
  config = withAndroidManifest(config, (mod) => {
    AndroidConfig.Permissions.ensurePermissions(mod.modResults, [
      "android.permission.READ_PHONE_STATE",
      "android.permission.READ_PHONE_NUMBERS",
    ]);
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    const contents = mod.modResults.contents;
    if (!contents.includes("SimVerificationPackage()")) {
      mod.modResults.contents = contents.replace(
        "PackageList(this).packages.apply {",
        "PackageList(this).packages.apply {\n          add(SimVerificationPackage())"
      );
    }
    return mod;
  });

  config = withDangerousMod(config, [
    "android",
    async (mod) => {
      const packageName =
        mod.android?.package || "com.college.attendancemanagement.parent";
      const packagePath = packageName.replace(/\./g, path.sep);
      const targetDir = path.join(
        mod.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "java",
        packagePath
      );
      await fs.promises.mkdir(targetDir, { recursive: true });
      await fs.promises.writeFile(
        path.join(targetDir, "SimVerificationModule.kt"),
        buildSimVerificationModuleKt(packageName),
        "utf8"
      );
      await fs.promises.writeFile(
        path.join(targetDir, "SimVerificationPackage.kt"),
        buildSimVerificationPackageKt(packageName),
        "utf8"
      );
      return mod;
    },
  ]);

  return config;
};

module.exports = withSimVerification;
