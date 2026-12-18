import './global.css';
import './src/services/backgroundService';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Accelerometer } from 'expo-sensors';
import type { AudioRecorder } from 'expo-audio';
import * as Battery from 'expo-battery';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import { CountdownModal } from './src/components/CountdownModal';
import { AppLanguage, LanguageProvider } from './src/i18n/LanguageContext';
import { SosActiveModal } from './src/components/SosActiveModal';
import { FamilyRescueModal } from './src/components/FamilyRescueModal';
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
  classifyMovementSpeed,
  generateEmergencySummary,
} from './src/services/localAiService';
import {
  getCurrentLocationSafe,
  openOfflineSms,
  startAudioRecording,
  stopAudioRecording,
  triggerSecretHeartbeatVibration,
} from './src/services/deviceService';
import {
  getSessionDeviceId,
  publishFamilyEvent,
  subscribeFamilyRoom,
} from './src/services/familyRelayService';
import {
  startBackgroundGuard,
  stopBackgroundGuard,
} from './src/services/backgroundService';
import {
  cancelNativeCountdown,
  canOpenOnLockScreen,
  confirmNativeUiCountdown,
  consumePendingNativeTrigger,
  consumePendingRescuerIncident,
  isIgnoringBatteryOptimizations,
  isNativeGuardAvailable,
  pauseNativeMic,
  requestBatteryOptimizationExemption,
  requestLockScreenOpenPermissions,
  resumeNativeMic,
  setLockScreenAlertMode,
  showNativeRescuerNotification,
  subscribeNativeGuardEvents,
  updateNativeConfig,
} from './src/services/nativeGuardBridge';
import {
  EvidenceLog,
  FamilyRelayEvent,
  GeoPoint,
  SecuritySettings,
  TrustedContact,
} from './src/types';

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
    familyRoomCode: '8829',
    roleMode: 'protected',
  });
  const [logs, setLogs] = useState<EvidenceLog[]>([]);

  const [batteryPercent, setBatteryPercent] = useState<number | null>(85);
  const [duressBanner, setDuressBanner] = useState(false);

  // Victim SOS & Trail states
  const [countdownVisible, setCountdownVisible] = useState(false);
  const [triggerReason, setTriggerReason] = useState<'voice' | 'motion'>('motion');
  const [sosVisible, setSosVisible] = useState(false);
  const [onlineDispatched, setOnlineDispatched] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecordingEvidence, setIsRecordingEvidence] = useState(false);
  const [recordedAudioUri, setRecordedAudioUri] = useState<string | undefined>(
    undefined
  );
  const [aiSummary, setAiSummary] = useState('');
  const [originLocation, setOriginLocation] = useState<GeoPoint | undefined>(
    undefined
  );
  const [liveLocation, setLiveLocation] = useState<GeoPoint | undefined>(
    undefined
  );
  const [liveSpeedKmh, setLiveSpeedKmh] = useState(0);
  const [smsStatus, setSmsStatus] = useState('');

  // 30s Escalation & Secret Vibration Ack states
  const [escalationIndex, setEscalationIndex] = useState(0);
  const [escalationSecondsLeft, setEscalationSecondsLeft] = useState(30);
  const [responderAckName, setResponderAckName] = useState<string | null>(null);

  // Family Receiver Rescue Modal state
  const [familyModalVisible, setFamilyModalVisible] = useState(false);
  const [incomingIncident, setIncomingIncident] =
    useState<FamilyRelayEvent | null>(null);
  const [familyHasResponded, setFamilyHasResponded] = useState(false);

  // Refs
  const activeIncidentIdRef = useRef<string | null>(null);
  const seenEventsRef = useRef<Set<string>>(new Set());
  const greetedPeersRef = useRef<Set<string>>(new Set());
  const settingsRef = useRef<SecuritySettings>(settings);
  settingsRef.current = settings;
  const motionWindowRef = useRef<number[]>([]);
  const dbWindowRef = useRef<number[]>([]);
  const monitorRecordingRef = useRef<AudioRecorder | null>(null);
  const evidenceRecordingRef = useRef<AudioRecorder | null>(null);
  const evidenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const trailUpdateTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const escalationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lowBatterySentRef = useRef(false);
  const usingNativeGuardRef = useRef(false);
  const batteryPromptedRef = useRef(false);
  const lockScreenPromptedRef = useRef(false);
  const triggerCountdownRef = useRef<(reason: 'voice' | 'motion') => void>(() => {});
  const L = (myText: string, enText: string) =>
    settingsRef.current.language === 'my' ? myText : enText;

  const handleChangeLanguage = (nextLang: AppLanguage) => {
    setSettings((prev) => {
      if (prev.language === nextLang) return prev;
      const next: SecuritySettings = { ...prev, language: nextLang };
      saveSettings(next).catch(() => {});
      return next;
    });
  };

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
        // Fallback on web/simulator
      }
    })();
    return () => {
      sub?.remove();
    };
  }, [isProtectionOn]);

  // Realtime Safety Circle Subscription (MQTT-over-WSS, zero polling rate limits)
  useEffect(() => {
    const room = settings.familyRoomCode || '8829';
    greetedPeersRef.current.clear();

    const handleIncomingEvent = async (ev: FamilyRelayEvent) => {
      const dedupKey = `${ev.incidentId}:${ev.eventType}:${ev.timestamp}`;
      if (seenEventsRef.current.has(dedupKey)) return;
      seenEventsRef.current.add(dedupKey);

      const isFromOtherPhone = ev.senderDeviceId !== getSessionDeviceId();

      // 0. Mutual Safety Circle handshake -> updates live badge, Trusted Contacts, & replies once
      if (ev.eventType === 'FAMILY_JOINED' && isFromOtherPhone) {
        const joinedName = ev.responderName || 'မိသားစုဝင်';
        const joinedPhone = ev.responderPhone?.trim() || '';
        setSettings((prev) => {
          const existing = prev.connectedGuardians || [];
          if (existing.includes(joinedName)) return prev;
          const next = {
            ...prev,
            connectedGuardians: [...existing, joinedName],
          };
          saveSettings(next);
          return next;
        });
        if (joinedPhone) {
          setContacts((prev) => {
            const norm = (p: string) => p.replace(/[^0-9+]/g, '');
            const targetNorm = norm(joinedPhone);
            const existingIdx = prev.findIndex(
              (c) => norm(c.phone) === targetNorm
            );
            let updated: TrustedContact[];
            if (existingIdx >= 0) {
              updated = prev.map((c, idx) =>
                idx === existingIdx
                  ? { ...c, name: joinedName, isLiveMapPaired: true }
                  : c
              );
            } else {
              updated = [
                {
                  id: `paired-${Date.now()}`,
                  name: joinedName,
                  phone: joinedPhone,
                  isLiveMapPaired: true,
                },
                ...prev,
              ];
            }
            saveContacts(updated);
            return updated;
          });
        }

        // Mutual reply once so the other phone also automatically gets our Name + Phone!
        const cur = settingsRef.current;
        if (
          cur.isFamilyConnected &&
          cur.guardianName &&
          cur.guardianPhone &&
          !greetedPeersRef.current.has(ev.senderDeviceId)
        ) {
          greetedPeersRef.current.add(ev.senderDeviceId);
          publishFamilyEvent(room, {
            eventType: 'FAMILY_JOINED',
            incidentId: `ack-join-${getSessionDeviceId()}-${ev.senderDeviceId}`,
            timestamp: new Date().toISOString(),
            responderName: cur.guardianName,
            responderPhone: cur.guardianPhone,
          }).catch(() => {});
        }

        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }

      // 0b. Peer left Safety Circle -> remove their Live Map entry from Trusted Contacts
      if (ev.eventType === 'FAMILY_LEFT' && isFromOtherPhone) {
        greetedPeersRef.current.delete(ev.senderDeviceId);
        const leftName = ev.responderName?.trim() || '';
        const leftPhone = ev.responderPhone?.trim() || '';
        if (leftName) {
          setSettings((prev) => {
            const existing = prev.connectedGuardians || [];
            if (!existing.includes(leftName)) return prev;
            const next = {
              ...prev,
              connectedGuardians: existing.filter((n) => n !== leftName),
            };
            saveSettings(next);
            return next;
          });
        }
        setContacts((prev) => {
          const norm = (p: string) => p.replace(/[^0-9+]/g, '');
          const targetNorm = leftPhone ? norm(leftPhone) : '';
          const updated = prev.filter((c) => {
            if (!c.isLiveMapPaired) return true;
            if (targetNorm && norm(c.phone) === targetNorm) return false;
            if (leftName && c.name === leftName) return false;
            return true;
          });
          saveContacts(updated);
          return updated;
        });
      }

      // 1. Victim Phone receives RESPONDER_ACK -> Secret 3x Heartbeat Vibration!
      if (
        ev.eventType === 'RESPONDER_ACK' &&
        (isFromOtherPhone || activeIncidentIdRef.current === ev.incidentId)
      ) {
        const who = ev.responderName || 'မိသားစုဝင်';
        setResponderAckName(who);
        setFamilyHasResponded(true);
        if (escalationTimerRef.current) {
          clearInterval(escalationTimerRef.current);
        }
        await triggerSecretHeartbeatVibration();
      }

      // 2. Any member in the Safety Circle receives SOS_ALERT / TRAIL_UPDATE / ESCALATE from another phone
      if (
        isFromOtherPhone &&
        (ev.eventType === 'SOS_ALERT' ||
          ev.eventType === 'TRAIL_UPDATE' ||
          ev.eventType === 'ESCALATE')
      ) {
        setIncomingIncident((prev) => ({
          ...prev,
          ...ev,
          originLocation: ev.originLocation ?? prev?.originLocation,
          liveLocation: ev.liveLocation ?? prev?.liveLocation,
          summary: ev.summary ?? prev?.summary,
        }));

        if (ev.eventType === 'SOS_ALERT') {
          setFamilyHasResponded(false);
          setEscalationIndex(0);
          setEscalationSecondsLeft(30);
          setFamilyModalVisible(true);
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error
          ).catch(() => {});
          if (AppState.currentState !== 'active') {
            showNativeRescuerNotification(
              `🚨 4Safe Emergency SOS! (#${room})`,
              ev.summary || 'Safety Circle emergency SOS received!',
              JSON.stringify(ev)
            );
          }
        } else if (ev.eventType === 'ESCALATE') {
          setEscalationIndex(ev.escalationIndex ?? 1);
          setEscalationSecondsLeft(30);
          setFamilyModalVisible(true);
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Warning
          ).catch(() => {});
          if (AppState.currentState !== 'active') {
            showNativeRescuerNotification(
              `🚨 4Safe Escalated SOS (#${room})`,
              ev.summary || 'Please check Live Map immediately!',
              JSON.stringify(ev)
            );
          }
        }
      }
    };

    const unsubscribe = subscribeFamilyRoom(
      room,
      (ev) => {
        handleIncomingEvent(ev).catch(() => {});
      },
      () => {
        // Announce presence once room subscription is guaranteed live
        const cur = settingsRef.current;
        if (cur.isFamilyConnected && cur.guardianName && cur.guardianPhone) {
          publishFamilyEvent(room, {
            eventType: 'FAMILY_JOINED',
            incidentId: `hello-${getSessionDeviceId()}-${room}`,
            timestamp: new Date().toISOString(),
            responderName: cur.guardianName,
            responderPhone: cur.guardianPhone,
          }).catch(() => {});
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [settings.familyRoomCode]);

  // Native Android Screen-Lock, Headless Distress & Rescuer Notification Events
  useEffect(() => {
    const openRescuerFromRawJson = (rawJson: string) => {
      try {
        const ev = JSON.parse(rawJson) as FamilyRelayEvent;
        if (!ev?.eventType || !ev?.incidentId) return;
        setIncomingIncident((prev) => ({
          ...prev,
          ...ev,
          originLocation: ev.originLocation ?? prev?.originLocation,
          liveLocation: ev.liveLocation ?? prev?.liveLocation,
          summary: ev.summary ?? prev?.summary,
        }));
        if (ev.eventType === 'ESCALATE') {
          setEscalationIndex(ev.escalationIndex ?? 1);
        } else {
          setFamilyHasResponded(false);
          setEscalationIndex(0);
        }
        setEscalationSecondsLeft(30);
        setFamilyModalVisible(true);
      } catch {
        // Ignore malformed native incident JSON
      }
    };

    const checkPendingNativeEvents = async () => {
      const pending = await consumePendingNativeTrigger();
      if (pending?.reason) {
        triggerCountdownRef.current(pending.reason);
      }
      const pendingIncident = await consumePendingRescuerIncident();
      if (pendingIncident) {
        openRescuerFromRawJson(pendingIncident);
      }
    };

    checkPendingNativeEvents();

    const unsubNative = subscribeNativeGuardEvents(
      (payload) => {
        triggerCountdownRef.current(payload.reason);
      },
      () => {
        setCountdownVisible(false);
        setLockScreenAlertMode(false);
      },
      (rawJson) => {
        openRescuerFromRawJson(rawJson);
      }
    );

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkPendingNativeEvents();
      }
    });

    return () => {
      unsubNative();
      appStateSub.remove();
    };
  }, []);

  // Active Protection & Native Safety Circle Watcher
  useEffect(() => {
    const shouldRunSensors = isProtectionOn;
    const shouldRunCircle = Boolean(settings.isFamilyConnected);
    const shouldRunService = shouldRunSensors || shouldRunCircle;
    let accelSub: { remove: () => void } | null = null;
    let meteringInterval: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    if (!shouldRunService) {
      usingNativeGuardRef.current = false;
      stopAudioRecording(monitorRecordingRef.current).catch(() => {});
      monitorRecordingRef.current = null;
      stopBackgroundGuard().catch(() => {});
      return;
    }

    const roomCode = settings.familyRoomCode || '8829';
    const deviceId = getSessionDeviceId();

    updateNativeConfig({
      thresholdG: settings.motionThresholdG,
      circleActive: shouldRunCircle,
      roomCode,
      deviceId,
    });

    if (countdownVisible || sosVisible || !shouldRunSensors) {
      pauseNativeMic();
      stopAudioRecording(monitorRecordingRef.current).catch(() => {});
      monitorRecordingRef.current = null;
    }

    (async () => {
      if (isNativeGuardAvailable()) {
        const started = await startBackgroundGuard({
          thresholdG: settings.motionThresholdG,
          sensorEnabled: shouldRunSensors,
          circleActive: shouldRunCircle,
          roomCode,
          deviceId,
        });
        if (cancelled) return;

        if (started) {
          usingNativeGuardRef.current = true;
          if (shouldRunSensors && !countdownVisible && !sosVisible) {
            resumeNativeMic();
          }

          if (shouldRunSensors && !lockScreenPromptedRef.current) {
            lockScreenPromptedRef.current = true;
            const canOpenLock = await canOpenOnLockScreen();
            if (!canOpenLock && !cancelled) {
              Alert.alert(
                L('Lock-Screen Auto Open', 'Lock-Screen Auto Open'),
                L(
                  'ဖုန်းပိတ်ထားချိန် SOS ပေါ်လာလျှင် Screen ပေါ် အလိုအလျောက် ပွင့်လာစေရန် "Display over other apps / Full-screen alerts" ကို Allow ပေးပါ။',
                  'Allow "Display over other apps / Full-screen alerts" so 4Safe pops open automatically over the lock screen.'
                ),
                [
                  { text: L('နောက်မှ', 'Later'), style: 'cancel' },
                  {
                    text: L('Setting ဖွင့်မည်', 'Open Setting'),
                    onPress: () => {
                      requestLockScreenOpenPermissions().catch(() => {});
                    },
                  },
                ]
              );
            }
          }

          if (!batteryPromptedRef.current) {
            batteryPromptedRef.current = true;
            const ignoringBattery = await isIgnoringBatteryOptimizations();
            if (!ignoringBattery && !cancelled) {
              Alert.alert(
                L('Background Protection (Screen Lock)', 'Background Protection (Screen Lock)'),
                L(
                  'ဖုန်း Screen Lock ချထားချိန် SOS စောင့်ကြည့်မှု မရပ်တန့်စေရန် Battery Optimization ကို "Unrestricted / Allow" ပေးထားပါ။',
                  'Allow Battery Optimization as "Unrestricted" so SOS monitoring & rescuer alerts keep running when locked.'
                ),
                [
                  { text: L('နောက်မှ', 'Later'), style: 'cancel' },
                  {
                    text: 'Allow Background',
                    onPress: () => {
                      requestBatteryOptimizationExemption().catch(() => {});
                    },
                  },
                ]
              );
            }
          }
          return;
        }
      } else if (shouldRunSensors) {
        // Non-blocking in Expo Go / Web / iOS so mic & motion start immediately
        startBackgroundGuard({ thresholdG: settings.motionThresholdG, sensorEnabled: true }).catch(() => {});
      }

      if (!shouldRunSensors || countdownVisible || sosVisible) {
        return;
      }

      // Expo Go / Web / iOS fallback: JS Accelerometer + Audio Metering
      usingNativeGuardRef.current = false;

      try {
        const available = await Accelerometer.isAvailableAsync();
        if (available && !cancelled) {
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
        }
      } catch {
        // Accelerometer unavailable on web
      }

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
            // Ignore transient metering errors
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
  }, [
    isProtectionOn,
    settings.isFamilyConnected,
    settings.familyRoomCode,
    settings.roleMode,
    countdownVisible,
    sosVisible,
    settings.motionThresholdG,
  ]);

  const startEscalationWatchdog = (
    incidentId: string,
    summaryText = '',
    enableFinalSms = true
  ) => {
    if (escalationTimerRef.current) clearInterval(escalationTimerRef.current);
    setEscalationIndex(0);
    setEscalationSecondsLeft(30);
    setResponderAckName(null);

    let sec = 30;
    let stage = 0;
    const maxStage = Math.max(0, contacts.length - 1);
    let finalSmsTriggered = false;

    escalationTimerRef.current = setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        if (stage < maxStage) {
          stage += 1;
          sec = 30;
          setEscalationIndex(stage);
          publishFamilyEvent(settings.familyRoomCode, {
            eventType: 'ESCALATE',
            incidentId,
            timestamp: new Date().toISOString(),
            escalationIndex: stage,
          }).catch(() => {});
        } else {
          // Nobody in the circle responded across all escalation stages -> Final SMS fallback!
          if (escalationTimerRef.current) {
            clearInterval(escalationTimerRef.current);
            escalationTimerRef.current = null;
          }
          setEscalationSecondsLeft(0);
          if (enableFinalSms && !finalSmsTriggered) {
            finalSmsTriggered = true;
            setSmsStatus(
              L(
                'တစ်ဦးမှ မတုံ့ပြန်သဖြင့် Trusted Contacts အားလုံးထံ SMS ဖွင့်ပို့နေပါသည်...',
                'No replies — sending emergency SMS to all Trusted Contacts...'
              )
            );
            const appInBackground = AppState.currentState !== 'active';
            openOfflineSms(contacts, summaryText || aiSummary, appInBackground).then((res) => {
              if (res === 'sent') {
                setSmsStatus(
                  L(
                    'တုံ့ပြန်မှုမရှိသဖြင့် Trusted Contacts ထံ SMS ပို့ပြီးပါပြီ။',
                    'No replies — SMS sent to Trusted Contacts.'
                  )
                );
              } else if (res === 'cancelled') {
                setSmsStatus(
                  L(
                    'တုံ့ပြန်မှုမရှိသဖြင့် SMS App ထဲ စာသားအသင့် ဖြည့်ပေးထားပါသည်။',
                    'No replies — emergency SMS pre-filled in SMS app.'
                  )
                );
              } else {
                setSmsStatus(
                  L('ဤစက်တွင် SMS App မရရှိနိုင်ပါ။', 'SMS is unavailable on this device.')
                );
              }
            });
          }
          return;
        }
      }
      setEscalationSecondsLeft(sec);
    }, 1000);
  };

  const triggerCountdown = async (reason: 'voice' | 'motion') => {
    if (countdownVisible || sosVisible) return;
    pauseNativeMic();
    confirmNativeUiCountdown();
    setLockScreenAlertMode(true);
    await stopAudioRecording(monitorRecordingRef.current);
    monitorRecordingRef.current = null;
    setTriggerReason(reason);
    setCountdownVisible(true);
  };
  triggerCountdownRef.current = triggerCountdown;

  const triggerSilentBeacon = async (type: 'duress' | 'battery') => {
    const incidentId = `inc-${Date.now()}`;
    activeIncidentIdRef.current = incidentId;

    const loc = await getCurrentLocationSafe();
    const speed = loc.speedKmh ?? 0;
    const movement = classifyMovementSpeed(speed);
    const summary = await generateEmergencySummary({
      triggerType: type,
      batteryPercent,
      location: loc,
    });

    // Silent 0-Tap Online Dispatch to Family Room (even under Duress 9999!)
    await publishFamilyEvent(settings.familyRoomCode, {
      eventType: 'SOS_ALERT',
      incidentId,
      timestamp: new Date().toISOString(),
      triggerType: type,
      originLocation: loc,
      liveLocation: loc,
      movementState: movement.state,
      speedKmh: speed,
      batteryPercent,
      summary,
      escalationIndex: 0,
    });

    startEscalationWatchdog(incidentId, summary, true);

    const rec = await startAudioRecording(false);
    setTimeout(async () => {
      const uri = await stopAudioRecording(rec);
      const liveNow = await getCurrentLocationSafe();
      const updated = await addLog({
        id: incidentId,
        timestamp: new Date().toISOString(),
        triggerType: type,
        summary,
        audioUri: uri,
        location: { latitude: loc.latitude, longitude: loc.longitude },
        originLocation: loc,
        liveLocation: liveNow,
        movementState: classifyMovementSpeed(liveNow.speedKmh ?? 0).state,
        speedKmh: liveNow.speedKmh ?? 0,
      });
      setLogs(updated);
    }, 15000);
  };

  const activateSosFlow = async (type: EvidenceLog['triggerType']) => {
    cancelNativeCountdown();
    pauseNativeMic();
    setLockScreenAlertMode(true);
    setCountdownVisible(false);
    await stopAudioRecording(monitorRecordingRef.current);
    monitorRecordingRef.current = null;

    const incidentId = `inc-${Date.now()}`;
    activeIncidentIdRef.current = incidentId;

    setSosVisible(true);
    setSmsStatus('');
    setRecordedAudioUri(undefined);
    setRecordingSeconds(0);
    setIsRecordingEvidence(true);

    const origin = await getCurrentLocationSafe();
    setOriginLocation(origin);
    setLiveLocation(origin);
    setLiveSpeedKmh(origin.speedKmh ?? 0);

    const summary = await generateEmergencySummary({
      triggerType: type,
      batteryPercent,
      location: origin,
    });
    setAiSummary(summary);

    // 1. Try 0-Tap Online Dispatch to Family Room (#8829)
    const sentOnline = await publishFamilyEvent(settings.familyRoomCode, {
      eventType: 'SOS_ALERT',
      incidentId,
      timestamp: new Date().toISOString(),
      triggerType: type,
      originLocation: origin,
      liveLocation: origin,
      movementState: classifyMovementSpeed(origin.speedKmh ?? 0).state,
      speedKmh: origin.speedKmh ?? 0,
      batteryPercent,
      summary,
      escalationIndex: 0,
    });
    setOnlineDispatched(sentOnline);

    // 2. If offline, open native SMS composer when app is on-screen, or send directly when locked/background
    if (!sentOnline) {
      const appInBackground = AppState.currentState !== 'active';
      openOfflineSms(contacts, summary, appInBackground).then((res) => {
        if (res === 'sent') {
          setSmsStatus(L('Offline SMS ပို့ပြီးပါပြီ။', 'Offline SMS sent.'));
        } else if (res === 'cancelled') {
          setSmsStatus(
            L(
              'SMS App ထဲ စာသားအသင့် ဖြည့်ပေးထားပါသည်။',
              'Emergency message pre-filled in SMS app.'
            )
          );
        }
      });
    }

    // 3. Start 30-second Escalation Watchdog (auto-opens SMS at the end if Online had 0 replies)
    startEscalationWatchdog(incidentId, summary, sentOnline);

    // 4. Stream Live Trail GPS + Speed updates every 6 seconds
    if (trailUpdateTimerRef.current) clearInterval(trailUpdateTimerRef.current);
    trailUpdateTimerRef.current = setInterval(async () => {
      const latest = await getCurrentLocationSafe();
      setLiveLocation(latest);
      setLiveSpeedKmh(latest.speedKmh ?? 0);
      publishFamilyEvent(settings.familyRoomCode, {
        eventType: 'TRAIL_UPDATE',
        incidentId,
        timestamp: new Date().toISOString(),
        originLocation: origin,
        liveLocation: latest,
        movementState: classifyMovementSpeed(latest.speedKmh ?? 0).state,
        speedKmh: latest.speedKmh ?? 0,
      }).catch(() => {});
    }, 6000);

    // 5. Record 15-second real Audio Evidence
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
        setRecordedAudioUri(uri);
        const finalLoc = await getCurrentLocationSafe();
        const updated = await addLog({
          id: incidentId,
          timestamp: new Date().toISOString(),
          triggerType: type,
          summary,
          audioUri: uri,
          location: { latitude: origin.latitude, longitude: origin.longitude },
          originLocation: origin,
          liveLocation: finalLoc,
          movementState: classifyMovementSpeed(finalLoc.speedKmh ?? 0).state,
          speedKmh: finalLoc.speedKmh ?? 0,
        });
        setLogs(updated);
      }
    }, 1000);
  };

  const handleCloseSos = async () => {
    if (evidenceTimerRef.current) clearInterval(evidenceTimerRef.current);
    if (trailUpdateTimerRef.current) clearInterval(trailUpdateTimerRef.current);
    if (escalationTimerRef.current) clearInterval(escalationTimerRef.current);

    if (evidenceRecordingRef.current) {
      const uri = await stopAudioRecording(evidenceRecordingRef.current);
      evidenceRecordingRef.current = null;
      if (aiSummary && originLocation) {
        const updated = await addLog({
          id: activeIncidentIdRef.current || Date.now().toString(),
          timestamp: new Date().toISOString(),
          triggerType: triggerReason,
          summary: aiSummary,
          audioUri: uri,
          location: {
            latitude: originLocation.latitude,
            longitude: originLocation.longitude,
          },
          originLocation,
          liveLocation: liveLocation ?? originLocation,
          movementState: classifyMovementSpeed(liveSpeedKmh).state,
          speedKmh: liveSpeedKmh,
        });
        setLogs(updated);
      }
    }
    setIsRecordingEvidence(false);
    setSosVisible(false);
    cancelNativeCountdown();
    setLockScreenAlertMode(false);
    if (isProtectionOn) {
      resumeNativeMic();
    }
  };

  const handleOpenOfflineSms = async () => {
    const res = await openOfflineSms(contacts, aiSummary);
    if (res === 'sent') {
      setSmsStatus(L('Offline SMS ပို့ပြီးပါပြီ။', 'Offline SMS sent.'));
    } else if (res === 'cancelled') {
      setSmsStatus(
        L(
          'SMS App ဖွင့်ပြီး စာသားအသင့် ထည့်ပေးထားပါသည်။',
          'Opened SMS app with pre-filled emergency message.'
        )
      );
    } else {
      setSmsStatus(L('ဤစက်တွင် SMS App မရရှိနိုင်ပါ။', 'SMS is unavailable on this device.'));
    }
  };

  const handleDuressCancel = () => {
    cancelNativeCountdown();
    setLockScreenAlertMode(false);
    setCountdownVisible(false);
    setDuressBanner(true);
    setTimeout(() => setDuressBanner(false), 3500);
    triggerSilentBeacon('duress');
    if (isProtectionOn) resumeNativeMic();
  };

  const handleSafeCancel = () => {
    cancelNativeCountdown();
    setLockScreenAlertMode(false);
    setCountdownVisible(false);
    if (isProtectionOn) resumeNativeMic();
  };

  const handleFamilyConfirmResponding = async () => {
    if (!incomingIncident) return;
    const responder =
      settings.guardianName || contacts[escalationIndex]?.name || 'မိသားစုဝင်';
    setFamilyHasResponded(true);
    setResponderAckName(responder);
    await publishFamilyEvent(settings.familyRoomCode, {
      eventType: 'RESPONDER_ACK',
      incidentId: incomingIncident.incidentId,
      timestamp: new Date().toISOString(),
      responderName: responder,
    });
    await triggerSecretHeartbeatVibration();
  };

  const handleConnectAsFamily = async (
    code: string,
    guardianName: string,
    guardianPhone: string
  ): Promise<boolean> => {
    const next: SecuritySettings = {
      ...settings,
      roleMode: 'protected',
      familyRoomCode: code,
      guardianName,
      guardianPhone,
      isFamilyConnected: true,
    };
    setSettings(next);
    await saveSettings(next);

    const ok = await publishFamilyEvent(code, {
      eventType: 'FAMILY_JOINED',
      incidentId: `join-${Date.now()}`,
      timestamp: new Date().toISOString(),
      responderName: guardianName,
      responderPhone: guardianPhone,
    });
    return ok;
  };

  const handleDisconnectFamily = async () => {
    const prevRoom = settings.familyRoomCode || '8829';
    const prevName = settings.guardianName || '';
    const prevPhone = settings.guardianPhone || '';

    const remainingContacts = contacts.filter((c) => !c.isLiveMapPaired);
    setContacts(remainingContacts);
    await saveContacts(remainingContacts);

    const next: SecuritySettings = {
      ...settings,
      isFamilyConnected: false,
      guardianName: '',
      guardianPhone: '',
      connectedGuardians: [],
      familyRoomCode: '8829',
    };
    setSettings(next);
    await saveSettings(next);

    if (prevName || prevPhone) {
      publishFamilyEvent(prevRoom, {
        eventType: 'FAMILY_LEFT',
        incidentId: `leave-${getSessionDeviceId()}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        responderName: prevName,
        responderPhone: prevPhone,
      }).catch(() => {});
    }
  };

  const handleGenerateNewRoomCode = async () => {
    const randomCode = String(Math.floor(1000 + Math.random() * 9000));
    const next: SecuritySettings = {
      ...settings,
      familyRoomCode: randomCode,
      connectedGuardians: [],
    };
    setSettings(next);
    await saveSettings(next);
  };

  const handlePreviewFamilyMap = async () => {
    const sampleOrigin = await getCurrentLocationSafe();
    const sampleLive: GeoPoint = {
      latitude: sampleOrigin.latitude + 0.0022,
      longitude: sampleOrigin.longitude + 0.0018,
      speedKmh: 32,
      timestamp: new Date().toISOString(),
    };
    const incId = `preview-${Date.now()}`;
    activeIncidentIdRef.current = incId;
    setFamilyHasResponded(false);
    setIncomingIncident({
      eventType: 'SOS_ALERT',
      incidentId: incId,
      senderDeviceId: 'preview',
      timestamp: new Date().toISOString(),
      triggerType: 'motion',
      originLocation: sampleOrigin,
      liveLocation: sampleLive,
      movementState: 'vehicle',
      speedKmh: 32,
      summary:
        settings.language === 'my'
          ? '[4Safe Demo] Pin 1 တွင် 2.8G လှုပ်ခါမှု စဖြစ်ပွားပြီး ယခု ကားဖြင့် (32 km/h) ရွေ့လျားနေပါသည်။'
          : '[4Safe Demo] 2.8G motion impact detected at Pin 1 • Moving by vehicle (32 km/h).',
    });
    startEscalationWatchdog(incId, '', false);
    setFamilyModalVisible(true);
  };

  if (!isUnlocked) {
    return (
      <LanguageProvider
        language={settings.language}
        onChangeLanguage={handleChangeLanguage}
      >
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
            onSafeCancel={handleSafeCancel}
            onDuressCancel={handleDuressCancel}
            onTimeoutSos={() => activateSosFlow(triggerReason)}
          />
          <SosActiveModal
            visible={sosVisible}
            roomCode={settings.familyRoomCode}
            onlineDispatched={onlineDispatched}
            recordingSeconds={recordingSeconds}
            isRecording={isRecordingEvidence}
            recordedAudioUri={recordedAudioUri}
            aiSummary={aiSummary}
            originLocation={originLocation}
            liveLocation={liveLocation}
            speedKmh={liveSpeedKmh}
            escalationIndex={escalationIndex}
            escalationSecondsLeft={escalationSecondsLeft}
            responderAckName={responderAckName}
            smsStatus={smsStatus}
            onOpenOfflineSms={handleOpenOfflineSms}
            onClose={handleCloseSos}
          />
          <FamilyRescueModal
            visible={familyModalVisible}
            roomCode={settings.familyRoomCode}
            incident={incomingIncident}
            contacts={contacts}
            escalationIndex={escalationIndex}
            escalationSecondsLeft={escalationSecondsLeft}
            hasResponded={familyHasResponded}
            responderName={responderAckName || L('မိသားစုဝင်', 'Circle Member')}
            onConfirmResponding={handleFamilyConfirmResponding}
            onClose={() => setFamilyModalVisible(false)}
          />
        </SafeAreaProvider>
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider
      language={settings.language}
      onChangeLanguage={handleChangeLanguage}
    >
      <SafeAreaProvider>
        <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
          <StatusBar style="dark" />

          {duressBanner && (
            <View className="mx-6 mt-2 px-4 py-2 rounded-xl bg-[#F6F0E4] border border-[#EDE4D9]">
              <Text className="text-xs text-[#4F1115] text-center font-semibold">
                {L('သတိပေးချက် ပိတ်ပြီး • ကာကွယ်မှု ဆက်လက်ဖွင့်ထားသည်', 'Alarm Cancelled • Protection Active')}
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
              onConnectAsFamily={handleConnectAsFamily}
              onDisconnectFamily={handleDisconnectFamily}
              onGenerateNewRoomCode={handleGenerateNewRoomCode}
              onPreviewFamilyMap={handlePreviewFamilyMap}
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

        {/* Unified 4Safe Bottom Tab Navigation */}
        <View className="min-h-[64px] bg-[#F6F0E4] border-t border-[#EDE4D9] flex-row items-center justify-around px-[4px]">
          {(
            [
              { key: 'guard', label: L('ပင်မ', 'Home'), icon: 'home-outline' },
              { key: 'contacts', label: L('အဆက်အသွယ်', 'Contacts'), icon: 'call-outline' },
              { key: 'logs', label: L('မှတ်တမ်း', 'Logs'), icon: 'list-outline' },
              { key: 'settings', label: L('ဆက်တင်', 'Settings'), icon: 'settings-outline' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setActiveSetting(null);
                  setActiveTab(tab.key);
                }}
                activeOpacity={0.7}
                className="min-w-[64px] flex-1 items-center justify-center gap-[3px] py-[7px]"
              >
                <Ionicons
                  name={tab.icon}
                  size={21}
                  color={active ? '#741116' : '#8C7772'}
                />
                <Text
                  numberOfLines={1}
                  className={`text-[10px] text-center ${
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

        {/* Modals */}
        <CountdownModal
          visible={countdownVisible}
          triggerReason={triggerReason}
          safePin={settings.safePin}
          duressPin={settings.duressPin}
          onSafeCancel={handleSafeCancel}
          onDuressCancel={handleDuressCancel}
          onTimeoutSos={() => activateSosFlow(triggerReason)}
        />

        <SosActiveModal
          visible={sosVisible}
          roomCode={settings.familyRoomCode}
          onlineDispatched={onlineDispatched}
          recordingSeconds={recordingSeconds}
          isRecording={isRecordingEvidence}
          recordedAudioUri={recordedAudioUri}
          aiSummary={aiSummary}
          originLocation={originLocation}
          liveLocation={liveLocation}
          speedKmh={liveSpeedKmh}
          escalationIndex={escalationIndex}
          escalationSecondsLeft={escalationSecondsLeft}
          responderAckName={responderAckName}
          smsStatus={smsStatus}
          onOpenOfflineSms={handleOpenOfflineSms}
          onClose={handleCloseSos}
        />

        <FamilyRescueModal
          visible={familyModalVisible}
          roomCode={settings.familyRoomCode}
          incident={incomingIncident}
          contacts={contacts}
          escalationIndex={escalationIndex}
          escalationSecondsLeft={escalationSecondsLeft}
          hasResponded={familyHasResponded}
          responderName={responderAckName || L('မိသားစုဝင်', 'Circle Member')}
          onConfirmResponding={handleFamilyConfirmResponding}
          onClose={() => setFamilyModalVisible(false)}
        />
      </SafeAreaView>
    </SafeAreaProvider>
    </LanguageProvider>
  );
}
