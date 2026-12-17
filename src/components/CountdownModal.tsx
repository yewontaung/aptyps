import React, { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { NeuButton, NeuCard } from './NeuSurface';
import { useLanguage } from '../i18n/LanguageContext';

interface CountdownModalProps {
  visible: boolean;
  triggerReason: 'voice' | 'motion';
  safePin: string;
  duressPin: string;
  onSafeCancel: () => void;
  onDuressCancel: () => void;
  onTimeoutSos: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'];

export function CountdownModal({
  visible,
  triggerReason,
  safePin,
  duressPin,
  onSafeCancel,
  onDuressCancel,
  onTimeoutSos,
}: CountdownModalProps) {
  const { L } = useLanguage();
  const [seconds, setSeconds] = useState(10);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible) {
      setSeconds(10);
      setPin('');
      setErrorMsg('');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );

    const deadline = Date.now() + 10000;
    let lastBeepSec = 10;

    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        return;
      }
      if (remaining !== lastBeepSec) {
        lastBeepSec = remaining;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
    }, 250);

    return () => clearInterval(timer);
  }, [visible]);

  useEffect(() => {
    if (visible && seconds === 0) {
      onTimeoutSos();
    }
  }, [visible, seconds]);

  const evaluatePin = (candidate: string) => {
    if (candidate === safePin) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onSafeCancel();
      return;
    }
    if (candidate === duressPin) {
      // Secret Duress PIN: looks like a normal cancel, triggers silent SOS
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onDuressCancel();
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      () => {}
    );
    setErrorMsg(L('PIN မှားနေပါသည်', 'Incorrect PIN'));
    setPin('');
  };

  const handleKeyPress = (key: string) => {
    setErrorMsg('');
    if (key === 'back') {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (key === 'ok') {
      if (pin.length === 4) evaluatePin(pin);
      return;
    }
    if (pin.length < 4) {
      const next = pin + key;
      setPin(next);
      if (next.length === 4) {
        evaluatePin(next);
      }
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <View className="flex-1 bg-[#1E222A] px-6 pt-14 pb-8 justify-between">
        {/* Header */}
        <View className="items-center">
          <Text className="text-xs uppercase tracking-widest text-amber-400 font-semibold mb-1">
            {triggerReason === 'voice'
              ? L('အရေးပေါ် အော်သံ ဖမ်းမိပါသည်', 'Voice Distress Detected')
              : L('ပြင်းထန်သော လှုပ်ရှားမှု ဖမ်းမိပါသည်', 'Sudden Motion / Impact Detected')}
          </Text>
          <Text className="text-2xl font-bold text-slate-100">
            {L('အဆင်ပြေပါသလား?', 'Are You Safe?')}
          </Text>
        </View>

        {/* Recessed Countdown Ring */}
        <View className="items-center my-2">
          <NeuCard
            variant="debossed"
            className="w-40 h-40 rounded-full items-center justify-center border-2 border-amber-500/60"
          >
            <Text className="text-5xl font-extrabold text-amber-400">
              {seconds < 10 ? `0${seconds}` : seconds}
            </Text>
            <Text className="text-xs text-slate-400 mt-1">
              {L('စက္ကန့် ကျန်ပါသေးသည်', 'seconds remaining')}
            </Text>
          </NeuCard>

          {/* PIN Dots */}
          <View className="flex-row gap-4 mt-5">
            {[0, 1, 2, 3].map((idx) => (
              <View
                key={idx}
                className={`w-3.5 h-3.5 rounded-full ${
                  idx < pin.length
                    ? 'bg-rose-500'
                    : 'bg-slate-700 border border-slate-600'
                }`}
              />
            ))}
          </View>
          <Text className="text-xs text-slate-400 mt-2">
            {errorMsg ? (
              <Text className="text-rose-400 font-semibold">{errorMsg}</Text>
            ) : (
              L('Safe PIN သို့မဟုတ် Secret Duress PIN ထည့်ပါ', 'Enter Safe PIN or Secret Duress PIN')
            )}
          </Text>
        </View>

        {/* 3x4 Raised Neumorphic PIN Keypad */}
        <View className="w-full max-w-[300px] self-center">
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {KEYS.map((k) => (
              <View key={k} className="w-[30%]">
                <NeuButton
                  onPress={() => handleKeyPress(k)}
                  className="h-14 items-center justify-center rounded-2xl"
                >
                  {k === 'back' ? (
                    <Ionicons
                      name="backspace-outline"
                      size={22}
                      color="#CBD5E1"
                    />
                  ) : k === 'ok' ? (
                    <Ionicons name="checkmark" size={24} color="#34D399" />
                  ) : (
                    <Text className="text-xl font-bold text-slate-100">
                      {k}
                    </Text>
                  )}
                </NeuButton>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
