import React from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FamilyRelayEvent, TrustedContact } from '../types';
import { IncidentTrailMap } from './IncidentTrailMap';
import { useLanguage } from '../i18n/LanguageContext';

interface FamilyRescueModalProps {
  visible: boolean;
  roomCode: string;
  incident: FamilyRelayEvent | null;
  contacts: TrustedContact[];
  escalationIndex: number;
  escalationSecondsLeft: number;
  hasResponded: boolean;
  responderName: string;
  onConfirmResponding: () => void;
  onClose: () => void;
}

export function FamilyRescueModal({
  visible,
  roomCode,
  incident,
  contacts,
  escalationIndex,
  escalationSecondsLeft,
  hasResponded,
  responderName,
  onConfirmResponding,
  onClose,
}: FamilyRescueModalProps) {
  const { L } = useLanguage();
  if (!incident) return null;

  const displayContacts =
    contacts.length > 0
      ? contacts
      : [
          { id: '1', name: L('အမေ (Mom)', 'Mom (Sample)'), phone: '09-790-000-111' },
          { id: '2', name: L('အစ်မ (Sister)', 'Sister (Sample)'), phone: '09-790-000-222' },
        ];

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View className="flex-1 bg-white">
        {/* Urgent Burgundy Header */}
        <View className="bg-[#741116] px-5 pt-12 pb-3.5 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <View className="w-8 h-8 rounded-full bg-white/20 items-center justify-center">
              <Ionicons name="warning" size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text className="text-white font-extrabold text-base">
                {L('🚨 အရေးပေါ် SOS ဝင်လာပါသည်!', '🚨 Emergency SOS Alert!')}
              </Text>
              <Text className="text-white/80 text-xs">
                {L(
                  `မိသားစု လိုင်းနံပါတ် #${roomCode} • Live Incident Map`,
                  `Safety Circle #${roomCode} • Live Incident Map`
                )}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/15"
          >
            <Text className="text-white text-xs font-bold">{L('ပိတ်မည်', 'Close')}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 24, gap: 14 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Interactive Leaflet + OpenStreetMap Incident Trail */}
          <IncidentTrailMap
            originLocation={incident.originLocation}
            liveLocation={incident.liveLocation}
            speedKmh={incident.speedKmh ?? 0}
            height={230}
          />

          {/* AI Incident Summary */}
          {incident.summary ? (
            <View className="rounded-2xl bg-[#FFFCF8] border border-[#EDE4D9] p-3.5">
              <Text className="text-xs font-extrabold text-[#4F1115] mb-1">
                {L('📋 ဖြစ်စဉ် အကျဉ်းချုပ်', '📋 Incident Summary')}
              </Text>
              <Text className="text-xs text-[#6e5a55] leading-5">
                {incident.summary}
              </Text>
            </View>
          ) : null}

          {/* 30s Escalation Cascade Card */}
          <View className="rounded-2xl bg-[#FFFCF8] border border-[#EDE4D9] p-3.5 gap-2">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-xs font-extrabold text-[#4F1115]">
                {L('🔔 မသိမချင်း အဆင့်ဆင့်နှိုးဆော်မှု (30s)', '🔔 30s Escalation Cascade')}
              </Text>
              <Text
                className={`text-xs font-bold ${
                  hasResponded ? 'text-[#2E7D59]' : 'text-[#941B25]'
                }`}
              >
                {hasResponded
                  ? L(`✓ ${responderName} သွားကူနေပြီ`, `✓ ${responderName} Responding`)
                  : escalationSecondsLeft === 0
                  ? L('📩 SMS Fallback ပို့ပြီး', '📩 SMS Fallback Sent')
                  : L(`အဆင့် ${escalationIndex + 1} (${escalationSecondsLeft}s)`, `Stage ${escalationIndex + 1} (${escalationSecondsLeft}s)`)}
              </Text>
            </View>

            {displayContacts.map((c, idx) => {
              const isCurrent = !hasResponded && idx === escalationIndex;
              const isPast = !hasResponded && idx < escalationIndex;
              return (
                <View
                  key={c.id}
                  className={`px-3 py-2.5 rounded-xl border flex-row items-center justify-between ${
                    isCurrent
                      ? 'bg-[#F6E4E6] border-[#741116]'
                      : 'bg-[#F6F0E4] border-[#EDE4D9]'
                  }`}
                >
                  <View>
                    <Text className="text-xs font-bold text-[#4F1115]">
                      {idx + 1}. {c.name}
                    </Text>
                    <Text className="text-[11px] text-[#6e5a55]">
                      {hasResponded && idx === escalationIndex
                        ? L('သွားရောက် ကူညီနေပါပြီ', 'Actively responding now')
                        : isCurrent
                        ? L(`အချက်ပေးနှိုးနေသည်... (${escalationSecondsLeft}s ကျန်)`, `Alerting... (${escalationSecondsLeft}s left)`)
                        : isPast
                        ? L('စက္ကန့် ၃၀ အတွင်း တုံ့ပြန်မှုမရှိ (ကျော်ပြီး)', 'No reply within 30s (Escalated)')
                        : L('အလှည့်ကျ စောင့်ဆိုင်းနေသည်', 'Standing by in queue')}
                    </Text>
                  </View>
                  <View
                    className={`px-2 py-0.5 rounded ${
                      isCurrent ? 'bg-[#741116]' : 'bg-[#EDE4D9]'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-bold ${
                        isCurrent ? 'text-white' : 'text-[#6e5a55]'
                      }`}
                    >
                      {isCurrent ? 'ALERTING' : isPast ? 'NO REPLY' : 'STANDBY'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* I'm Responding Action Button -> triggers Secret 3x Vibrate on Victim Phone */}
          <TouchableOpacity
            onPress={onConfirmResponding}
            disabled={hasResponded}
            activeOpacity={0.85}
            className={`py-4 rounded-2xl items-center justify-center flex-row gap-2 ${
              hasResponded ? 'bg-[#2E7D59]' : 'bg-[#741116]'
            }`}
          >
            <Ionicons
              name={hasResponded ? 'checkmark-circle' : 'notifications'}
              size={19}
              color="#FFFFFF"
            />
            <Text className="text-white font-extrabold text-sm">
              {hasResponded
                ? L('✓ အကြောင်းကြားပြီး (3x လျှို့ဝှက်တုန်ခါမှု ပို့ပြီး)', '✓ Confirmed (3x Secret Vibration Sent)')
                : L('🚨 ငါသွားကူနေပြီ (I’m Responding)', "🚨 I'm Responding Now")}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}
