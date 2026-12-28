import * as SecureStore from "expo-secure-store";
import * as LocalAuthentication from "expo-local-authentication";
import * as Application from "expo-application";

// The biometric token lives in the Keychain behind .biometryCurrentSet (what
// requireAuthentication uses on iOS): only Face ID / Touch ID can read it, never the
// passcode, and adding a face or fingerprint makes it unreadable. Never log it.
const TOKEN_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
  requireAuthentication: true,
};

// Readable without a prompt, to decide which login screen to open
const FLAG_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const KEYS = {
  token: "biometric_token",
  enabled: "biometric_enabled",
  // Keychain items can survive deleting the app, so the install they belong to is recorded
  installTime: "biometric_install_time",
};

export type BiometricLabel = "Face ID" | "Touch ID";

export interface BiometricSupport {
  // Hardware present and a face or fingerprint enrolled
  available: boolean;
  label: BiometricLabel;
}

export const getBiometricSupport = async (): Promise<BiometricSupport> => {
  try {
    const [hasHardware, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return {
      available: hasHardware && enrolled,
      label: types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        ? "Face ID"
        : "Touch ID",
    };
  } catch (error) {
    console.warn("Couldn't check biometric support:", error);
    return { available: false, label: "Face ID" };
  }
};

export const isBiometricEnabled = async (): Promise<boolean> => {
  try {
    return (await SecureStore.getItemAsync(KEYS.enabled, FLAG_OPTIONS)) === "1";
  } catch {
    return false;
  }
};

const getInstallTime = async () =>
  String((await Application.getInstallationTimeAsync()).getTime());

// Saving to the Keychain shows no prompt on iOS, so this confirms the user (and makes iOS
// ask for Face ID permission) before turning biometric login on
export const confirmBiometric = async (promptMessage: string) => {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    disableDeviceFallback: true,
    // Hides "Enter Password"
    fallbackLabel: "",
    cancelLabel: "Cancel",
  });
  return result.success;
};

export const saveBiometricToken = async (token: string) => {
  await SecureStore.setItemAsync(KEYS.token, token, TOKEN_OPTIONS);
  await SecureStore.setItemAsync(KEYS.installTime, await getInstallTime(), FLAG_OPTIONS);
  await SecureStore.setItemAsync(KEYS.enabled, "1", FLAG_OPTIONS);
};

export const clearBiometric = async () => {
  try {
    await SecureStore.deleteItemAsync(KEYS.token, TOKEN_OPTIONS);
    await SecureStore.deleteItemAsync(KEYS.enabled, FLAG_OPTIONS);
    await SecureStore.deleteItemAsync(KEYS.installTime, FLAG_OPTIONS);
  } catch (error) {
    console.error("Failed to clear biometric login:", error);
  }
};

// Run once at launch: a token left behind by an earlier install is cleared
export const resetBiometricIfReinstalled = async () => {
  try {
    if (!(await isBiometricEnabled())) return;
    const saved = await SecureStore.getItemAsync(KEYS.installTime, FLAG_OPTIONS);
    if (saved !== (await getInstallTime())) await clearBiometric();
  } catch (error) {
    console.warn("Couldn't check for a reinstall:", error);
  }
};

export type BiometricReadResult =
  | { status: "ok"; token: string }
  | { status: "cancelled" }
  // Too many failed attempts; the token is kept
  | { status: "lockout" }
  // Face or fingerprints changed, so the Keychain no longer returns the token
  | { status: "gone" }
  | { status: "error" };

// Lockout still counts as enrolled, but no longer passes the biometric policy
const isLockedOut = async () => {
  try {
    const [enrolled, level] = await Promise.all([
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
    ]);
    return enrolled && level < LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK;
  } catch {
    return false;
  }
};

// Shows the Face ID / Touch ID prompt
export const readBiometricToken = async (
  authenticationPrompt: string
): Promise<BiometricReadResult> => {
  try {
    const token = await SecureStore.getItemAsync(KEYS.token, {
      ...TOKEN_OPTIONS,
      authenticationPrompt,
    });
    return token ? { status: "ok", token } : { status: "gone" };
  } catch (error: any) {
    if (/cancel/i.test(String(error?.message ?? error))) {
      return { status: "cancelled" };
    }
    if (await isLockedOut()) return { status: "lockout" };
    console.warn("Biometric read failed:", error?.message ?? error);
    return { status: "error" };
  }
};
