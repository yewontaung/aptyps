import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {
  isNativeGuardAvailable,
  requestAllAndroidGuardPermissions,
  startNativeGuardService,
  stopNativeGuardService,
} from './nativeGuardBridge';

export const BACKGROUND_GUARD_TASK = 'ECHOGUARD_BACKGROUND_TASK';

TaskManager.defineTask(BACKGROUND_GUARD_TASK, async ({ data, error }) => {
  if (error) return;
  if (data) {
    // Fallback keep-alive for Expo Go / iOS when native Android FGS isn't installed
  }
});

export async function startBackgroundGuard(thresholdG = 2.8): Promise<boolean> {
  // Standalone APK build: start dedicated Android Foreground Service (WakeLock + Motion + Mic + Location)
  if (isNativeGuardAvailable()) {
    await requestAllAndroidGuardPermissions();
    const nativeStarted = await startNativeGuardService(thresholdG);
    if (nativeStarted) {
      try {
        const legacyRunning = await Location.hasStartedLocationUpdatesAsync(
          BACKGROUND_GUARD_TASK
        );
        if (legacyRunning) {
          await Location.stopLocationUpdatesAsync(BACKGROUND_GUARD_TASK);
        }
      } catch {
        // Ignore
      }
      return true;
    }
  }

  // Fallback for Expo Go / iOS / Web
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      return false;
    }

    const alreadyRunning = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_GUARD_TASK
    );
    if (alreadyRunning) return true;

    await Location.startLocationUpdatesAsync(BACKGROUND_GUARD_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 10000,
      distanceInterval: 10,
      foregroundService: {
        notificationTitle: '4Safe Guard Active',
        notificationBody: 'Monitoring safety in the background.',
        notificationColor: '#741116',
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundGuard(): Promise<void> {
  if (isNativeGuardAvailable()) {
    await stopNativeGuardService();
  }
  try {
    const running = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_GUARD_TASK
    );
    if (running) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_GUARD_TASK);
    }
  } catch {
    // Ignore if unavailable on web/Expo Go
  }
}
