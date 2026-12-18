import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { EvidenceLog } from '../types';
import { IncidentTrailMap } from '../components/IncidentTrailMap';
import { useLanguage } from '../i18n/LanguageContext';

interface LogsScreenProps {
  logs: EvidenceLog[];
}

type FilterType = 'all' | 'voice' | 'motion' | 'duress';

const BADGE_STYLE: Record<
  EvidenceLog['triggerType'],
  { label: string; bgClass: string; textClass: string }
> = {
  voice: {
    label: 'VOICE DISTRESS',
    bgClass: 'bg-[#F6E4E6]',
    textClass: 'text-[#741116]',
  },
  motion: {
    label: 'MOTION IMPACT',
    bgClass: 'bg-[#E8F3EC]',
    textClass: 'text-[#2E7D59]',
  },
  duress: {
    label: 'SECRET DURESS',
    bgClass: 'bg-amber-100',
    textClass: 'text-amber-800',
  },
  battery: {
    label: 'LOW BATTERY (<10%)',
    bgClass: 'bg-[#F6F0E4]',
    textClass: 'text-[#6e5a55]',
  },
  manual: {
    label: 'MANUAL SOS',
    bgClass: 'bg-[#F6E4E6]',
    textClass: 'text-[#941B25]',
  },
};

export function LogsScreen({ logs }: LogsScreenProps) {
  const { L } = useLanguage();
  const [filter, setFilter] = useState<FilterType>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [expandedMapId, setExpandedMapId] = useState<string | null>(null);
  const [playerObj, setPlayerObj] = useState<AudioPlayer | null>(null);

  const FILTERS: { key: FilterType; label: string }[] = [
    { key: 'all', label: L('အားလုံး', 'All') },
    { key: 'voice', label: L('အသံ', 'Voice') },
    { key: 'motion', label: L('လှုပ်ရှားမှု', 'Motion') },
    { key: 'duress', label: 'Duress' },
  ];

  useEffect(() => {
    return () => {
      playerObj?.remove();
    };
  }, [playerObj]);

  const filteredLogs = logs.filter((log) =>
    filter === 'all' ? true : log.triggerType === filter
  );

  const handleTogglePlay = async (log: EvidenceLog) => {
    if (playingId === log.id) {
      playerObj?.pause();
      setPlayingId(null);
      return;
    }

    if (!log.audioUri) {
      Alert.alert(
        L('Sample Demo မှတ်တမ်း', 'Sample Demo Log'),
        L(
          'တကယ့် ၁၅ စက္ကန့် အသံသက်သေ နားထောင်ရန် SOS ခလုတ်ကို စမ်းနှိပ်ကြည့်ပါ။',
          'Trigger an actual SOS to record and play back real 15-second audio evidence.'
        )
      );
      return;
    }

    try {
      playerObj?.remove();
      const player = createAudioPlayer({ uri: log.audioUri });
      setPlayerObj(player);
      setPlayingId(log.id);
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          setPlayingId(null);
        }
      });
      player.play();
    } catch {
      Alert.alert(L('အမှား', 'Error'), L('အသံဖိုင်ကို ဖွင့်၍မရပါ။', 'Unable to play audio clip.'));
    }
  };

  return (
    <View className="flex-1 bg-white px-[22px] pt-[14px]">
      <Text className="text-[22px] font-bold text-[#4F1115] mb-[3px]">
        {L('သက်သေမှတ်တမ်းများ', 'Evidence Logs')}
      </Text>
      <Text className="text-[13px] text-[#8C7772] mb-[14px]">
        {L(
          'ဖုန်းထဲတွင် သိမ်းဆည်းထားသည် • Leaflet Incident Trail Map ပါဝင်',
          'Stored locally on device • Includes Leaflet Incident Trail Map'
        )}
      </Text>

      {/* Filter Pills */}
      <View className="flex-row gap-2 mb-4">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              activeOpacity={0.8}
              className={`px-3.5 py-1.5 rounded-full border ${
                active
                  ? 'bg-[#741116] border-[#741116]'
                  : 'bg-[#F6F0E4] border-[#EDE4D9]'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? 'text-white' : 'text-[#4F1115]'
                }`}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Log Cards */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
      >
        {filteredLogs.length === 0 ? (
          <View className="bg-[#F6F0E4] border border-[#EDE4D9] rounded-2xl p-6 items-center">
            <Text className="text-[#8C7772] text-sm">
              {L('ဤအမျိုးအစားတွင် မှတ်တမ်းမရှိသေးပါ။', 'No evidence logs in this category yet.')}
            </Text>
          </View>
        ) : (
          filteredLogs.map((log, idx) => {
            const badge = BADGE_STYLE[log.triggerType];
            const dateLabel = new Date(log.timestamp).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const isPlaying = playingId === log.id;
            const showMap = expandedMapId === log.id;
            const hasCoords = Boolean(log.originLocation || log.location);

            return (
              <View
                key={log.id}
                className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-2xl p-4 gap-2.5"
              >
                <View className="flex-row justify-between items-center">
                  <View className={`px-2.5 py-1 rounded-md ${badge.bgClass}`}>
                    <Text
                      className={`text-[10px] font-bold tracking-wider ${badge.textClass}`}
                    >
                      {badge.label}
                    </Text>
                  </View>
                  <Text className="text-xs text-[#8C7772]">{dateLabel}</Text>
                </View>

                <Text className="text-[#4F1115] text-xs leading-5">
                  {log.summary}
                </Text>

                {/* Audio + Map Action Row */}
                <View className="flex-row gap-2">
                  {(log.audioUri || idx === 0) && (
                    <TouchableOpacity
                      onPress={() => handleTogglePlay(log)}
                      activeOpacity={0.8}
                      className="flex-1 bg-[#F6F0E4] border border-[#EDE4D9] px-3 py-2 flex-row items-center gap-2 rounded-xl"
                    >
                      <View className="w-7 h-7 rounded-full bg-[#741116] items-center justify-center">
                        <Ionicons
                          name={isPlaying ? 'pause' : 'play'}
                          size={13}
                          color="#FFFFFF"
                        />
                      </View>
                      <Text className="text-xs text-[#4F1115] font-bold flex-1" numberOfLines={1}>
                        {isPlaying
                          ? L('ဖွင့်နေသည်...', 'Playing...')
                          : L('15s အသံဖိုင်', '15s Audio Clip')}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {hasCoords && (
                    <TouchableOpacity
                      onPress={() =>
                        setExpandedMapId(showMap ? null : log.id)
                      }
                      activeOpacity={0.8}
                      className={`px-3 py-2 rounded-xl border flex-row items-center gap-1.5 ${
                        showMap
                          ? 'bg-[#741116] border-[#741116]'
                          : 'bg-[#F6F0E4] border-[#EDE4D9]'
                      }`}
                    >
                      <Ionicons
                        name="map-outline"
                        size={14}
                        color={showMap ? '#FFFFFF' : '#741116'}
                      />
                      <Text
                        className={`text-xs font-bold ${
                          showMap ? 'text-white' : 'text-[#741116]'
                        }`}
                      >
                        {showMap
                          ? L('မြေပုံပိတ်ရန်', 'Hide Map')
                          : L('ဖြစ်စဉ်ပြ မြေပုံ', 'Trail Map')}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {showMap && hasCoords && (
                  <IncidentTrailMap
                    originLocation={log.originLocation ?? log.location}
                    liveLocation={
                      log.liveLocation ?? log.originLocation ?? log.location
                    }
                    speedKmh={log.speedKmh ?? 0}
                    audioUri={log.audioUri}
                    height={195}
                  />
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
