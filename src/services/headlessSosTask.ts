import * as Battery from 'expo-battery';
import { addLog, loadContacts, loadSettings } from './storageService';
import {
  classifyMovementSpeed,
  generateEmergencySummary,
} from './localAiService';
import {
  getCurrentLocationSafe,
  triggerSecretHeartbeatVibration,
} from './deviceService';
import { publishFamilyEvent, subscribeFamilyRoom } from './familyRelayService';
import { resumeNativeMic, sendDirectNativeSms } from './nativeGuardBridge';

let headlessRunning = false;

export async function runHeadlessSosTask(taskData?: {
  reason?: 'voice' | 'motion';
  timestamp?: number;
}): Promise<void> {
  if (headlessRunning) return;
  headlessRunning = true;

  try {
    const reason = taskData?.reason === 'voice' ? 'voice' : 'motion';
    const [contacts, settings, origin] = await Promise.all([
      loadContacts(),
      loadSettings(),
      getCurrentLocationSafe(),
    ]);

    let batteryPercent: number | null = null;
    try {
      const level = await Battery.getBatteryLevelAsync();
      if (level >= 0) batteryPercent = Math.round(level * 100);
    } catch {
      batteryPercent = null;
    }

    const summary = await generateEmergencySummary({
      triggerType: reason,
      batteryPercent,
      location: origin,
    });

    const incidentId = `inc-bg-${Date.now()}`;
    const room = settings.familyRoomCode || '8829';

    const sentOnline = await publishFamilyEvent(room, {
      eventType: 'SOS_ALERT',
      incidentId,
      timestamp: new Date().toISOString(),
      triggerType: reason,
      originLocation: origin,
      liveLocation: origin,
      movementState: classifyMovementSpeed(origin.speedKmh ?? 0).state,
      speedKmh: origin.speedKmh ?? 0,
      batteryPercent,
      summary,
      escalationIndex: 0,
    });

    await addLog({
      id: incidentId,
      timestamp: new Date().toISOString(),
      triggerType: reason,
      summary,
      location: { latitude: origin.latitude, longitude: origin.longitude },
      originLocation: origin,
      liveLocation: origin,
      movementState: classifyMovementSpeed(origin.speedKmh ?? 0).state,
      speedKmh: origin.speedKmh ?? 0,
    });

    const phones = contacts.map((c) => c.phone).filter(Boolean);
    const targetPhones = phones.length > 0 ? phones : ['09-790-000-111'];

    if (!sentOnline) {
      await sendDirectNativeSms(targetPhones, summary);
      return;
    }

    // Online: stream Live Trail updates & wait for Safety Circle responder or send SMS fallback
    await new Promise<void>((resolve) => {
      let finished = false;
      let stage = 0;
      const maxStage = Math.min(2, Math.max(0, contacts.length - 1));
      let stageSec = 30;

      const cleanup = (
        unsubscribe: () => void,
        trailTimer: ReturnType<typeof setInterval>,
        escTimer: ReturnType<typeof setInterval>
      ) => {
        if (finished) return;
        finished = true;
        clearInterval(trailTimer);
        clearInterval(escTimer);
        unsubscribe();
        resolve();
      };

      const unsubscribe = subscribeFamilyRoom(room, (ev) => {
        if (ev.eventType === 'RESPONDER_ACK' && ev.incidentId === incidentId) {
          triggerSecretHeartbeatVibration().catch(() => {});
          cleanup(unsubscribe, trailTimer, escTimer);
        }
      });

      const trailTimer = setInterval(async () => {
        const latest = await getCurrentLocationSafe();
        publishFamilyEvent(room, {
          eventType: 'TRAIL_UPDATE',
          incidentId,
          timestamp: new Date().toISOString(),
          originLocation: origin,
          liveLocation: latest,
          movementState: classifyMovementSpeed(latest.speedKmh ?? 0).state,
          speedKmh: latest.speedKmh ?? 0,
        }).catch(() => {});
      }, 6000);

      const escTimer = setInterval(async () => {
        stageSec -= 1;
        if (stageSec > 0) return;

        if (stage < maxStage) {
          stage += 1;
          stageSec = 30;
          publishFamilyEvent(room, {
            eventType: 'ESCALATE',
            incidentId,
            timestamp: new Date().toISOString(),
            escalationIndex: stage,
          }).catch(() => {});
        } else {
          await sendDirectNativeSms(targetPhones, summary);
          cleanup(unsubscribe, trailTimer, escTimer);
        }
      }, 1000);
    });
  } finally {
    headlessRunning = false;
    resumeNativeMic();
  }
}
