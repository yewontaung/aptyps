import { EvidenceLog, MovementState } from '../types';
import { buildGoogleMapsUrl } from './deviceService';

export interface MotionSample {
  x: number;
  y: number;
  z: number;
}

export interface DistressAnalysis {
  isDistress: boolean;
  confidence: number;
  reason: string;
}

export function classifyMovementSpeed(speedKmh = 0): {
  state: MovementState;
  labelMy: string;
  labelEn: string;
} {
  if (speedKmh >= 15) {
    return {
      state: 'vehicle',
      labelMy: `ကား/ဆိုင်ကယ်ဖြင့် ရွေ့နေသည် (${speedKmh} km/h)`,
      labelEn: `Moving by Vehicle (${speedKmh} km/h)`,
    };
  }
  if (speedKmh >= 2) {
    return {
      state: 'walking',
      labelMy: `ခြေလျင် ရွေ့လျားနေသည် (${speedKmh} km/h)`,
      labelEn: `Moving on Foot (${speedKmh} km/h)`,
    };
  }
  return {
    state: 'stationary',
    labelMy: 'ရပ်တန့်နေသည် (0 km/h)',
    labelEn: 'Stationary (0 km/h)',
  };
}

/**
 * On-Device Local Motion Impact Classifier (100% Offline).
 */
export function classifyMotionImpact(
  sample: MotionSample,
  recentMagnitudes: number[],
  impactThresholdG = 2.8
): { isImpact: boolean; magnitude: number; updatedWindow: number[] } {
  const magnitude = Math.sqrt(
    sample.x * sample.x + sample.y * sample.y + sample.z * sample.z
  );
  const updatedWindow = [...recentMagnitudes, magnitude].slice(-8);

  const highPeaks = updatedWindow.filter(
    (m) => m > impactThresholdG - 0.45
  ).length;
  const isImpact = magnitude > impactThresholdG || highPeaks >= 3;

  return { isImpact, magnitude, updatedWindow };
}

/**
 * On-Device Local Acoustic Distress Classifier (100% Offline).
 * Uses an adaptive ambient noise floor (SNR) + multi-frame burst gating
 * to detect urgent distress shouts while rejecting single door slams/claps
 * and steady loud ambient noise (traffic/music).
 */
export function classifyAcousticDistress(
  meteringDb: number | undefined,
  recentDbWindow: number[]
): { analysis: DistressAnalysis; updatedWindow: number[] } {
  if (meteringDb === undefined || Number.isNaN(meteringDb)) {
    return {
      analysis: { isDistress: false, confidence: 0, reason: 'No audio metering' },
      updatedWindow: recentDbWindow,
    };
  }

  // Clamp digital silence (-160 dBFS) so it does not artificially drag down baseline SNR
  const clampedDb = Math.max(-65, meteringDb);
  const updatedWindow = [...recentDbWindow, clampedDb].slice(-24);

  // Ambient baseline from older/lower samples (falls back to -48 dBFS on startup)
  const ambientPool =
    updatedWindow.length > 6 ? updatedWindow.slice(0, -4) : updatedWindow;
  const sortedAmbient = [...ambientPool].sort((a, b) => a - b);
  const baselineDb =
    sortedAmbient.length >= 4
      ? sortedAmbient[Math.floor(sortedAmbient.length * 0.4)]
      : -48;

  // Inspect recent ~1.75s (5 frames @ 350ms) to filter out brief door slams/claps
  const burstSlice = updatedWindow.slice(-5);
  const burstThreshold = Math.max(-26, baselineDb + 14);
  const peakThreshold = Math.max(-20, baselineDb + 17);

  const distressFrames = burstSlice.filter((db) => db >= burstThreshold).length;
  const peakDb = Math.max(...burstSlice);
  const snrDb = Math.round(peakDb - baselineDb);

  if (distressFrames >= 2 && peakDb >= peakThreshold) {
    return {
      analysis: {
        isDistress: true,
        confidence: Math.min(0.96, 0.7 + distressFrames * 0.06),
        reason: `Sustained vocal distress (+${snrDb} dB above ambient, peak ${Math.round(peakDb)} dBFS)`,
      },
      updatedWindow: [],
    };
  }

  return {
    analysis: {
      isDistress: false,
      confidence: Math.min(0.6, distressFrames / 5),
      reason: `Ambient floor ${Math.round(baselineDb)} dBFS (within normal range)`,
    },
    updatedWindow,
  };
}

/**
 * Offline-First Emergency Summary Generator with 1-Tap Google Maps Link & AI Movement State.
 */
export async function generateEmergencySummary(params: {
  triggerType: EvidenceLog['triggerType'];
  batteryPercent: number | null;
  location?: { latitude: number; longitude: number; speedKmh?: number };
  acousticNote?: string;
}): Promise<string> {
  const timeStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const triggerLabelMap: Record<EvidenceLog['triggerType'], string> = {
    voice: 'Voice Distress AI detected urgent vocal distress',
    motion: 'Motion AI detected sudden violent shake or impact',
    duress: 'Silent SOS triggered via Secret Duress PIN (possible coercion)',
    battery: 'Low-Battery (<10%) Last-Gasp Beacon triggered',
    manual: 'Manual SOS button activated',
  };

  const triggerDesc = triggerLabelMap[params.triggerType];
  const movement = classifyMovementSpeed(params.location?.speedKmh ?? 0);
  const mapLink = params.location
    ? buildGoogleMapsUrl(params.location.latitude, params.location.longitude)
    : '';
  const locText = params.location
    ? `Map: ${mapLink} (${movement.labelMy})`
    : 'GPS: Unavailable';
  const batText =
    params.batteryPercent !== null ? `Battery: ${params.batteryPercent}%` : '';

  const localSummary = `[4Safe SOS • ${timeStr}] ${triggerDesc}.${
    params.acousticNote ? ` (${params.acousticNote})` : ''
  } ${locText}${batText ? ` • ${batText}` : ''}`;

  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    return localSummary;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Rewrite this emergency alert into a clear, urgent 2-sentence SMS for family members. Keep the exact Google Maps URL and battery percentage intact:\n\n${localSummary}`,
                },
              ],
            },
          ],
        }),
      }
    );
    clearTimeout(timeout);

    if (!response.ok) return localSummary;
    const data = await response.json();
    const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return aiText || localSummary;
  } catch {
    return localSummary;
  }
}
