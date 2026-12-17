import React from 'react';
import { Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NeuButton, NeuCard } from '../components/NeuSurface';

interface GuardScreenProps {
  isProtectionOn: boolean;
  onToggleProtection: (val: boolean) => void;
  batteryPercent: number | null;
  gpsReady: boolean;
  voiceListening: boolean;
  motionActive: boolean;
  onManualSos: () => void;
  onSimulateMotion: () => void;
  onSimulateVoice: () => void;
}

export function GuardScreen({
  isProtectionOn,
  onToggleProtection,
  batteryPercent,
  gpsReady,
  voiceListening,
  motionActive,
  onManualSos,
  onSimulateMotion,
  onSimulateVoice,
}: GuardScreenProps) {
  const lowBattery = batteryPercent !== null && batteryPercent <= 10;

  return (
    <View className="flex-1 px-6 pt-3 pb-2 justify-between">
      {/* Top Status Pills */}
      <View className="flex-row justify-between items-center">
        <NeuCard
          variant="debossed"
          className="px-3.5 py-1.5 rounded-full flex-row items-center gap-1.5"
        >
          <View
            className={`w-2 h-2 rounded-full ${
              gpsReady ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <Text className="text-xs text-slate-300 font-medium">
            {gpsReady ? 'GPS: Ready' : 'GPS: Demo'}
          </Text>
        </NeuCard>

        <NeuCard
          variant="debossed"
          className="px-3.5 py-1.5 rounded-full flex-row items-center gap-1.5"
        >
          <Ionicons
            name="battery-half"
            size={13}
            color={lowBattery ? '#FB7185' : '#94A3B8'}
          />
          <Text
            className={`text-xs font-medium ${
              lowBattery ? 'text-rose-400' : 'text-slate-300'
            }`}
          >
            Battery: {batteryPercent !== null ? `${batteryPercent}%` : '85%'}
          </Text>
        </NeuCard>
      </View>

      {/* Title */}
      <View className="items-center mt-1">
        <Text className="text-2xl font-bold text-slate-100">Active Guard</Text>
      </View>

      {/* Hero Extruded 3D Coral SOS Button */}
      <View className="items-center justify-center my-2">
        <View
          className="w-48 h-48 rounded-full items-center justify-center"
          style={{
            backgroundColor: '#191D24',
            borderWidth: 1,
            borderColor: '#2B313D',
            shadowColor: '#0A0C10',
            shadowOffset: { width: 8, height: 10 },
            shadowOpacity: 0.7,
            shadowRadius: 14,
            elevation: 8,
          }}
        >
          <NeuButton
            variant="coral"
            onPress={onManualSos}
            className="w-36 h-36 rounded-full items-center justify-center"
          >
            <Text className="text-white text-3xl font-extrabold tracking-wider">
              SOS
            </Text>
          </NeuButton>
        </View>
      </View>

      {/* Protection Toggle */}
      <NeuCard
        variant="raised"
        className="px-5 py-3 flex-row items-center justify-between self-center w-64 rounded-full"
      >
        <Text className="text-slate-100 font-semibold text-sm">
          Protection: {isProtectionOn ? 'ON' : 'OFF'}
        </Text>
        <Switch
          value={isProtectionOn}
          onValueChange={onToggleProtection}
          trackColor={{ false: '#14171D', true: '#10B981' }}
          thumbColor="#F8FAFC"
        />
      </NeuCard>

      {/* Sensor Status Cards */}
      <View className="gap-3 mt-2">
        <NeuCard
          variant="raised"
          className="px-4 py-3.5 flex-row items-center gap-3.5"
        >
          <NeuCard
            variant="debossed"
            className="w-10 h-10 rounded-full items-center justify-center"
          >
            <Ionicons
              name="mic"
              size={18}
              color={voiceListening ? '#FB7185' : '#64748B'}
            />
          </NeuCard>
          <View className="flex-1">
            <Text className="text-slate-100 font-semibold text-sm">
              Voice Distress AI
            </Text>
            <Text className="text-xs text-slate-400">
              {voiceListening
                ? 'Listening (Offline Acoustic Model)'
                : 'Standby'}
            </Text>
          </View>
          <View
            className={`w-2.5 h-2.5 rounded-full ${
              voiceListening ? 'bg-emerald-400' : 'bg-slate-600'
            }`}
          />
        </NeuCard>

        <NeuCard
          variant="raised"
          className="px-4 py-3.5 flex-row items-center gap-3.5"
        >
          <NeuCard
            variant="debossed"
            className="w-10 h-10 rounded-full items-center justify-center"
          >
            <Ionicons
              name="phone-portrait-outline"
              size={18}
              color={motionActive ? '#38BDF8' : '#64748B'}
            />
          </NeuCard>
          <View className="flex-1">
            <Text className="text-slate-100 font-semibold text-sm">
              Motion Sensor
            </Text>
            <Text className="text-xs text-slate-400">
              {motionActive
                ? 'Active (Shake & Impact Detection)'
                : 'Standby'}
            </Text>
          </View>
          <View
            className={`w-2.5 h-2.5 rounded-full ${
              motionActive ? 'bg-emerald-400' : 'bg-slate-600'
            }`}
          />
        </NeuCard>
      </View>

      {/* Compact Demo Trigger Bar for Pitch Testing */}
      <View className="flex-row justify-center gap-3 mt-2">
        <NeuButton
          onPress={onSimulateMotion}
          className="px-3.5 py-2 rounded-xl flex-row items-center gap-1.5"
        >
          <Ionicons name="pulse" size={14} color="#38BDF8" />
          <Text className="text-xs text-slate-300 font-medium">
            Test Shake
          </Text>
        </NeuButton>
        <NeuButton
          onPress={onSimulateVoice}
          className="px-3.5 py-2 rounded-xl flex-row items-center gap-1.5"
        >
          <Ionicons name="mic-outline" size={14} color="#FB7185" />
          <Text className="text-xs text-slate-300 font-medium">
            Test Voice
          </Text>
        </NeuButton>
      </View>
    </View>
  );
}
