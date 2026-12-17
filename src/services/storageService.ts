import AsyncStorage from '@react-native-async-storage/async-storage';
import { EvidenceLog, SecuritySettings, TrustedContact } from '../types';

const CONTACTS_KEY = '@aptyps_contacts_v1';
const SETTINGS_KEY = '@aptyps_settings_v1';
const LOGS_KEY = '@aptyps_logs_v1';

const DEFAULT_CONTACTS: TrustedContact[] = [
  { id: 'c1', name: 'Mom (Sample)', phone: '09-790-000-111' },
  { id: 'c2', name: 'Sister (Sample)', phone: '09-790-000-222' },
];

const DEFAULT_SETTINGS: SecuritySettings = {
  safePin: '1234',
  duressPin: '9999',
  language: 'my',
  voiceKeyword: 'help me now',
  motionThresholdG: 2.8,
  familyRoomCode: '8829',
  roleMode: 'protected',
};

const DEFAULT_LOGS: EvidenceLog[] = [
  {
    id: 'demo-log-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    triggerType: 'voice',
    summary:
      'Local Acoustic AI detected sustained distress burst. GPS: 16.8409, 96.1735 • https://maps.google.com/?q=16.8409,96.1735',
    location: { latitude: 16.8409, longitude: 96.1735 },
    originLocation: { latitude: 16.8409, longitude: 96.1735, speedKmh: 4 },
    liveLocation: { latitude: 16.8442, longitude: 96.1751, speedKmh: 32 },
    movementState: 'vehicle',
    speedKmh: 32,
  },
  {
    id: 'demo-log-2',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    triggerType: 'duress',
    summary:
      'Silent SOS triggered via Secret Duress PIN. Live Trail sent to Family Room #8829.',
    location: { latitude: 16.8351, longitude: 96.1682 },
    originLocation: { latitude: 16.8351, longitude: 96.1682, speedKmh: 0 },
    liveLocation: { latitude: 16.8351, longitude: 96.1682, speedKmh: 0 },
    movementState: 'stationary',
    speedKmh: 0,
  },
];

export async function loadContacts(): Promise<TrustedContact[]> {
  try {
    const raw = await AsyncStorage.getItem(CONTACTS_KEY);
    if (!raw) {
      await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(DEFAULT_CONTACTS));
      return DEFAULT_CONTACTS;
    }
    return JSON.parse(raw) as TrustedContact[];
  } catch {
    return DEFAULT_CONTACTS;
  }
}

export async function saveContacts(contacts: TrustedContact[]): Promise<boolean> {
  try {
    await AsyncStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
    return true;
  } catch (error) {
    console.warn('Failed to save contacts:', error);
    return false;
  }
}

export async function loadSettings(): Promise<SecuritySettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return DEFAULT_SETTINGS;
    }
    const storedSettings = JSON.parse(raw) as Partial<SecuritySettings>;
    return { ...DEFAULT_SETTINGS, ...storedSettings };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: SecuritySettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function loadLogs(): Promise<EvidenceLog[]> {
  try {
    const raw = await AsyncStorage.getItem(LOGS_KEY);
    if (!raw) {
      await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(DEFAULT_LOGS));
      return DEFAULT_LOGS;
    }
    return JSON.parse(raw) as EvidenceLog[];
  } catch {
    return DEFAULT_LOGS;
  }
}

export async function addLog(log: EvidenceLog): Promise<EvidenceLog[]> {
  const existing = await loadLogs();
  const updated = [log, ...existing].slice(0, 30);
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(updated));
  return updated;
}

export async function clearLogs(): Promise<void> {
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify([]));
}
