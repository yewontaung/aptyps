import { EvidenceLog } from '../types';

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

/**
 * On-Device Local Motion Impact Classifier (100% Offline).
 * Evaluates G-force magnitude over a short sliding window to distinguish
 * normal walking (~1.0-1.4G) from sudden violent shake or impact (>2.4G).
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

  const highPeaks = updatedWindow.filter((m) => m > impactThresholdG - 0.45).length;
  const isImpact = magnitude > impactThresholdG || highPeaks >= 3;

  return { isImpact, magnitude, updatedWindow };
}

/**
 * On-Device Local Acoustic Distress Classifier (100% Offline).
 * Analyzes expo-av dB metering (-160 to 0 dBFS) for sustained loud distress bursts
 * rather than brief single-frame noises (e.g., door slam or clap).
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

  const updatedWindow = [...recentDbWindow, meteringDb].slice(-10);
  // Sustained loud speech/screaming typically exceeds -18 dBFS across multiple frames
  const loudFrames = updatedWindow.filter((db) => db > -18).length;
  const peakDb = Math.max(...updatedWindow);

  if (loudFrames >= 4 && peakDb > -12) {
    return {
      analysis: {
        isDistress: true,
        confidence: Math.min(0.96, 0.65 + loudFrames * 0.05),
        reason: `Sustained acoustic distress burst (${Math.round(peakDb)} dBFS)`,
      },
      updatedWindow: [],
    };
  }

  return {
    analysis: {
      isDistress: false,
      confidence: loudFrames / 10,
      reason: 'Ambient noise within normal range',
    },
    updatedWindow,
  };
}

/**
 * Offline-First Emergency Summary Generator.
 * Works 100% locally without internet; optionally enhances with Gemini 2.5 Flash
 * if EXPO_PUBLIC_GEMINI_API_KEY is configured and device is online.
 */
export async function generateEmergencySummary(params: {
  triggerType: EvidenceLog['triggerType'];
  batteryPercent: number | null;
  location?: { latitude: number; longitude: number };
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
  const locText = params.location
    ? `GPS: ${params.location.latitude.toFixed(4)}° N, ${params.location.longitude.toFixed(4)}° E`
    : 'GPS: Unavailable (Last known cell area)';
  const batText =
    params.batteryPercent !== null ? `Battery: ${params.batteryPercent}%` : '';

  const localSummary = `[SOS ALERT • ${timeStr}] ${triggerDesc}.${
    params.acousticNote ? ` (${params.acousticNote})` : ''
  } ${locText}${batText ? ` • ${batText}` : ''}.`;

  // Optional online Gemini 2.5 Flash refinement when API key is provided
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
                  text: `Rewrite this emergency alert into one clear, urgent 2-sentence SMS for family members. Keep exact GPS and battery numbers intact:\n\n${localSummary}`,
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
    // Offline or timeout -> instant fallback to local summary
    return localSummary;
  }
}
