import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnimatedReanimated, {
  cancelAnimation,
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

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
  burgundy: '#741116', //main
  maroon: '#4F1115',
  red: '#941B25',
  cream: '#F6F0E4',
  muted: '#8C7772',
  green: '#2E7D59',
  white: '#FFFFFF',
};

const tabs = [
  { label: 'ပင်မ', key: 'guard' as const, icon: 'home-outline' as const },
  { label: 'အရေးပေါ်\nအဆက်အသွယ်', key: 'contacts' as const, icon: 'call-outline' as const },
  { label: 'မှတ်တမ်း', key: 'logs' as const, icon: 'list-outline' as const },
  { label: 'ဆက်တင်', key: 'settings' as const, icon: 'settings-outline' as const },
];

export default function HomeScreen({
  isProtectionOn = true,
  onToggleProtection,
  onBackToCalculator,
  onManualSos,
  onOpenSetting,
  voiceKeyword = 'help me now',
  motionThresholdG = 2.8,
  onSelectTab,
}: HomeScreenProps) {
  const [localProtection, setLocalProtection] = useState(isProtectionOn);
  const [activeTab, setActiveTab] = useState('ပင်မ');
  const ringRotationReverse = useRef(new Animated.Value(0)).current;
  const outerRingRotation = useSharedValue(0);
  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${outerRingRotation.value}deg` }],
  }));

  useEffect(() => {
    outerRingRotation.value = withRepeat(
      withTiming(360, { easing: ReanimatedEasing.linear }),
      -1,
      false,
    );
    ringRotationReverse.setValue(0);

    const reverse = Animated.loop(
      Animated.timing(ringRotationReverse, {
        toValue: 1,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    reverse.start();
    return () => {
      cancelAnimation(outerRingRotation);
      reverse.stop();
      ringRotationReverse.stopAnimation();
    };
  }, [outerRingRotation, ringRotationReverse]);

  const protectionEnabled = onToggleProtection ? isProtectionOn : localProtection;
  const handleToggleProtection = (val: boolean) => {
    setLocalProtection(val);
    onToggleProtection?.(val);
  };

  const showActionAlert = (title: string, message: string) => {
    Alert.alert(title, message);
  };

  const handleBackToCalculator = () => {
    if (onBackToCalculator) {
      onBackToCalculator();
      return;
    }
    Alert.alert('ဂဏန်းတွက်စက်', 'ဂဏန်းတွက်စက်စာမျက်နှာကို မချိတ်ဆက်ရသေးပါ။');
  };

  const handleManualSos = () => {
    if (onManualSos) {
      onManualSos();
    } else {
      Alert.alert(
        'အရေးပေါ် SOS',
        'ဤစမ်းသပ်ခလုတ်ဖြစ်သည်။ အရေးပေါ်အဆက်အသွယ်များထံ အကြောင်းကြားချက် မပို့ထားပါ။',
      );
    }
  };

  const ringSpinReverse = ringRotationReverse.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      <View className="flex-1 bg-white">
        <ScrollView
          contentContainerClassName="px-[22px] pt-[10px] pb-[22px]"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-center justify-between mb-[23px]">
            <View className="flex-row items-center gap-[9px]">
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
            <TouchableOpacity
              accessibilityRole="button"
              className="flex-row items-center self-start gap-[8px] px-[13px] h-[37px] rounded-[12px] border border-[#EDE4D9] bg-[#FFFCF8] mb-[15px]"
              onPress={handleBackToCalculator}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={17} color={colors.burgundy} />
              <Text className="text-[#741116] text-[12px] font-bold ">
                ဂဏန်းတွက်စက်သို့ ပြန်သွားရန်
              </Text>
            </TouchableOpacity>
          </View>

          <View className="items-center mb-[23px]">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="အရေးပေါ် SOS"
              onPress={handleManualSos}
              activeOpacity={0.85}
              className="w-[168px] h-[168px] items-center justify-center"
            >
              <AnimatedReanimated.View
                style={[
                  {
                    position: "absolute",
                    width: 168,
                    height: 168,
                    borderRadius: 84,
                    borderWidth: 10,
                    borderTopColor: "#F5A6A6",
                    borderRightColor: "#941B25",
                    borderBottomColor: "#741116",
                    borderLeftColor: "#C94A58",
                  },
                  outerRingStyle,
                ]}
              />
              <Animated.View
                style={{
                  position: "absolute",
                  width: 148,
                  height: 148,
                  borderRadius: 74,
                  borderWidth: 6,
                  borderTopColor: "#741116",
                  borderRightColor: "#F0C2C2",
                  borderBottomColor: "#941B25",
                  borderLeftColor: "#D47A82",
                  transform: [{ rotate: ringSpinReverse }],
                }}
              />

              {/* SOS */}
              <View className="w-[128px] h-[128px] rounded-full bg-[#741116] items-center justify-center">
                <Text className="text-white text-[40px] font-black tracking-[1.6px]">
                  SOS
                </Text>
              </View>
            </TouchableOpacity>
            <Text className="text-black text-[22px] font-bold leading-[28px] text-center mb-[3px] mt-[10px]">
             Tap for Emergency Help
            </Text>
          </View>

          {/* toggle */}
          <View className="min-h-[64px] px-[12px] py-[16px] rounded-[16px] bg-[#F6F0E4] flex-col items-center justify-center mb-[23px] padding-top-[5px] mt-[10px]">
            <View className="flex-col items-center w-full">
              <View className="w-full items-center">
                <Text className="text-[#4F1115] text-[38px] font-bold mb-[3px] text-center">
                  {protectionEnabled ? "Alertbox On" : "Alertbox Off"}
                </Text>
              </View>

              <Text className="text-[#6e5a55] text-[15px] leading-[16px] text-center mb-[3px] mt-[6px] ">
                ဖွင့်ထားပါကဖုန်း၏မူမမှန်သောလှုပ်ရှားမှုနှင့် Secret keyword
                အားပြောသံကိုများကို စောင့်ကြည့်ပေးပါမည်။
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="switch"
              accessibilityLabel="ကာကွယ်မှု ဖွင့်ပိတ်ရန်"
              accessibilityState={{ checked: protectionEnabled }}
              onPress={() => handleToggleProtection(!protectionEnabled)}
              className={`w-[144px] h-[84px] rounded-full p-[10px] flex-row items-center mt-[12px] ${protectionEnabled ? "bg-[#741116] justify-end" : "bg-[#D7D0C7] justify-start"}`}
              activeOpacity={0.85}
            >
              <View className="w-[64px] h-[64px] rounded-full bg-white elevation-3" />
            </TouchableOpacity>
          </View>


        </ScrollView>

        <View className="min-h-[64px] bg-[#F6F0E4] border-t border-[#EDE4D9] flex-row items-center justify-around px-[4px]">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.label;
            return (
              <TouchableOpacity
                key={tab.label}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  setActiveTab(tab.label);
                  onSelectTab?.(tab.key);
                }}
                className="min-w-[64px] flex-1 items-center justify-center gap-[3px] py-[7px]"
                activeOpacity={0.7}
              >
                <Ionicons
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.burgundy : colors.muted}
                />
                <Text
                  className={`text-[9px] ${isActive ? "text-[#741116] font-extrabold" : "text-[#8C7772] font-semibold"}`}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}
