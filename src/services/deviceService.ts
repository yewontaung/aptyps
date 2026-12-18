import { Linking, Platform } from 'react-native';
import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import type { AudioRecorder } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { GeoPoint, TrustedContact } from '../types';
import { sendDirectNativeSms } from './nativeGuardBridge';

export async function getCurrentLocationSafe(): Promise<GeoPoint> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        latitude: 16.8409,
        longitude: 96.1735,
        speedKmh: 0,
        timestamp: new Date().toISOString(),
      };
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const rawSpeedMs = pos.coords.speed ?? 0;
    const speedKmh = rawSpeedMs > 0 ? Math.round(rawSpeedMs * 3.6) : 0;
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      speedKmh,
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      latitude: 16.8409,
      longitude: 96.1735,
      speedKmh: 0,
      timestamp: new Date().toISOString(),
    };
  }
}

export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export async function openGoogleMapsPin(lat: number, lng: number): Promise<void> {
  const url = buildGoogleMapsUrl(lat, lng);
  try {
    await Linking.openURL(url);
  } catch {
    // Ignore if unavailable on simulator
  }
}

/**
 * Secret 3-Pulse Heartbeat Vibration when Family clicks "I'm Responding".
 * Works completely silently without flashing screen light so an attacker doesn't notice.
 */
export async function triggerSecretHeartbeatVibration(): Promise<void> {
  const pulse = async () => {
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch {
      // Haptics unavailable on web
    }
  };
  await pulse();
  setTimeout(pulse, 280);
  setTimeout(pulse, 560);
}

async function openSmsUriFallback(
  targets: string[],
  message: string
): Promise<boolean> {
  const cleanPhones = targets
    .map((p) => p.replace(/[^0-9+]/g, ''))
    .filter(Boolean);
  const list = cleanPhones.length > 0 ? cleanPhones : targets;
  const body = encodeURIComponent(message);

  const candidates =
    Platform.OS === 'ios'
      ? [`sms:${list.join(',')}&body=${body}`, `sms:${list[0]}&body=${body}`]
      : [
          `smsto:${list.join(';')}?body=${body}`,
          `sms:${list.join(';')}?body=${body}`,
          `sms:${list.join(',')}?body=${body}`,
          `smsto:${list[0]}?body=${body}`,
          `sms:${list[0]}?body=${body}`,
        ];

  for (const url of candidates) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // Try next URI variant
    }
  }
  return false;
}

export async function openOfflineSms(
  contacts: TrustedContact[],
  message: string,
  preferDirect = false
): Promise<'sent' | 'cancelled' | 'unavailable'> {
  const phones = contacts.map((c) => c.phone).filter(Boolean);
  const targets = phones.length > 0 ? phones : ['09-790-000-111'];

  if (preferDirect) {
    const sentDirect = await sendDirectNativeSms(targets, message);
    if (sentDirect) return 'sent';
  }

  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable) {
      const { result } = await SMS.sendSMSAsync(targets, message);
      return result === 'sent' ? 'sent' : 'cancelled';
    }
  } catch {
    // expo-sms throws MissingSMSAppException when getDefaultSmsPackage is null (Android 11+ / Dual Apps)
  }

  const openedViaUri = await openSmsUriFallback(targets, message);
  return openedViaUri ? 'cancelled' : 'unavailable';
}

export async function startAudioRecording(
  enableMetering = false
): Promise<AudioRecorder | null> {
  try {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) return null;

    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    const recorder = new AudioModule.AudioRecorder({
      ...RecordingPresets.LOW_QUALITY,
      isMeteringEnabled: enableMetering,
    });
    await recorder.prepareToRecordAsync();
    recorder.record();
    return recorder;
  } catch {
    return null;
  }
}

export async function stopAudioRecording(
  recorder: AudioRecorder | null
): Promise<string | undefined> {
  if (!recorder) return undefined;
  try {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    return recorder.uri ?? undefined;
  } catch {
    return undefined;
  }
}
