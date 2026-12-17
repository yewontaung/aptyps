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
  startService(
    thresholdG: number,
    sensorEnabled: boolean,
    circleActive: boolean,
    roomCode: string,
    deviceId: string
  ): Promise<boolean>;
  stopService(): Promise<boolean>;
  updateConfig(
    thresholdG: number,
    circleActive: boolean,
    roomCode: string,
    deviceId: string
  ): void;
  showRescuerNotification(title: string, body: string, incidentJson: string): void;
  pauseMicMonitoring(): void;
  resumeMicMonitoring(): void;
  confirmUiCountdownStarted(): void;
  cancelNativeCountdown(): void;
  consumePendingTrigger(): Promise<NativeDistressPayload | null>;
  consumePendingRescuerIncident(): Promise<string | null>;
  setLockScreenAlertMode(enabled: boolean): void;
  canOpenOnLockScreen(): Promise<boolean>;
  requestLockScreenOpenPermissions(): Promise<boolean>;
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

export async function requestAllAndroidGuardPermissions(
  includeSensors = true
): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const permsToAsk: string[] = [];
    const postNotif = (PermissionsAndroid.PERMISSIONS as Record<string, string>)
      .POST_NOTIFICATIONS;
    if (postNotif) {
      permsToAsk.push(postNotif);
    }

    if (includeSensors) {
      permsToAsk.push(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        PermissionsAndroid.PERMISSIONS.SEND_SMS
      );
    }

    if (permsToAsk.length === 0) return true;

    const results = await PermissionsAndroid.requestMultiple(
      permsToAsk as (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS][]
    );

    if (!includeSensors) {
      return true;
    }

    const hasLoc =
      results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED ||
      results[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;
    const hasMic =
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] ===
      PermissionsAndroid.RESULTS.GRANTED;

    if (hasLoc) {
      await Location.requestBackgroundPermissionsAsync().catch(() => {});
    }

    return hasLoc || hasMic;
  } catch {
    return false;
  }
}

export async function startNativeGuardService(params: {
  thresholdG?: number;
  sensorEnabled?: boolean;
  circleActive?: boolean;
  roomCode?: string;
  deviceId?: string;
}): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.startService(
      params.thresholdG ?? 2.8,
      params.sensorEnabled ?? true,
      params.circleActive ?? false,
      params.roomCode ?? '8829',
      params.deviceId ?? ''
    );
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

export function updateNativeConfig(params: {
  thresholdG: number;
  circleActive: boolean;
  roomCode: string;
  deviceId: string;
}): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.updateConfig(
      params.thresholdG,
      params.circleActive,
      params.roomCode,
      params.deviceId
    );
  } catch {
    // Ignore
  }
}

export function showNativeRescuerNotification(
  title: string,
  body: string,
  incidentJson = ''
): void {
  if (!isNativeGuardAvailable() || !nativeModule) return;
  try {
    nativeModule.showRescuerNotification(title, body, incidentJson);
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

export async function consumePendingRescuerIncident(): Promise<string | null> {
  if (!isNativeGuardAvailable() || !nativeModule) return null;
  try {
    return await nativeModule.consumePendingRescuerIncident();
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

export async function canOpenOnLockScreen(): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return true;
  try {
    return await nativeModule.canOpenOnLockScreen();
  } catch {
    return true;
  }
}

export async function requestLockScreenOpenPermissions(): Promise<boolean> {
  if (!isNativeGuardAvailable() || !nativeModule) return false;
  try {
    return await nativeModule.requestLockScreenOpenPermissions();
  } catch {
    return false;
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
  onCancelled?: () => void,
  onRescuerIncident?: (rawJson: string) => void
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
  const subRescuer = emitter.addListener(
    'EchoGuardNativeRescuerIncident',
    (rawJson: unknown) => {
      if (typeof rawJson === 'string' && rawJson.length > 0) {
        onRescuerIncident?.(rawJson);
      }
    }
  );

  return () => {
    subDistress.remove();
    subCancel.remove();
    subRescuer.remove();
  };
}
