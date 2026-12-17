import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SecuritySettings } from '../types';

export type SettingSection = 'keyword' | 'pattern' | 'all';

type SettingScreenProps = {
  section: SettingSection;
  settings: SecuritySettings;
  onBack: () => void;
  onSave: (settings: SecuritySettings) => Promise<void>;
};

const patterns = [
  {
    threshold: 2.2,
    title: 'ပိုမိုသတိထား',
    detail: 'လှုပ်ရှားမှုအနည်းငယ်ဖြင့် သတိပေးနိုင်သည်',
  },
  {
    threshold: 2.8,
    title: 'ပုံမှန်',
    detail: 'ပုံမှန်လှုပ်ရှားမှုကို ခွဲခြားပေးသည်',
  },
  {
    threshold: 3.4,
    title: 'ပြင်းထန်မှသာ',
    detail: 'ပြင်းထန်သော လှုပ်ရှားမှုတွင်သာ သတိပေးသည်',
  },
];

export default function SettingScreen({
  section,
  settings,
  onBack,
  onSave,
}: SettingScreenProps) {
  const [keyword, setKeyword] = useState(settings.voiceKeyword);
  const [motionThresholdG, setMotionThresholdG] = useState(settings.motionThresholdG);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditingKeyword, setIsEditingKeyword] = useState(false);
  const [keywordBeforeEdit, setKeywordBeforeEdit] = useState(settings.voiceKeyword);
  const [confirmationKeyword, setConfirmationKeyword] = useState('အတည်ပြုပါ');
  const [isEditingConfirmationKeyword, setIsEditingConfirmationKeyword] = useState(false);
  const [confirmationKeywordBeforeEdit, setConfirmationKeywordBeforeEdit] = useState('အတည်ပြုပါ');
  const [selectedAction, setSelectedAction] = useState<'power' | 'screen'>('power');

  const saveSettings = async () => {
    const trimmedKeyword = keyword.trim();
    if ((section === 'keyword' || section === 'all') && !trimmedKeyword) {
      Alert.alert('စကားလုံး လိုအပ်သည်', 'လျှို့ဝှက်စကားလုံးကို ထည့်သွင်းပါ။');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...settings,
        voiceKeyword: trimmedKeyword,
        motionThresholdG,
      });
      Alert.alert('သိမ်းဆည်းပြီးပါပြီ', 'ပြင်ဆင်ထားသော ဆက်တင်များကို သိမ်းဆည်းပြီးပါပြီ။');
    } catch {
      Alert.alert('သိမ်းဆည်း၍ မရပါ', 'ဆက်တင်များကို သိမ်းဆည်းရာတွင် အမှားဖြစ်နေပါသည်။ ထပ်ကြိုးစားပါ။');
    } finally {
      setIsSaving(false);
    }
  };

  const isKeywordSection = section === 'keyword';
  const isAllSections = section === 'all';

  return (
    <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow px-[22px] pt-[16px] pb-[28px]"
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="နောက်သို့"
            onPress={onBack}
            className="min-h-[44px] flex-row items-center gap-[9px] mb-[27px]"
          >
            <Ionicons name="arrow-back" size={20} color={colors.maroon} />
            <Text className="text-[#4F1115] text-[13px] font-bold">
              ပင်မစာမျက်နှာသို့ ပြန်သွားရန်
            </Text>
          </TouchableOpacity>

          <Text className="text-[#4F1115] text-[30px] font-bold mb-5">
            Alertbox ပေါ်လာစေမည့် actions များ
          </Text>

          {(isKeywordSection || isAllSections) && (
            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[20px]">
              <View className="flex-row items-center mb-[11px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons name="key-outline" size={21} color={colors.burgundy} />
                </View>
                <Text className="text-[#4F1115] text-[14px] font-extrabold flex-1">
                  လက်ရှိ လျှို့ဝှက်စကားလုံး
                </Text>
              </View>
              <TextInput
                accessibilityLabel="လျှို့ဝှက်စကားလုံး"
                autoCapitalize="none"
                autoCorrect={false}
                editable={isEditingKeyword}
                maxLength={32}
                onChangeText={setKeyword}
                placeholder="စကားလုံး ရိုက်ထည့်ပါ"
                placeholderTextColor={colors.muted}
                className={`min-h-[52px] rounded-[13px] border border-[#EDE4D9] text-[#4F1115] text-[16px] px-[14px] ${isEditingKeyword ? 'bg-white' : 'bg-[#F5F2ED]'}`}
                value={keyword}
              />
              <View className="flex-row mt-[10px] gap-[8px]">
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setKeywordBeforeEdit(keyword);
                    setIsEditingKeyword(true);
                  }}
                  className="flex-1 min-h-[42px] rounded-[12px] border border-[#741116] bg-white flex-row items-center justify-center gap-[6px]"
                >
                  <Ionicons name="create-outline" size={18} color={colors.burgundy} />
                  <Text className="text-[#741116] text-[12px] font-bold">ပြင်ရန်</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={!isEditingKeyword}
                  onPress={() => {
                    if (!keyword.trim()) {
                      setKeyword(keywordBeforeEdit);
                      Alert.alert('စကားလုံး လိုအပ်သည်', 'လျှို့ဝှက်စကားလုံးကို ထည့်သွင်းပါ။');
                      return;
                    }
                    setIsEditingKeyword(false);
                  }}
                  className={`flex-1 min-h-[42px] rounded-[12px] flex-row items-center justify-center gap-[6px] ${isEditingKeyword ? 'bg-[#741116]' : 'bg-[#D7D0C7]'}`}
                >
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text className="text-white text-[12px] font-bold">သိမ်းရန်</Text>
                </TouchableOpacity>
              </View>
              <Text className="text-[#8C7772] text-[11px] leading-[17px] mt-[9px]">
                ပင်မစာမျက်နှာရှိ အသံကတ်တွင် ဤစကားလုံးကို ပြသပါမည်။
              </Text>
            </View>
          )}

          {(!isKeywordSection || isAllSections) && (
            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[20px]">
              <View className="flex-row items-center mb-[11px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons name="pulse" size={21} color={colors.burgundy} />
                </View>
                <Text className="text-[#4F1115] text-[14px] font-extrabold flex-1">
                  လှုပ်ရှားမှု သတိပေးအဆင့်
                </Text>
              </View>
              {patterns.map((pattern) => {
                const isSelected = motionThresholdG === pattern.threshold;
                return (
                  <TouchableOpacity
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    key={pattern.threshold}
                    onPress={() => setMotionThresholdG(pattern.threshold)}
                    className={`min-h-[70px] flex-row items-center border rounded-[14px] px-[12px] mt-[9px] ${
                      isSelected
                        ? "border-[#741116] bg-[#F6F0E4]"
                        : "border-[#EDE4D9] bg-white"
                    }`}
                  >
                    <View className="flex-1 mr-[8px]">
                      <Text className="text-[#4F1115] text-[13px] font-extrabold mb-[4px]">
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
                      className={`w-[20px] h-[20px] rounded-full border-[1.5px] items-center justify-center ${isSelected ? "border-[#741116]" : "border-[#8C7772]"}`}
                    >
                      {isSelected && (
                        <View className="w-[10px] h-[10px] rounded-full bg-[#741116]" />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* safety confirmation */}
          <View className="mb-[20px] mt-5">
            <Text className="text-[#4F1115] text-[30px] font-bold mb-5">
              Safe ဖြစ်ကြောင်း confirm မည့် action များ
            </Text>
            

            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[14px]">
              <View className="flex-row items-center mb-[12px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons
                    name="key-outline"
                    size={21}
                    color={colors.burgundy}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[#4F1115] text-[15px] font-extrabold">
                    လျှို့ဝှက် စကားလုံး
                  </Text>
                  <Text className="text-[#8C7772] text-[11px] mt-[3px]">
                    အတည်ပြုရန် အသုံးပြုမည့် စကားလုံး
                  </Text>
                </View>
              </View>
              <TextInput
                accessibilityLabel="အတည်ပြုလျှို့ဝှက် စကားလုံး"
                value={confirmationKeyword}
                onChangeText={setConfirmationKeyword}
                editable={isEditingConfirmationKeyword}
                placeholder="လျှို့ဝှက် စကားလုံး ရိုက်ထည့်ပါ"
                placeholderTextColor={colors.muted}
                className={`min-h-[52px] rounded-[13px] border border-[#EDE4D9] text-[#4F1115] text-[16px] px-[14px] ${isEditingConfirmationKeyword ? 'bg-white' : 'bg-[#F5F2ED]'}`}
              />
              <View className="flex-row mt-[10px] gap-[8px]">
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setConfirmationKeywordBeforeEdit(confirmationKeyword);
                    setIsEditingConfirmationKeyword(true);
                  }}
                  className="flex-1 min-h-[42px] rounded-[12px] border border-[#741116] bg-white flex-row items-center justify-center gap-[6px]"
                >
                  <Ionicons name="create-outline" size={18} color={colors.burgundy} />
                  <Text className="text-[#741116] text-[12px] font-bold">ပြင်ရန်</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={!isEditingConfirmationKeyword}
                  onPress={() => {
                    if (!confirmationKeyword.trim()) {
                      setConfirmationKeyword(confirmationKeywordBeforeEdit);
                      Alert.alert('စကားလုံး လိုအပ်သည်', 'အတည်ပြုလျှို့ဝှက် စကားလုံးကို ထည့်သွင်းပါ။');
                      return;
                    }
                    setIsEditingConfirmationKeyword(false);
                  }}
                  className={`flex-1 min-h-[42px] rounded-[12px] flex-row items-center justify-center gap-[6px] ${isEditingConfirmationKeyword ? 'bg-[#741116]' : 'bg-[#D7D0C7]'}`}
                >
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text className="text-white text-[12px] font-bold">သိမ်းရန်</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px]">
              <View className="flex-row items-center mb-[12px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons
                    name="hand-left-outline"
                    size={21}
                    color={colors.burgundy}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[#4F1115] text-[15px] font-extrabold">
                    အတည်ပြု လုပ်ဆောင်ချက်
                  </Text>
                  <Text className="text-[#8C7772] text-[11px] mt-[3px]">
                    အရေးပေါ်အတည်ပြုမှုအတွက် ရွေးချယ်ပါ
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-[10px]">
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setSelectedAction("power")}
                  className={`flex-1 min-h-[74px] rounded-[14px] border items-center justify-center px-[8px] ${
                    selectedAction === "power"
                      ? "border-[#741116] bg-[#F6F0E4]"
                      : "border-[#EDE4D9] bg-white"
                  }`}
                >
                  <Ionicons
                    name="power-outline"
                    size={22}
                    color={colors.burgundy}
                  />
                  <Text className="text-[#4F1115] text-[11px] font-bold mt-[5px] text-center">
                    ပါဝါခလုတ် နှစ်ကြိမ်
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setSelectedAction("screen")}
                  className={`flex-1 min-h-[74px] rounded-[14px] border items-center justify-center px-[8px] ${
                    selectedAction === "screen"
                      ? "border-[#741116] bg-[#F6F0E4]"
                      : "border-[#EDE4D9] bg-white"
                  }`}
                >
                  <Ionicons
                    name="phone-portrait-outline"
                    size={22}
                    color={colors.burgundy}
                  />
                  <Text className="text-[#4F1115] text-[11px] font-bold mt-[5px] text-center">
                    ဖန်သားပြင်ကို နှိပ်ခြင်း
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            disabled={isSaving}
            onPress={saveSettings}
            className={`min-h-[52px] rounded-[15px] bg-[#741116] items-center justify-center px-[14px] ${isSaving ? "opacity-60" : ""}`}
            activeOpacity={0.85}
          >
            <Text className="text-white text-[13px] font-extrabold">
              {isSaving ? "သိမ်းဆည်းနေသည်…" : "ပြောင်းလဲမှုများ သိမ်းဆည်းရန်"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const colors = {
  burgundy: '#741116',
  maroon: '#4F1115',
  muted: '#8C7772',
};