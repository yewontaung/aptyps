import './global.css';
import './src/services/backgroundService';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Accelerometer } from 'expo-sensors';
import type { AudioRecorder } from 'expo-audio';
import * as Battery from 'expo-battery';
import { Ionicons } from '@expo/vector-icons';

import { CountdownModal } from './src/components/CountdownModal';
import { SosActiveModal } from './src/components/SosActiveModal';
import FakeHomeScreen from './src/screens/fakehome';
import HomeScreen from './src/screens/home';
import { ContactsScreen } from './src/screens/ContactsScreen';
import { LogsScreen } from './src/screens/LogsScreen';
import SettingScreen, { SettingSection } from './src/screens/setting';

import {
  addLog,
  loadContacts,
  loadLogs,
  loadSettings,
  saveContacts,
  saveSettings,
} from './src/services/storageService';
import {
  classifyAcousticDistress,
  classifyMotionImpact,
  generateEmergencySummary,
} from './src/services/localAiService';
import {
  getCurrentLocationSafe,
  openOfflineSms,
  startAudioRecording,
  stopAudioRecording,
} from './src/services/deviceService';
import {
  startBackgroundGuard,
  stopBackgroundGuard,
} from './src/services/backgroundService';
import { EvidenceLog, SecuritySettings, TrustedContact } from './src/types';

type TabKey = 'guard' | 'contacts' | 'logs' | 'settings';

export default function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('guard');
  const [activeSetting, setActiveSetting] = useState<SettingSection | null>(null);
  const [isProtectionOn, setIsProtectionOn] = useState(true);

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [settings, setSettings] = useState<SecuritySettings>({
    safePin: '1234',
    duressPin: '9999',
    language: 'my',
    voiceKeyword: 'help me now',
    motionThresholdG: 2.8,
  });
  const [logs, setLogs] = useState<EvidenceLog[]>([]);

  const [batteryPercent, setBatteryPercent] = useState<number | null>(85);
  const [gpsReady, setGpsReady] = useState(true);
  const [duressBanner, setDuressBanner] = useState(false);

  // Modal & SOS states
  const [countdownVisible, setCountdownVisible] = useState(false);
  const [triggerReason, setTriggerReason] = useState<'voice' | 'motion'>('motion');
  const [sosVisible, setSosVisible] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecordingEvidence, setIsRecordingEvidence] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [sosLocation, setSosLocation] = useState<
    { latitude: number; longitude: number } | undefined
  >(undefined);
  const [smsStatus, setSmsStatus] = useState('');

  // Refs for sensor windows & recordings
  const motionWindowRef = useRef<number[]>([]);
  const dbWindowRef = useRef<number[]>([]);
  const monitorRecordingRef = useRef<AudioRecorder | null>(null);
  const evidenceRecordingRef = useRef<AudioRecorder | null>(null);
  const evidenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lowBatterySentRef = useRef(false);

  // Initial data load
  useEffect(() => {
    (async () => {
      const [loadedContacts, loadedSettings, loadedLogs] = await Promise.all([
        loadContacts(),
        loadSettings(),
        loadLogs(),
      ]);
      setContacts(loadedContacts);
      setSettings(loadedSettings);
      setLogs(loadedLogs);

      const loc = await getCurrentLocationSafe();
      if (loc) setGpsReady(true);
    })();
  }, []);

  // Battery monitor (<10% Last-Gasp Alert)
  useEffect(() => {
    let sub: Battery.Subscription | null = null;
    (async () => {
      try {
        const level = await Battery.getBatteryLevelAsync();
        if (level >= 0) {
          setBatteryPercent(Math.round(level * 100));
        }
        sub = Battery.addBatteryLevelListener(({ batteryLevel }) => {
          const pct = Math.round(batteryLevel * 100);
          setBatteryPercent(pct);
          if (isProtectionOn && pct <= 10 && !lowBatterySentRef.current) {
            lowBatterySentRef.current = true;
            triggerSilentBeacon('battery');
          }
        });
      } catch {
        // Fallback for web/simulator
      }
    })();
    return () => {
      sub?.remove();
    };
  }, [isProtectionOn]);

  // Active Protection: Motion + Offline Acoustic Distress Listeners + Background Service
  useEffect(() => {
    if (!isProtectionOn) {
      stopBackgroundGuard().catch(() => {});
    } else {
      startBackgroundGuard().catch(() => {});
    }

    if (!isProtectionOn || countdownVisible || sosVisible) {
      stopAudioRecording(monitorRecordingRef.current).catch(() => {});
      monitorRecordingRef.current = null;
      return;
    }

    // 1. Accelerometer Motion Listener (safe guard for web/simulators)
    let accelSub: { remove: () => void } | null = null;
    let cancelled = false;

    (async () => {
      try {
        const available = await Accelerometer.isAvailableAsync();
        if (!available || cancelled) return;
        Accelerometer.setUpdateInterval(200);
        accelSub = Accelerometer.addListener((sample) => {
          const { isImpact, updatedWindow } = classifyMotionImpact(
            sample,
            motionWindowRef.current,
            settings.motionThresholdG
          );
          motionWindowRef.current = updatedWindow;
          if (isImpact) {
            triggerCountdown('motion');
          }
        });
      } catch {
        // Accelerometer unavailable on this platform
      }
    })();

    // 2. Offline Acoustic Metering Listener
    let meteringInterval: ReturnType<typeof setInterval> | null = null;

    (async () => {
      const rec = await startAudioRecording(true);
      if (cancelled) {
        await stopAudioRecording(rec);
        return;
      }
      monitorRecordingRef.current = rec;
      if (rec) {
        meteringInterval = setInterval(() => {
          try {
            const status = rec.getStatus();
            if (status.isRecording) {
              const { analysis, updatedWindow } = classifyAcousticDistress(
                status.metering,
                dbWindowRef.current
              );
              dbWindowRef.current = updatedWindow;
              if (analysis.isDistress) {
                triggerCountdown('voice');
              }
            }
          } catch {
            // Ignore transient metering read errors
          }
        }, 350);
      }
    })();

    return () => {
      cancelled = true;
      accelSub?.remove();
      if (meteringInterval) clearInterval(meteringInterval);
      stopAudioRecording(monitorRecordingRef.current).catch(() => {});
      monitorRecordingRef.current = null;
    };
  }, [isProtectionOn, countdownVisible, sosVisible, settings.motionThresholdG]);

  const triggerCountdown = async (reason: 'voice' | 'motion') => {
    if (countdownVisible || sosVisible) return;
    await stopAudioRecording(monitorRecordingRef.current);
    monitorRecordingRef.current = null;
    setTriggerReason(reason);
    setCountdownVisible(true);
  };

  const triggerSilentBeacon = async (
    type: 'duress' | 'battery',
    acousticNote?: string
  ) => {
    const loc = await getCurrentLocationSafe();
    const summary = await generateEmergencySummary({
      triggerType: type,
      batteryPercent,
      location: loc,
      acousticNote,
    });

    // Silently record 15s audio evidence in background
    const rec = await startAudioRecording(false);
    setTimeout(async () => {
      const uri = await stopAudioRecording(rec);
      const updated = await addLog({
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        triggerType: type,
        summary,
        audioUri: uri,
        location: loc,
      });
      setLogs(updated);
    }, 15000);
  };

  const activateSosFlow = async (
    type: EvidenceLog['triggerType'],
    acousticNote?: string
  ) => {
    setCountdownVisible(false);
    await stopAudioRecording(monitorRecordingRef.current);
    monitorRecordingRef.current = null;

    setSosVisible(true);
    setSmsStatus('');
    setRecordingSeconds(0);
    setIsRecordingEvidence(true);

    const loc = await getCurrentLocationSafe();
    setSosLocation(loc);

    const summary = await generateEmergencySummary({
      triggerType: type,
      batteryPercent,
      location: loc,
      acousticNote,
    });
    setAiSummary(summary);

    // Immediately launch SMS app with pre-filled emergency message & trusted contacts
    openOfflineSms(contacts, summary).then((res) => {
      if (res === 'sent') {
        setSmsStatus('Offline SMS sent to trusted contacts.');
      } else if (res === 'cancelled') {
        setSmsStatus('SMS app opened with pre-filled alert.');
      }
    });

    // Start 15-second real Audio Evidence Recording
    const rec = await startAudioRecording(false);
    evidenceRecordingRef.current = rec;

    if (evidenceTimerRef.current) clearInterval(evidenceTimerRef.current);
    let elapsed = 0;
    evidenceTimerRef.current = setInterval(async () => {
      elapsed += 1;
      setRecordingSeconds(elapsed);
      if (elapsed >= 15) {
        if (evidenceTimerRef.current) clearInterval(evidenceTimerRef.current);
        setIsRecordingEvidence(false);
        const uri = await stopAudioRecording(evidenceRecordingRef.current);
        evidenceRecordingRef.current = null;
        const updated = await addLog({
          id: Date.now().toString(),
          timestamp: new Date().toISOString(),
          triggerType: type,
          summary,
          audioUri: uri,
          location: loc,
        });
        setLogs(updated);
      }
    }, 1000);
  };

  const handleCloseSos = async () => {
    if (evidenceTimerRef.current) clearInterval(evidenceTimerRef.current);
    if (evidenceRecordingRef.current) {
      const uri = await stopAudioRecording(evidenceRecordingRef.current);
      evidenceRecordingRef.current = null;
      if (aiSummary) {
        const updated = await addLog({
          id: Date.now().toString(),
          timestamp: new Date().toISOString(),
          triggerType: triggerReason,
          summary: aiSummary,
          audioUri: uri,
          location: sosLocation,
        });
        setLogs(updated);
      }
    }
    setIsRecordingEvidence(false);
    setSosVisible(false);
  };

  const handleOpenOfflineSms = async () => {
    const res = await openOfflineSms(contacts, aiSummary);
    if (res === 'sent') {
      setSmsStatus('Offline SMS sent to trusted contacts.');
    } else if (res === 'cancelled') {
      setSmsStatus('SMS composer opened (ready to send).');
    } else {
      setSmsStatus('SMS composer unavailable on this device/simulator.');
    }
  };

  const handleDuressCancel = () => {
    setCountdownVisible(false);
    setDuressBanner(true);
    setTimeout(() => setDuressBanner(false), 3500);
    triggerSilentBeacon('duress');
  };

  if (!isUnlocked) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <FakeHomeScreen
          onUnlock={() => {
            setActiveTab('guard');
            setIsUnlocked(true);
          }}
        />
        <CountdownModal
          visible={countdownVisible}
          triggerReason={triggerReason}
          safePin={settings.safePin}
          duressPin={settings.duressPin}
          onSafeCancel={() => setCountdownVisible(false)}
          onDuressCancel={handleDuressCancel}
          onTimeoutSos={() => activateSosFlow(triggerReason)}
        />
        <SosActiveModal
          visible={sosVisible}
          recordingSeconds={recordingSeconds}
          isRecording={isRecordingEvidence}
          aiSummary={aiSummary}
          location={sosLocation}
          smsStatus={smsStatus}
          onOpenOfflineSms={handleOpenOfflineSms}
          onClose={handleCloseSos}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView
        className={`flex-1 ${activeTab === 'guard' || activeTab === 'contacts' ? 'bg-white' : 'bg-[#1E222A]'}`}
        edges={activeTab === 'guard' ? [] : ['top', 'bottom']}
      >
        <StatusBar style={activeTab === 'guard' || activeTab === 'contacts' ? 'dark' : 'light'} />

        {duressBanner && (
          <View className="mx-6 mt-2 px-4 py-2 rounded-xl bg-[#222731] border border-slate-700">
            <Text className="text-xs text-slate-300 text-center">
              Alarm Cancelled • Protection Active
            </Text>
          </View>
        )}

        {/* Main Screen Content */}
        <View className="flex-1">
          {activeTab === 'guard' &&
            (activeSetting ? (
              <SettingScreen
                section={activeSetting}
                settings={settings}
                onBack={() => setActiveSetting(null)}
                onSave={async (nextSettings) => {
                  await saveSettings(nextSettings);
                  setSettings(nextSettings);
                }}
              />
            ) : (
              <HomeScreen
                isProtectionOn={isProtectionOn}
                onToggleProtection={setIsProtectionOn}
                onBackToCalculator={() => setIsUnlocked(false)}
                onManualSos={() => activateSosFlow('manual')}
                onOpenSetting={setActiveSetting}
                voiceKeyword={settings.voiceKeyword}
                motionThresholdG={settings.motionThresholdG}
                onSelectTab={(tab) => setActiveTab(tab)}
              />
            ))}

          {activeTab === 'contacts' && (
            <ContactsScreen
              contacts={contacts}
              settings={settings}
              onUpdateContacts={async (next) => {
                const previous = contacts;
                setContacts(next);
                const saved = await saveContacts(next);
                if (!saved) {
                  setContacts(previous);
                  Alert.alert('Error', 'Failed to save contacts locally.');
                }
              }}
              onUpdateSettings={(next) => {
                setSettings(next);
                saveSettings(next);
              }}
            />
          )}

          {activeTab === 'logs' && <LogsScreen logs={logs} />}
          {activeTab === 'settings' && (
            <SettingScreen
              section="all"
              settings={settings}
              onBack={() => setActiveTab('guard')}
              onSave={async (nextSettings) => {
                await saveSettings(nextSettings);
                setSettings(nextSettings);
              }}
            />
          )}
        </View>

        {/* Bottom Tab Navigation (aligned with HomeScreen's light tab bar) */}
        {activeTab !== 'guard' && (
          <View className="min-h-[64px] bg-[#F6F0E4] border-t border-[#EDE4D9] flex-row items-center justify-around px-[4px]">
            {(
              [
                { key: 'guard', label: 'ပင်မ', icon: 'home-outline' },
                { key: 'contacts', label: 'အရေးပေါ်\nအဆက်အသွယ်', icon: 'call-outline' },
                { key: 'logs', label: 'မှတ်တမ်း', icon: 'list-outline' },
                { key: 'settings', label: 'ဆက်တင်', icon: 'settings-outline' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setActiveTab(tab.key)}
                  activeOpacity={0.7}
                  className="min-w-[64px] flex-1 items-center justify-center gap-[3px] py-[7px]"
                >
                  <Ionicons
                    name={tab.icon}
                    size={21}
                    color={active ? '#741116' : '#8C7772'}
                  />
                  <Text
                    className={`text-[9px] text-center ${
                      active
                        ? 'text-[#741116] font-extrabold'
                        : 'text-[#8C7772] font-semibold'
                    }`}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Modals */}
        <CountdownModal
          visible={countdownVisible}
          triggerReason={triggerReason}
          safePin={settings.safePin}
          duressPin={settings.duressPin}
          onSafeCancel={() => setCountdownVisible(false)}
          onDuressCancel={handleDuressCancel}
          onTimeoutSos={() => activateSosFlow(triggerReason)}
        />

        <SosActiveModal
          visible={sosVisible}
          recordingSeconds={recordingSeconds}
          isRecording={isRecordingEvidence}
          aiSummary={aiSummary}
          location={sosLocation}
          smsStatus={smsStatus}
          onOpenOfflineSms={handleOpenOfflineSms}
          onClose={handleCloseSos}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
