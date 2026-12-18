export type MovementState = 'stationary' | 'walking' | 'vehicle';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  speedKmh?: number;
  timestamp?: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  isLiveMapPaired?: boolean;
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
  originLocation?: GeoPoint;
  liveLocation?: GeoPoint;
  movementState?: MovementState;
  speedKmh?: number;
  responderName?: string;
}

export interface SecuritySettings {
  safePin: string;
  duressPin: string;
  language: 'my' | 'en';
  voiceKeyword: string;
  motionThresholdG: number;
  familyRoomCode: string;
  roleMode: 'protected' | 'family';
  guardianName?: string;
  guardianPhone?: string;
  isFamilyConnected?: boolean;
  connectedGuardians?: string[];
}

export interface FamilyRelayEvent {
  eventType:
    | 'FAMILY_JOINED'
    | 'FAMILY_LEFT'
    | 'SOS_ALERT'
    | 'TRAIL_UPDATE'
    | 'ESCALATE'
    | 'RESPONDER_ACK';
  incidentId: string;
  senderDeviceId: string;
  timestamp: string;
  triggerType?: EvidenceLog['triggerType'];
  originLocation?: GeoPoint;
  liveLocation?: GeoPoint;
  movementState?: MovementState;
  speedKmh?: number;
  batteryPercent?: number | null;
  summary?: string;
  escalationIndex?: number;
  responderName?: string;
  responderPhone?: string;
}
