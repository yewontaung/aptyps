import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import AnimatedReanimated, {
  cancelAnimation,
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useLanguage } from '../i18n/LanguageContext';

type HomeScreenProps = {
  isProtectionOn?: boolean;
  onToggleProtection?: (val: boolean) => void;
  onBackToCalculator?: () => void;
  onManualSos?: () => void;
  onOpenSetting?: (section: 'keyword' | 'pattern') => void;
  voiceKeyword?: string;
  motionThresholdG?: number;
  onSelectTab?: (tab: 'guard' | 'contacts' | 'logs' | 'settings') => void;
};

const colors = {
  burgundy: '#741116',
  maroon: '#4F1115',
  red: '#941B25',
  cream: '#F6F0E4',
  muted: '#8C7772',
  green: '#2E7D59',
  white: '#FFFFFF',
};

export default function HomeScreen({
  isProtectionOn = true,
  onToggleProtection,
  onBackToCalculator,
  onManualSos,
}: HomeScreenProps) {
  const { language, setLanguage, L } = useLanguage();
  const [localProtection, setLocalProtection] = useState(isProtectionOn);

  // Calm concentric sonar wave animations (gentle & eye-friendly)
  const wave1 = useSharedValue(0);
  const wave2 = useSharedValue(0);

  useEffect(() => {
    wave1.value = 0;
    wave2.value = 0;

    wave1.value = withRepeat(
      withTiming(1, {
        duration: 2800,
        easing: ReanimatedEasing.out(ReanimatedEasing.quad),
      }),
      -1,
      false
    );

    wave2.value = withDelay(
      1400,
      withRepeat(
        withTiming(1, {
          duration: 2800,
          easing: ReanimatedEasing.out(ReanimatedEasing.quad),
        }),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(wave1);
      cancelAnimation(wave2);
    };
  }, [wave1, wave2]);

  const wave1Style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.88 + wave1.value * 0.56 }],
    opacity: (1 - wave1.value) * 0.42,
  }));

  const wave2Style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.88 + wave2.value * 0.56 }],
    opacity: (1 - wave2.value) * 0.34,
  }));

  const protectionEnabled = onToggleProtection ? isProtectionOn : localProtection;
  const handleToggleProtection = (val: boolean) => {
    setLocalProtection(val);
    onToggleProtection?.(val);
  };

  const handleBackToCalculator = () => {
    if (onBackToCalculator) {
      onBackToCalculator();
      return;
    }
    Alert.alert(
      L('ဂဏန်းတွက်စက်', 'Calculator'),
      L('ဂဏန်းတွက်စက်စာမျက်နှာကို မချိတ်ဆက်ရသေးပါ။', 'Calculator screen is not connected yet.')
    );
  };

  const handleManualSos = () => {
    if (onManualSos) {
      onManualSos();
    } else {
      Alert.alert(
        L('အရေးပေါ် SOS', 'Emergency SOS'),
        L(
          'ဤစမ်းသပ်ခလုတ်ဖြစ်သည်။ အရေးပေါ်အဆက်အသွယ်များထံ အကြောင်းကြားချက် မပို့ထားပါ။',
          'Demo SOS button pressed. No real alert was sent.'
        )
      );
    }
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="px-[20px] pt-[10px] pb-[22px]"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar: Brand + Language Switch (MY/EN) + Calculator Return */}
        <View className="flex-row items-center justify-between mb-[22px] gap-[8px]">
          <View className="flex-row items-center gap-[8px]">
            <View className="w-[34px] h-[34px] rounded-[12px] bg-[#741116] items-center justify-center">
              <Ionicons
                name="shield-checkmark"
                size={19}
                color={colors.white}
              />
            </View>
            <Text className="text-[#4F1115] text-[17px] font-extrabold tracking-[0.1px]">
              4Safe
            </Text>
          </View>

          <View className="flex-row items-center gap-[6px]">
            {/* System-wide Burmese / English Language Toggle */}
            <View className="flex-row items-center bg-[#F6F0E4] border border-[#EDE4D9] rounded-[11px] p-[2px]">
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Switch language to Burmese"
                onPress={() => setLanguage('my')}
                activeOpacity={0.8}
                className={`px-[8px] py-[5px] rounded-[9px] ${
                  language === 'my' ? 'bg-[#741116]' : 'bg-transparent'
                }`}
              >
                <Text
                  className={`text-[11px] font-extrabold ${
                    language === 'my' ? 'text-white' : 'text-[#6e5a55]'
                  }`}
                >
                  မြန်မာ
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Switch language to English"
                onPress={() => setLanguage('en')}
                activeOpacity={0.8}
                className={`px-[8px] py-[5px] rounded-[9px] ${
                  language === 'en' ? 'bg-[#741116]' : 'bg-transparent'
                }`}
              >
                <Text
                  className={`text-[11px] font-extrabold ${
                    language === 'en' ? 'text-white' : 'text-[#6e5a55]'
                  }`}
                >
                  EN
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              className="flex-row items-center gap-[5px] px-[10px] h-[35px] rounded-[11px] border border-[#EDE4D9] bg-[#FFFCF8]"
              onPress={handleBackToCalculator}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={15} color={colors.burgundy} />
              <Text className="text-[#741116] text-[11px] font-bold" numberOfLines={1}>
                {L('ဂဏန်းတွက်စက်', 'Calculator')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Calm Concentric Wave SOS Trigger */}
        <View className="items-center mb-[22px]">
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={L('အရေးပေါ် SOS', 'Emergency SOS')}
            onPress={handleManualSos}
            activeOpacity={0.85}
            className="w-[186px] h-[186px] items-center justify-center"
          >
            {/* Wave Ripple 1 */}
            <AnimatedReanimated.View
              style={[
                {
                  position: 'absolute',
                  width: 144,
                  height: 144,
                  borderRadius: 72,
                  backgroundColor: '#F5A6A6',
                  borderWidth: 2,
                  borderColor: '#C94A58',
                },
                wave1Style,
              ]}
            />
            {/* Wave Ripple 2 */}
            <AnimatedReanimated.View
              style={[
                {
                  position: 'absolute',
                  width: 144,
                  height: 144,
                  borderRadius: 72,
                  backgroundColor: '#F6E4E6',
                  borderWidth: 1.5,
                  borderColor: '#941B25',
                },
                wave2Style,
              ]}
            />
            {/* Soft Resting Halo */}
            <View
              style={{
                position: 'absolute',
                width: 146,
                height: 146,
                borderRadius: 73,
                backgroundColor: '#F6E4E6',
                opacity: 0.75,
              }}
            />

            {/* SOS Core Button */}
            <View className="w-[128px] h-[128px] rounded-full bg-[#741116] items-center justify-center shadow">
              <Text className="text-white text-[40px] font-black tracking-[1.6px]">
                SOS
              </Text>
            </View>
          </TouchableOpacity>
          <Text className="text-black text-[21px] font-bold leading-[28px] text-center mb-[3px] mt-[4px]">
            {L('အရေးပေါ် အကူအညီတောင်းရန် နှိပ်ပါ', 'Tap for Emergency Help')}
          </Text>
        </View>

        {/* Protection Toggle Card */}
        <View className="min-h-[64px] px-[14px] py-[16px] rounded-[16px] bg-[#F6F0E4] flex-col items-center justify-center mb-[20px] mt-[6px]">
          <View className="flex-col items-center w-full">
            <View className="w-full items-center">
              <Text className="text-[#4F1115] text-[34px] font-bold mb-[3px] text-center">
                {protectionEnabled ? 'Alertbox On' : 'Alertbox Off'}
              </Text>
            </View>

            <Text className="text-[#6e5a55] text-[14px] leading-[21px] text-center mb-[4px] mt-[6px]">
              {L(
                'ဖွင့်ထားပါက ဖုန်း၏ မူမမှန်သော လှုပ်ရှားမှုနှင့် အရေးပေါ် အော်သံများကို စောင့်ကြည့်ပေးပါမည်။',
                'When enabled, 4Safe monitors abnormal motion impacts and urgent distress sounds 24/7.'
              )}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="switch"
            accessibilityLabel={L('ကာကွယ်မှု ဖွင့်ပိတ်ရန်', 'Toggle protection guard')}
            accessibilityState={{ checked: protectionEnabled }}
            onPress={() => handleToggleProtection(!protectionEnabled)}
            className={`w-[144px] h-[84px] rounded-full p-[10px] flex-row items-center mt-[12px] ${
              protectionEnabled
                ? 'bg-[#741116] justify-end'
                : 'bg-[#D7D0C7] justify-start'
            }`}
            activeOpacity={0.85}
          >
            <View className="w-[64px] h-[64px] rounded-full bg-white elevation-3" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}
