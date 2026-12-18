import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SecuritySettings } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

export type SettingSection = 'keyword' | 'pattern' | 'all';

type SettingScreenProps = {
  section: SettingSection;
  settings: SecuritySettings;
  onBack: () => void;
  onSave: (settings: SecuritySettings) => Promise<void>;
};

export default function SettingScreen({
  section,
  settings,
  onBack,
  onSave,
}: SettingScreenProps) {
  const { language, setLanguage, L } = useLanguage();
  const [safePin, setSafePin] = useState(settings.safePin);
  const [duressPin, setDuressPin] = useState(settings.duressPin);
  const [showPins, setShowPins] = useState(false);
  const [motionThresholdG, setMotionThresholdG] = useState(settings.motionThresholdG);
  const [isSaving, setIsSaving] = useState(false);
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'downloading'>('idle');
  const [updateNote, setUpdateNote] = useState<string | null>(null);

  useEffect(() => {
    setSafePin(settings.safePin);
    setDuressPin(settings.duressPin);
    setMotionThresholdG(settings.motionThresholdG);
  }, [settings.safePin, settings.duressPin, settings.motionThresholdG]);

  const patterns = [
    {
      threshold: 2.2,
      title: L('ပိုမိုသတိထား', 'High Sensitivity'),
      detail: L('လှုပ်ရှားမှုအနည်းငယ်ဖြင့် သတိပေးနိုင်သည်', 'Triggers on lighter shakes or impacts'),
    },
    {
      threshold: 2.8,
      title: L('ပုံမှန်', 'Balanced (Default)'),
      detail: L('ပုံမှန်လှုပ်ရှားမှုကို ခွဲခြားပေးသည်', 'Separates everyday movement from shocks'),
    },
    {
      threshold: 3.4,
      title: L('ပြင်းထန်မှသာ', 'Heavy Impact Only'),
      detail: L('ပြင်းထန်သော လှုပ်ရှားမှုတွင်သာ သတိပေးသည်', 'Triggers only on severe violent impacts'),
    },
  ];

  const checkAndDownloadUpdate = async () => {
    if (updateState !== 'idle') return;

    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) {
      Alert.alert(
        L('Update စစ်ဆေး၍ မရပါ', 'Update Check Unavailable'),
        L(
          'OTA Update ကို Standalone APK Build တွင်သာ စစ်ဆေးနိုင်ပါသည်။ (Dev / Expo Go တွင် မရပါ)',
          'OTA updates can only be checked in a standalone APK build (not in Dev mode or Expo Go).'
        )
      );
      return;
    }

    setUpdateState('checking');
    setUpdateNote(L('Update အသစ် စစ်ဆေးနေသည်…', 'Checking for latest update…'));
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable && !check.isRollBackToEmbedded) {
        setUpdateNote(L('နောက်ဆုံးထွက် Version ဖြစ်နေပါပြီ', 'Already on the latest update'));
        Alert.alert(
          L('Update မရှိသေးပါ', 'Up to Date'),
          L('လက်ရှိ App သည် နောက်ဆုံးထွက် Update ဖြစ်နေပါပြီ။', 'You are already running the latest update.')
        );
        return;
      }

      setUpdateState('downloading');
      setUpdateNote(L('Update အသစ် Download ဆွဲနေသည်…', 'Downloading update…'));
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew || check.isRollBackToEmbedded) {
        setUpdateNote(L('Download ပြီးပါပြီ — Restart နှိပ်ပါ', 'Downloaded — restart to apply'));
        Alert.alert(
          L('Update အသစ် ရပါပြီ', 'Update Downloaded'),
          L(
            'Update အသစ်ကို Download ဆွဲပြီးပါပြီ။ ယခု App ကို ပြန်ဖွင့် (Restart) လုပ်မလား?',
            'The latest update has been downloaded. Restart the app now to apply it?'
          ),
          [
            { text: L('နောက်မှ', 'Later'), style: 'cancel' },
            {
              text: L('Restart လုပ်မည်', 'Restart Now'),
              onPress: () => {
                Updates.reloadAsync().catch(() => {});
              },
            },
          ]
        );
      } else {
        setUpdateNote(L('နောက်ဆုံးထွက် Version ဖြစ်နေပါပြီ', 'Already on the latest update'));
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setUpdateNote(L('Update စစ်ဆေးမှု မအောင်မြင်ပါ', 'Update check failed'));
      Alert.alert(
        L('Update စစ်ဆေး၍ မရပါ', 'Update Check Failed'),
        `${L('အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။', 'Please check your internet connection and try again.')}\n\n${detail}`
      );
    } finally {
      setUpdateState('idle');
    }
  };

  const saveSettings = async () => {
    const cleanSafe = safePin.trim();
    const cleanDuress = duressPin.trim();

    if (!/^\d{4}$/.test(cleanSafe) || !/^\d{4}$/.test(cleanDuress)) {
      Alert.alert(
        L('PIN မမှန်ပါ', 'Invalid PIN'),
        L('Safe PIN နှင့် Duress PIN တို့သည် ဂဏန်း ၄ လုံး တိတိ ဖြစ်ရပါမည်။', 'Both Safe PIN and Duress PIN must be exactly 4 digits.')
      );
      return;
    }

    if (cleanSafe === cleanDuress) {
      Alert.alert(
        L('PIN တူနေပါသည်', 'PIN Conflict'),
        L('Safe PIN နှင့် Secret Duress PIN မတူညီအောင် ထားပါ။', 'Safe PIN and Secret Duress PIN must be different.')
      );
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...settings,
        language,
        safePin: cleanSafe,
        duressPin: cleanDuress,
        motionThresholdG,
      });
      Alert.alert(
        L('သိမ်းဆည်းပြီးပါပြီ', 'Settings Saved'),
        L('PIN နှင့် ဆက်တင်များကို သိမ်းဆည်းပြီးပါပြီ။', 'Your PINs and safety settings have been saved.')
      );
    } catch {
      Alert.alert(
        L('သိမ်းဆည်း၍ မရပါ', 'Save Failed'),
        L('ဆက်တင်များကို သိမ်းဆည်းရာတွင် အမှားဖြစ်နေပါသည်။ ထပ်ကြိုးစားပါ။', 'Could not save settings. Please try again.')
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow px-[22px] pt-[16px] pb-[28px]"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {section !== 'all' && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={L('နောက်သို့', 'Back')}
              onPress={onBack}
              className="min-h-[44px] flex-row items-center gap-[9px] mb-[12px]"
            >
              <Ionicons name="arrow-back" size={20} color={colors.maroon} />
              <Text className="text-[#4F1115] text-[13px] font-bold">
                {L('ပင်မစာမျက်နှာသို့ ပြန်သွားရန်', 'Back to Home')}
              </Text>
            </TouchableOpacity>
          )}

          <View className="flex-row items-center justify-between mb-[3px]">
            <Text className="text-[#4F1115] text-[22px] font-bold flex-1 mr-[10px]">
              {L('ဆက်တင်နှင့် လုံခြုံရေး PIN', 'Settings & Security PINs')}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={L('Latest Update Download ဆွဲရန်', 'Download latest update')}
              disabled={updateState !== 'idle'}
              onPress={checkAndDownloadUpdate}
              activeOpacity={0.8}
              className="w-[42px] h-[42px] rounded-[13px] bg-[#F6F0E4] border border-[#EDE4D9] items-center justify-center"
            >
              {updateState !== 'idle' ? (
                <ActivityIndicator size="small" color={colors.burgundy} />
              ) : (
                <Ionicons name="cloud-download-outline" size={21} color={colors.burgundy} />
              )}
            </TouchableOpacity>
          </View>
          <Text className="text-[13px] text-[#8C7772] mb-[16px]">
            {L('ဖုန်းထဲတွင် သိမ်းဆည်းထားသည် • Offline အလုပ်လုပ်သည်', 'Stored locally on device • Works offline')}
          </Text>

          {/* System Language Switcher Card */}
          <View className="bg-[#F6F0E4] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[18px]">
            <View className="flex-row items-center mb-[10px]">
              <View className="w-[38px] h-[38px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9] items-center justify-center mr-[10px]">
                <Ionicons name="language-outline" size={20} color={colors.burgundy} />
              </View>
              <View className="flex-1">
                <Text className="text-[#4F1115] text-[14px] font-extrabold">
                  {L('ဘာသာစကား (Language)', 'App Language')}
                </Text>
                <Text className="text-[#8C7772] text-[11px]">
                  {L('System တစ်ခုလုံး၏ ဘာသာစကားကို ပြောင်းလဲပါ', 'Switch Burmese / English across the entire app')}
                </Text>
              </View>
            </View>
            <View className="flex-row gap-[8px]">
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setLanguage('my')}
                activeOpacity={0.85}
                className={`flex-1 py-[11px] rounded-[12px] border items-center justify-center ${
                  language === 'my'
                    ? 'bg-[#741116] border-[#741116]'
                    : 'bg-white border-[#EDE4D9]'
                }`}
              >
                <Text
                  className={`text-[13px] font-extrabold ${
                    language === 'my' ? 'text-white' : 'text-[#4F1115]'
                  }`}
                >
                  🇲🇲 မြန်မာ (Burmese)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setLanguage('en')}
                activeOpacity={0.85}
                className={`flex-1 py-[11px] rounded-[12px] border items-center justify-center ${
                  language === 'en'
                    ? 'bg-[#741116] border-[#741116]'
                    : 'bg-white border-[#EDE4D9]'
                }`}
              >
                <Text
                  className={`text-[13px] font-extrabold ${
                    language === 'en' ? 'text-white' : 'text-[#4F1115]'
                  }`}
                >
                  🇺🇸 English (EN)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Security PINs Card (Moved from Contacts Page) */}
          <View className="bg-[#F6F0E4] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[18px] gap-[12px]">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1">
                <View className="w-[38px] h-[38px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9] items-center justify-center mr-[10px]">
                  <Ionicons name="lock-closed-outline" size={19} color={colors.burgundy} />
                </View>
                <View className="flex-1">
                  <Text className="text-[#4F1115] text-[14px] font-extrabold">
                    {L('လုံခြုံရေး PIN များ', 'Security PINs')}
                  </Text>
                  <Text className="text-[#8C7772] text-[11px]">
                    {L('10s Countdown တွင် ရိုက်ထည့်ရမည့် ဂဏန်း ၄ လုံး', '4-digit PINs entered during 10s SOS countdown')}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setShowPins((p) => !p)}
                activeOpacity={0.75}
                className="px-[10px] py-[6px] rounded-[10px] bg-[#FFFCF8] border border-[#EDE4D9] flex-row items-center gap-[4px]"
              >
                <Ionicons
                  name={showPins ? 'eye-off-outline' : 'eye-outline'}
                  size={15}
                  color={colors.burgundy}
                />
                <Text className="text-[11px] font-bold text-[#741116]">
                  {showPins ? L('ဖွက်မည်', 'Hide') : L('ကြည့်မည်', 'Show')}
                </Text>
              </TouchableOpacity>
            </View>

            <View>
              <Text className="text-[12px] font-semibold text-[#6e5a55] mb-[6px]">
                {L('Safe PIN (သတိပေးသံ ပိတ်ရန် • မူလ 1234)', 'Safe PIN (Cancels Alarm • Default 1234)')}
              </Text>
              <TextInput
                value={safePin}
                onChangeText={(txt) => setSafePin(txt.replace(/[^0-9]/g, ''))}
                maxLength={4}
                keyboardType="number-pad"
                secureTextEntry={!showPins}
                placeholder="1234"
                placeholderTextColor={colors.muted}
                className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[15px] font-bold border border-[#EDE4D9] tracking-widest"
              />
            </View>

            <View>
              <Text className="text-[12px] font-semibold text-[#941B25] mb-[6px]">
                {L('Secret Duress PIN (ပိတ်ဟန်ဆောင် + Silent SOS • မူလ 9999)', 'Secret Duress PIN (Fake Cancel + Silent SOS • Default 9999)')}
              </Text>
              <TextInput
                value={duressPin}
                onChangeText={(txt) => setDuressPin(txt.replace(/[^0-9]/g, ''))}
                maxLength={4}
                keyboardType="number-pad"
                secureTextEntry={!showPins}
                placeholder="9999"
                placeholderTextColor={colors.muted}
                className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[15px] font-bold border border-[#EDE4D9] tracking-widest"
              />
            </View>
          </View>

          {/* Motion Impact Sensitivity Card */}
          <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[20px]">
            <View className="flex-row items-center mb-[11px]">
              <View className="w-[40px] h-[40px] rounded-[13px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                <Ionicons name="pulse" size={20} color={colors.burgundy} />
              </View>
              <View className="flex-1">
                <Text className="text-[#4F1115] text-[14px] font-extrabold">
                  {L('လှုပ်ရှားမှု သတိပေးအဆင့်', 'Motion Impact Sensitivity')}
                </Text>
                <Text className="text-[#8C7772] text-[11px]">
                  {L('Accelerometer ခါယမ်းမှု/ပြုတ်ကျမှု G-force အဆင့်', 'Accelerometer shock threshold for SOS trigger')}
                </Text>
              </View>
            </View>
            {patterns.map((pattern) => {
              const isSelected = motionThresholdG === pattern.threshold;
              return (
                <TouchableOpacity
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  key={pattern.threshold}
                  onPress={() => setMotionThresholdG(pattern.threshold)}
                  className={`min-h-[66px] flex-row items-center border rounded-[14px] px-[12px] mt-[9px] ${
                    isSelected
                      ? 'border-[#741116] bg-[#F6F0E4]'
                      : 'border-[#EDE4D9] bg-white'
                  }`}
                >
                  <View className="flex-1 mr-[8px]">
                    <Text className="text-[#4F1115] text-[13px] font-extrabold mb-[3px]">
                      {pattern.title}
                    </Text>
                    <Text className="text-[#8C7772] text-[10px]">
                      {pattern.detail}
                    </Text>
                  </View>
                  <Text className="text-[#741116] text-[12px] font-extrabold mr-[9px]">
                    {pattern.threshold.toFixed(1)} G
                  </Text>
                  <View
                    className={`w-[20px] h-[20px] rounded-full border-[1.5px] items-center justify-center ${
                      isSelected ? 'border-[#741116]' : 'border-[#8C7772]'
                    }`}
                  >
                    {isSelected && (
                      <View className="w-[10px] h-[10px] rounded-full bg-[#741116]" />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            disabled={isSaving}
            onPress={saveSettings}
            className={`min-h-[52px] rounded-[15px] bg-[#741116] items-center justify-center px-[14px] ${
              isSaving ? 'opacity-60' : ''
            }`}
            activeOpacity={0.85}
          >
            <Text className="text-white text-[13px] font-extrabold">
              {isSaving
                ? L('သိမ်းဆည်းနေသည်…', 'Saving…')
                : L('PIN နှင့် ဆက်တင်များ သိမ်းဆည်းရန်', 'Save PINs & Settings')}
            </Text>
          </TouchableOpacity>

          {/* Manual App Update (OTA) Card */}
          <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mt-[16px] flex-row items-center justify-between">
            <View className="flex-1 mr-[12px]">
              <Text className="text-[#4F1115] text-[14px] font-extrabold">
                {L('App Update စစ်ဆေးရန်', 'Check for App Update')}
              </Text>
              <Text className="text-[#8C7772] text-[11px] mt-[2px]">
                {updateNote ??
                  `${L('လက်ရှိ', 'Current')}: v1.0.0${
                    Updates.updateId ? ` • #${Updates.updateId.slice(0, 8)}` : ` (${L('Built-in', 'Embedded')})`
                  }`}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={updateState !== 'idle'}
              onPress={checkAndDownloadUpdate}
              activeOpacity={0.82}
              className={`px-[14px] py-[10px] rounded-[12px] bg-[#F6F0E4] border border-[#EDE4D9] flex-row items-center gap-[6px] ${
                updateState !== 'idle' ? 'opacity-70' : ''
              }`}
            >
              {updateState !== 'idle' ? (
                <ActivityIndicator size="small" color={colors.burgundy} />
              ) : (
                <Ionicons name="download-outline" size={18} color={colors.burgundy} />
              )}
              <Text className="text-[12px] font-extrabold text-[#741116]">
                {updateState === 'checking'
                  ? L('စစ်ဆေးနေ…', 'Checking…')
                  : updateState === 'downloading'
                  ? L('ဆွဲနေ…', 'Downloading…')
                  : L('Update', 'Update')}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const colors = {
  burgundy: '#741116',
  maroon: '#4F1115',
  muted: '#8C7772',
};
