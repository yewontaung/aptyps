import React from 'react';
import { Modal, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NeuButton, NeuCard } from './NeuSurface';

interface SosActiveModalProps {
  visible: boolean;
  recordingSeconds: number;
  isRecording: boolean;
  aiSummary: string;
  location?: { latitude: number; longitude: number };
  smsStatus: string;
  onOpenOfflineSms: () => void;
  onClose: () => void;
}

const WAVE_BARS = [14, 28, 42, 20, 48, 34, 52, 24, 44, 30, 18, 38, 26, 16];

export function SosActiveModal({
  visible,
  recordingSeconds,
  isRecording,
  aiSummary,
  location,
  smsStatus,
  onOpenOfflineSms,
  onClose,
}: SosActiveModalProps) {
  const progressPct = Math.min(100, Math.round((recordingSeconds / 15) * 100));

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View className="flex-1 bg-[#1E222A] px-6 pt-14 pb-8 justify-between">
        {/* Top SOS ACTIVE Badge */}
        <View className="items-center">
          <View className="bg-rose-600 px-6 py-2.5 rounded-full shadow-lg border border-rose-400/50">
            <Text className="text-white font-extrabold tracking-widest text-sm">
              SOS ACTIVE
            </Text>
          </View>
          <Text className="text-xs text-slate-400 mt-2">
            Offline-Ready Emergency Response
          </Text>
        </View>

        {/* Recessed 15s Audio Evidence Card */}
        <NeuCard variant="debossed" className="p-5">
          <View className="flex-row items-center justify-center gap-1.5 h-14 mb-3">
            {WAVE_BARS.map((h, i) => (
              <View
                key={i}
                className={`w-1.5 rounded-full ${
                  isRecording
                    ? i % 2 === 0
                      ? 'bg-rose-500'
                      : 'bg-rose-400/70'
                    : 'bg-emerald-400'
                }`}
                style={{ height: isRecording ? h : Math.max(10, h * 0.5) }}
              />
            ))}
          </View>

          <Text className="text-center text-slate-100 font-semibold text-sm">
            {isRecording
              ? 'Recording Audio Evidence...'
              : '15s Audio Evidence Saved Locally'}
          </Text>
          <Text className="text-center text-slate-400 text-xs mt-1 mb-3">
            {recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}s
            / 15s
          </Text>

          <View className="w-full h-2 bg-[#12151B] rounded-full overflow-hidden">
            <View
              className={`h-full rounded-full ${
                isRecording ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </View>
        </NeuCard>

        {/* Raised AI Emergency Summary Card */}
        <NeuCard variant="raised" className="p-5">
          <View className="flex-row items-center gap-2 mb-2">
            <Ionicons name="sparkles" size={16} color="#FB7185" />
            <Text className="text-slate-100 font-bold text-sm">
              AI Emergency Summary
            </Text>
          </View>
          <Text className="text-slate-300 text-xs leading-5">{aiSummary}</Text>
          {location && (
            <View className="flex-row items-center gap-1.5 mt-3 pt-3 border-t border-slate-700/50">
              <Ionicons name="location-outline" size={14} color="#94A3B8" />
              <Text className="text-slate-400 text-xs">
                GPS: {location.latitude.toFixed(4)}° N,{' '}
                {location.longitude.toFixed(4)}° E
              </Text>
            </View>
          )}
        </NeuCard>

        {/* Bottom Actions */}
        <View className="gap-3">
          {smsStatus ? (
            <Text className="text-center text-xs text-emerald-400">
              {smsStatus}
            </Text>
          ) : null}

          <NeuButton
            variant="coral"
            onPress={onOpenOfflineSms}
            className="py-4 px-5 flex-row items-center justify-center gap-2"
          >
            <Ionicons name="chatbubble-ellipses" size={20} color="#FFFFFF" />
            <Text className="text-white font-bold text-base">
              Open Offline SMS (1-Tap)
            </Text>
          </NeuButton>

          <NeuButton
            variant="default"
            onPress={onClose}
            className="py-3.5 items-center justify-center"
          >
            <Text className="text-slate-300 font-semibold text-sm">
              Return to Guard Screen
            </Text>
          </NeuButton>
        </View>
      </View>
    </Modal>
  );
}
