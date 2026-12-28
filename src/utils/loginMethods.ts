import { registerBiometric, revokeBiometric, revokePin } from "./pimsApi";
import { buildDeviceInfo } from "./deviceInfo";
import {
  BiometricLabel,
  clearBiometric,
  confirmBiometric,
  isBiometricEnabled,
  saveBiometricToken,
} from "./biometricStorage";
import {
  clearPinRegistration,
  getDeviceId,
  getPinRegistration,
} from "./pinStorage";

// One quick-login method per device: turning on biometrics turns off the PIN, and
// setting up a PIN turns off biometrics.

const NOT_TURNED_ON = "Biometric login wasn't turned on. Please try again.";

export type TurnOnResult = { success: true } | { success: false; message: string };

export const turnOnBiometric = async (
  authToken: string,
  label: BiometricLabel
): Promise<TurnOnResult> => {
  if (!(await confirmBiometric(`Turn on ${label} login`))) {
    return { success: false, message: NOT_TURNED_ON };
  }

  const deviceInfo = await buildDeviceInfo();
  const registered = await registerBiometric(authToken, deviceInfo);
  if (!registered.success) return registered;

  try {
    await saveBiometricToken(registered.biometricToken);
  } catch (error) {
    console.error("Couldn't store biometric token:", error);
    await clearBiometric();
    await revokeBiometric(authToken, deviceInfo.deviceId);
    return { success: false, message: NOT_TURNED_ON };
  }

  // Forget the PIN locally only once the server confirms it's revoked
  const pin = await getPinRegistration();
  if (pin) {
    const revoked = await revokePin(authToken, pin.deviceId);
    if (revoked.success) {
      await clearPinRegistration();
    } else {
      console.warn("PIN not revoked after turning on biometrics:", revoked.message);
    }
  }

  return { success: true };
};

// From the side menu: the token is deleted only if the server confirms
export const turnOffBiometric = async (authToken: string) => {
  const result = await revokeBiometric(authToken, await getDeviceId());
  if (result.success) await clearBiometric();
  return result;
};

// After a PIN is saved. A failed revoke here is only logged.
export const removeBiometricForPin = async (authToken: string) => {
  if (!(await isBiometricEnabled())) return;
  await clearBiometric();
  const result = await revokeBiometric(authToken, await getDeviceId());
  if (!result.success) {
    console.warn("Biometric not revoked after PIN setup:", result.message);
  }
};
