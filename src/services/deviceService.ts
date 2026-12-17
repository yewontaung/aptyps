import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import type { AudioRecorder } from 'expo-audio';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { TrustedContact } from '../types';

export async function getCurrentLocationSafe(): Promise<
  { latitude: number; longitude: number } | undefined
> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return { latitude: 16.8409, longitude: 96.1735 }; // Sample fallback for demo
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  } catch {
    return { latitude: 16.8409, longitude: 96.1735 };
  }
}

export async function openOfflineSms(
  contacts: TrustedContact[],
  message: string
): Promise<'sent' | 'cancelled' | 'unavailable'> {
  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (!isAvailable) return 'unavailable';
    const phones = contacts.map((c) => c.phone).filter(Boolean);
    const { result } = await SMS.sendSMSAsync(
      phones.length > 0 ? phones : ['09-790-000-111'],
      message
    );
    return result === 'sent' ? 'sent' : 'cancelled';
  } catch {
    return 'unavailable';
  }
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
