import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

export const BACKGROUND_GUARD_TASK = 'ECHOGUARD_BACKGROUND_TASK';

TaskManager.defineTask(BACKGROUND_GUARD_TASK, async ({ data, error }) => {
  if (error) return;
  if (data) {
    // Keeps the Android Foreground Service alive when screen is locked
  }
});

export async function startBackgroundGuard(): Promise<boolean> {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return false;

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      // In Expo Go or if user only granted foreground, skip silently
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
        notificationTitle: 'EchoGuard Active',
        notificationBody: 'Monitoring safety in the background.',
        notificationColor: '#EF4444',
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopBackgroundGuard(): Promise<void> {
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
