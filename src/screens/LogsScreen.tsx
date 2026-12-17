import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { createAudioPlayer } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { NeuButton, NeuCard } from '../components/NeuSurface';
import { EvidenceLog } from '../types';

interface LogsScreenProps {
  logs: EvidenceLog[];
}

type FilterType = 'all' | 'voice' | 'motion' | 'duress';

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'voice', label: 'Voice' },
  { key: 'motion', label: 'Motion' },
  { key: 'duress', label: 'Duress' },
];

const BADGE_STYLE: Record<
  EvidenceLog['triggerType'],
  { label: string; colorClass: string }
> = {
  voice: { label: 'VOICE DISTRESS', colorClass: 'bg-rose-500/20 text-rose-400' },
  motion: {
    label: 'MOTION IMPACT',
    colorClass: 'bg-sky-500/20 text-sky-400',
  },
  duress: {
    label: 'SECRET DURESS',
    colorClass: 'bg-amber-500/20 text-amber-400',
  },
  battery: {
    label: 'LOW BATTERY (<10%)',
    colorClass: 'bg-slate-500/20 text-slate-300',
  },
  manual: {
    label: 'MANUAL SOS',
    colorClass: 'bg-rose-500/20 text-rose-300',
  },
};

export function LogsScreen({ logs }: LogsScreenProps) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playerObj, setPlayerObj] = useState<AudioPlayer | null>(null);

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
        'Sample Demo Log',
        'Trigger a live SOS to record and play back a real 15-second audio evidence clip.'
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
      Alert.alert('Playback Error', 'Unable to play this audio clip.');
    }
  };

  return (
    <View className="flex-1 px-6 pt-3">
      <Text className="text-2xl font-bold text-slate-100">Evidence Logs</Text>
      <Text className="text-xs text-slate-400 mb-4">
        Stored locally • Offline-safe
      </Text>

      {/* Filter Pills */}
      <View className="flex-row gap-2.5 mb-4">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <NeuButton
              key={f.key}
              variant={active ? 'coral' : 'default'}
              onPress={() => setFilter(f.key)}
              className="px-4 py-1.5 rounded-full"
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? 'text-white' : 'text-slate-300'
                }`}
              >
                {f.label}
              </Text>
            </NeuButton>
          );
        })}
      </View>

      {/* Log Cards */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 14, paddingBottom: 24 }}
      >
        {filteredLogs.length === 0 ? (
          <NeuCard variant="debossed" className="p-6 items-center">
            <Text className="text-slate-400 text-sm">
              No evidence logs in this category yet.
            </Text>
          </NeuCard>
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

            return (
              <NeuCard key={log.id} variant="raised" className="p-4">
                <View className="flex-row justify-between items-center mb-2">
                  <View
                    className={`px-2.5 py-1 rounded-md ${
                      badge.colorClass.split(' ')[0]
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-bold tracking-wider ${
                        badge.colorClass.split(' ')[1]
                      }`}
                    >
                      {badge.label}
                    </Text>
                  </View>
                  <Text className="text-xs text-slate-400">{dateLabel}</Text>
                </View>

                <Text className="text-slate-200 text-xs leading-5 mb-3">
                  {log.summary}
                </Text>

                {/* Audio Evidence Bar */}
                {(log.audioUri || idx === 0) && (
                  <NeuCard
                    variant="debossed"
                    className="px-3 py-2.5 flex-row items-center justify-between rounded-xl"
                  >
                    <View className="flex-row items-center gap-3">
                      <NeuButton
                        onPress={() => handleTogglePlay(log)}
                        className="w-8 h-8 rounded-full items-center justify-center"
                      >
                        <Ionicons
                          name={isPlaying ? 'pause' : 'play'}
                          size={14}
                          color="#FB7185"
                        />
                      </NeuButton>
                      <Text className="text-xs text-slate-300 font-medium">
                        {log.audioUri
                          ? isPlaying
                            ? 'Playing 15s Evidence...'
                            : '15s Audio Evidence'
                          : '15s Audio Clip (Sample)'}
                      </Text>
                    </View>
                    <Text className="text-xs text-slate-400">00:15</Text>
                  </NeuCard>
                )}
              </NeuCard>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
