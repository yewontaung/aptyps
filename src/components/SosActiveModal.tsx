import React from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GeoPoint } from '../types';
import { IncidentTrailMap } from './IncidentTrailMap';

interface SosActiveModalProps {
  visible: boolean;
  roomCode: string;
  onlineDispatched: boolean;
  recordingSeconds: number;
  isRecording: boolean;
  recordedAudioUri?: string;
  aiSummary: string;
  originLocation?: GeoPoint;
  liveLocation?: GeoPoint;
  speedKmh?: number;
  escalationIndex: number;
  escalationSecondsLeft: number;
  responderAckName: string | null;
  smsStatus: string;
  onOpenOfflineSms: () => void;
  onClose: () => void;
}

export function SosActiveModal({
  visible,
  roomCode,
  onlineDispatched,
  recordingSeconds,
  isRecording,
  recordedAudioUri,
  aiSummary,
  originLocation,
  liveLocation,
  speedKmh = 0,
  escalationIndex,
  escalationSecondsLeft,
  responderAckName,
  smsStatus,
  onOpenOfflineSms,
  onClose,
}: SosActiveModalProps) {
  const progressPct = Math.min(100, Math.round((recordingSeconds / 15) * 100));

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View className="flex-1 bg-white">
        {/* Top Header */}
        <View className="bg-[#F6F0E4] border-b border-[#EDE4D9] px-5 pt-12 pb-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <View className="px-3 py-1 rounded-full bg-[#941B25]">
              <Text className="text-white font-extrabold text-xs tracking-wider">
                SOS ACTIVE
              </Text>
            </View>
            <Text className="text-xs font-bold text-[#4F1115]">
              လိုင်း #{roomCode}
            </Text>
          </View>
          <View
            className={`px-2.5 py-1 rounded-lg ${
              onlineDispatched ? 'bg-[#E8F3EC]' : 'bg-amber-100'
            }`}
          >
            <Text
              className={`text-[11px] font-bold ${
                onlineDispatched ? 'text-[#2E7D59]' : 'text-amber-800'
              }`}
            >
              {onlineDispatched ? '✓ Online Auto-Sent' : 'Offline SMS Mode'}
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1 px-5 pt-3.5"
          contentContainerStyle={{ paddingBottom: 24, gap: 12 }}
          showsVerticalScrollIndicator={false}
        >
          {/* 15s Audio Evidence Progress Card */}
          <View className="rounded-2xl bg-[#FFFCF8] border border-[#EDE4D9] p-3.5">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-2">
                <Ionicons
                  name={isRecording ? 'mic' : 'checkmark-circle'}
                  size={17}
                  color={isRecording ? '#941B25' : '#2E7D59'}
                />
                <Text className="text-xs font-extrabold text-[#4F1115]">
                  {isRecording
                    ? '၁၅ စက္ကန့် အသံသက်သေ ဖမ်းယူနေသည်...'
                    : '၁၅ စက္ကန့် အသံသက်သေ သိမ်းဆည်းပြီး (Pin 1)'}
                </Text>
              </View>
              <Text className="text-xs font-bold text-[#8C7772]">
                {recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}s / 15s
              </Text>
            </View>
            <View className="w-full h-2 bg-[#EDE4D9] rounded-full overflow-hidden">
              <View
                className={`h-full rounded-full ${
                  isRecording ? 'bg-[#941B25]' : 'bg-[#2E7D59]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </View>
          </View>

          {/* Interactive Leaflet + OpenStreetMap Incident Trail Map */}
          <IncidentTrailMap
            originLocation={originLocation}
            liveLocation={liveLocation}
            speedKmh={speedKmh}
            audioUri={recordedAudioUri}
            isRecordingAudio={isRecording}
            height={205}
          />

          {/* Secret Haptic Confirmation / 30s Escalation Status */}
          <View
            className={`rounded-2xl p-3.5 border ${
              responderAckName
                ? 'bg-[#E8F3EC] border-[#2E7D59]'
                : 'bg-[#F6F0E4] border-[#EDE4D9]'
            }`}
          >
            <View className="flex-row items-center gap-2.5">
              <Ionicons
                name={responderAckName ? 'phone-portrait' : 'time-outline'}
                size={19}
                color={responderAckName ? '#2E7D59' : '#741116'}
              />
              <View className="flex-1">
                <Text
                  className={`text-xs font-extrabold ${
                    responderAckName
                      ? 'text-[#2E7D59]'
                      : escalationSecondsLeft === 0
                      ? 'text-[#941B25]'
                      : 'text-[#4F1115]'
                  }`}
                >
                  {responderAckName
                    ? `📳 3x လျှို့ဝှက်တုန်ခါမှု ရရှိပြီ — ${responderAckName} သွားကူနေပြီ!`
                    : escalationSecondsLeft === 0
                    ? '📩 တစ်ဦးမှ မတုံ့ပြန်သဖြင့် SMS ပို့ပေးနေသည်!'
                    : `မိသားစု အဆင့်ဆင့် နှိုးဆော်နေသည် (အဆင့် ${escalationIndex + 1} • ${escalationSecondsLeft}s)`}
                </Text>
                <Text className="text-[11px] text-[#6e5a55] mt-0.5">
                  {responderAckName
                    ? 'မိသားစုဘက်မှ အတည်ပြုပြီးဖြစ်၍ ဖုန်း ၃ ချက် တုန်ခါအသိပေးပြီးပါပြီ။'
                    : escalationSecondsLeft === 0
                    ? 'Trusted Contacts အားလုံးထံ Google Maps Link ပါသော SMS App ဖွင့်ပေးပြီးပါပြီ။'
                    : 'စက္ကန့် ၃၀ အတွင်း မတုံ့ပြန်ပါက နောက်တစ်ဦးထံ လွှဲပြီး နောက်ဆုံးတွင် SMS ပို့ပါမည်။'}
                </Text>
              </View>
            </View>
          </View>

          {/* AI Emergency Summary Card */}
          <View className="rounded-2xl bg-[#FFFCF8] border border-[#EDE4D9] p-3.5">
            <View className="flex-row items-center gap-1.5 mb-1">
              <Ionicons name="sparkles" size={14} color="#741116" />
              <Text className="text-xs font-extrabold text-[#4F1115]">
                AI အရေးပေါ် အကျဉ်းချုပ် (Google Maps Link ပါဝင်)
              </Text>
            </View>
            <Text className="text-xs text-[#6e5a55] leading-5">{aiSummary}</Text>
          </View>

          {/* SMS Fallback & Close Buttons */}
          {smsStatus ? (
            <Text className="text-center text-xs font-semibold text-[#2E7D59]">
              {smsStatus}
            </Text>
          ) : null}

          <TouchableOpacity
            onPress={onOpenOfflineSms}
            activeOpacity={0.85}
            className="py-3.5 px-5 rounded-2xl bg-[#741116] flex-row items-center justify-center gap-2"
          >
            <Ionicons name="chatbubble-ellipses" size={18} color="#FFFFFF" />
            <Text className="text-white font-extrabold text-sm">
              Offline SMS ဖွင့်ပို့ရန် (1-Tap)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.8}
            className="py-3 rounded-2xl bg-[#F6F0E4] border border-[#EDE4D9] items-center justify-center"
          >
            <Text className="text-[#4F1115] font-bold text-xs">
              ပင်မစာမျက်နှာသို့ ပြန်သွားရန်
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}
