export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
}

export interface EvidenceLog {
  id: string;
  timestamp: string;
  triggerType: 'voice' | 'motion' | 'manual' | 'duress' | 'battery';
  summary: string;
  audioUri?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
}

export interface SecuritySettings {
  safePin: string;
  duressPin: string;
  language: 'my' | 'en';
  voiceKeyword: string;
  motionThresholdG: number;
}
