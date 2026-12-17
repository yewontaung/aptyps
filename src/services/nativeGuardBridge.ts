import {
  NativeEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import * as Location from 'expo-location';

export type NativeDistressPayload = {
  reason: 'voice' | 'motion';
  timestamp: number;
};

interface EchoGuardNativeInterface {
  startService(thresholdG: number): Promise<boolean>;
  stopService(): Promise<boolean>;
  updateThreshold(thresholdG: number): void;
  pauseMicMonitoring(): void;
  resumeMicMonitoring(): void;
  confirmUiCountdownStarted(): void;
  cancelNativeCountdown(): void;
  consumePendingTrigger(): Promise<NativeDistressPayload | null>;
  setLockScreenAlertMode(enabled: boolean): void;
  isIgnoringBatteryOptimizations(): Promise<boolean>;
  requestBatteryOptimizationExemption(): Promise<boolean>;
  sendDirectSms(phoneNumbers: string[], message: string): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const nativeModule = NativeModules.EchoGuardModule as
  | EchoGuardNativeInterface
  | undefined;

export function isNativeGuardAvailable(): boolean {
  return Platform.OS === 'android' && Boolean(nativeModule);
}

export async function requestAllAndroidGuardPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const permsToAsk = [
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      PermissionsAndroid.PERMISSIONS.SEND_SMS,
    ];

    const postNotif = (PermissionsAndroid.PERMISSIONS as Record<string, string>)
      .POST_NOTIFICATIONS;
    if (postNotif) {
      permsToAsk.push(postNotif as (typeof permsToAsk)[number]);
    }

    const results = await PermissionsAndroid.requestMultiple(permsToAsk);
    const hasLoc =
      results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED ||
      results[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;
    const hasMic =
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
      PermissionsAndroid.RESULTS.GRANTED;

    // Android 11+ requires background location permission after foreground location
    if (hasLoc) {
      await Location.requestBackgroundPermissionsAsync().catch(() => {});
    }

    return hasLoc || hasMic;
  } catch {
    return false;
  }
}

export async function startNativeGuardService(
  thresholdG = 2.8
): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.startService(thresholdG);
  } catch {
    return false;
  }
}

export async function stopNativeGuardService(): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.stopService();
  } catch {
    return false;
  }
}

export function updateNativeThreshold(thresholdG: number): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.updateThreshold(thresholdG);
  } catch {
    // Ignore
  }
}

export function pauseNativeMic(): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.pauseMicMonitoring();
  } catch {
    // Ignore
  }
}

export function resumeNativeMic(): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.resumeMicMonitoring();
  } catch {
    // Ignore
  }
}

export function confirmNativeUiCountdown(): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.confirmUiCountdownStarted();
  } catch {
    // Ignore
  }
}

export function cancelNativeCountdown(): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.cancelNativeCountdown();
  } catch {
    // Ignore
  }
}

export async function consumePendingNativeTrigger(): Promise<NativeDistressPayload | null> {
  if (!isNativeGuardAvailable() || !nativeModule) return null;
  try {
    return await nativeModule.consumePendingTrigger();
  } catch {
    return null;
  }
}

export function setLockScreenAlertMode(enabled: boolean): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.setLockScreenAlertMode(enabled);
  } catch {
    // Ignore
  }
}

export async function isIgnoringBatteryOptimizations(): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return true;
  try {
    return await nativeModule.isIgnoringBatteryOptimizations();
  } catch {
    return true;
  }
}

export async function requestBatteryOptimizationExemption(): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.requestBatteryOptimizationExemption();
  } catch {
    return false;
  }
}

export async function sendDirectNativeSms(
  phoneNumbers: string[],
  message: string
): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  const cleaned = phoneNumbers.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length === 0) return false;
  try {
    return await nativeModule.sendDirectSms(cleaned, message);
  } catch {
    return false;
  }
}

export function subscribeNativeGuardEvents(
  onDistress: (payload: NativeDistressPayload) => void,
  onCancelled?: () => void
): () => void {
  if (!isNativeGuardAvailable() || !nativeModule) {
    return () => {};
  }
  const emitter = new NativeEventEmitter(nativeModule);
  const subDistress = emitter.addListener(
    'EchoGuardNativeDistress',
    (rawPayload: unknown) => {
      const payload = rawPayload as NativeDistressPayload | undefined;
      if (payload?.reason) {
        onDistress(payload);
      }
    }
  );
  const subCancel = emitter.addListener('EchoGuardNativeCancelled', () => {
    onCancelled?.();
  });

  return () => {
    subDistress.remove();
    subCancel.remove();
  };
}
