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
  const [keyword, setKeyword] = useState(settings.voiceKeyword);
  const [motionThresholdG, setMotionThresholdG] = useState(settings.motionThresholdG);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditingKeyword, setIsEditingKeyword] = useState(false);
  const [keywordBeforeEdit, setKeywordBeforeEdit] = useState(settings.voiceKeyword);
  const [confirmationKeyword, setConfirmationKeyword] = useState(L('အတည်ပြုပါ', 'confirm'));
  const [isEditingConfirmationKeyword, setIsEditingConfirmationKeyword] = useState(false);
  const [confirmationKeywordBeforeEdit, setConfirmationKeywordBeforeEdit] = useState(
    L('အတည်ပြုပါ', 'confirm')
  );
  const [selectedAction, setSelectedAction] = useState<'power' | 'screen'>('power');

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

  const saveSettings = async () => {
    const trimmedKeyword = keyword.trim();
    if ((section === 'keyword' || section === 'all') && !trimmedKeyword) {
      Alert.alert(
        L('စကားလုံး လိုအပ်သည်', 'Keyword Required'),
        L('လျှို့ဝှက်စကားလုံးကို ထည့်သွင်းပါ။', 'Please enter a secret voice keyword.')
      );
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...settings,
        language,
        voiceKeyword: trimmedKeyword,
        motionThresholdG,
      });
      Alert.alert(
        L('သိမ်းဆည်းပြီးပါပြီ', 'Settings Saved'),
        L('ပြင်ဆင်ထားသော ဆက်တင်များကို သိမ်းဆည်းပြီးပါပြီ။', 'Your updated settings have been saved locally.')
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

  const isKeywordSection = section === 'keyword';
  const isAllSections = section === 'all';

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
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={L('နောက်သို့', 'Back')}
            onPress={onBack}
            className="min-h-[44px] flex-row items-center gap-[9px] mb-[18px]"
          >
            <Ionicons name="arrow-back" size={20} color={colors.maroon} />
            <Text className="text-[#4F1115] text-[13px] font-bold">
              {L('ပင်မစာမျက်နှာသို့ ပြန်သွားရန်', 'Back to Home')}
            </Text>
          </TouchableOpacity>

          {/* System Language Switcher Card */}
          <View className="bg-[#F6F0E4] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[20px]">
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

          <Text className="text-[#4F1115] text-[26px] font-bold mb-4">
            {L('Alertbox ပေါ်လာစေမည့် actions များ', 'SOS Trigger Controls')}
          </Text>

          {(isKeywordSection || isAllSections) && (
            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[20px]">
              <View className="flex-row items-center mb-[11px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons name="key-outline" size={21} color={colors.burgundy} />
                </View>
                <Text className="text-[#4F1115] text-[14px] font-extrabold flex-1">
                  {L('လက်ရှိ လျှို့ဝှက်စကားလုံး', 'Secret Voice Keyword')}
                </Text>
              </View>
              <TextInput
                accessibilityLabel={L('လျှို့ဝှက်စကားလုံး', 'Secret voice keyword')}
                autoCapitalize="none"
                autoCorrect={false}
                editable={isEditingKeyword}
                maxLength={32}
                onChangeText={setKeyword}
                placeholder={L('စကားလုံး ရိုက်ထည့်ပါ', 'Enter secret keyword')}
                placeholderTextColor={colors.muted}
                className={`min-h-[52px] rounded-[13px] border border-[#EDE4D9] text-[#4F1115] text-[16px] px-[14px] ${
                  isEditingKeyword ? 'bg-white' : 'bg-[#F5F2ED]'
                }`}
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
                  <Text className="text-[#741116] text-[12px] font-bold">
                    {L('ပြင်ရန်', 'Edit')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={!isEditingKeyword}
                  onPress={() => {
                    if (!keyword.trim()) {
                      setKeyword(keywordBeforeEdit);
                      Alert.alert(
                        L('စကားလုံး လိုအပ်သည်', 'Keyword Required'),
                        L('လျှို့ဝှက်စကားလုံးကို ထည့်သွင်းပါ။', 'Please enter a secret voice keyword.')
                      );
                      return;
                    }
                    setIsEditingKeyword(false);
                  }}
                  className={`flex-1 min-h-[42px] rounded-[12px] flex-row items-center justify-center gap-[6px] ${
                    isEditingKeyword ? 'bg-[#741116]' : 'bg-[#D7D0C7]'
                  }`}
                >
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text className="text-white text-[12px] font-bold">
                    {L('သိမ်းရန်', 'Done')}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text className="text-[#8C7772] text-[11px] leading-[17px] mt-[9px]">
                {L(
                  'အရေးပေါ် အော်ဟစ်သံ ဖမ်းမိပါက ဤစကားလုံးနှင့်တွဲ၍ SOS စတင်ပါမည်။',
                  'Stored locally alongside offline acoustic distress detection.'
                )}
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
                  {L('လှုပ်ရှားမှု သတိပေးအဆင့်', 'Motion Impact Sensitivity')}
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
                        ? 'border-[#741116] bg-[#F6F0E4]'
                        : 'border-[#EDE4D9] bg-white'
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
          )}

          {/* Safety confirmation */}
          <View className="mb-[20px] mt-3">
            <Text className="text-[#4F1115] text-[24px] font-bold mb-4">
              {L('Safe ဖြစ်ကြောင်း confirm မည့် action များ', 'Safety Confirmation Actions')}
            </Text>

            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px] mb-[14px]">
              <View className="flex-row items-center mb-[12px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons name="key-outline" size={21} color={colors.burgundy} />
                </View>
                <View className="flex-1">
                  <Text className="text-[#4F1115] text-[15px] font-extrabold">
                    {L('လျှို့ဝှက် စကားလုံး', 'Confirmation Phrase')}
                  </Text>
                  <Text className="text-[#8C7772] text-[11px] mt-[3px]">
                    {L('အတည်ပြုရန် အသုံးပြုမည့် စကားလုံး', 'Phrase used to confirm you are safe')}
                  </Text>
                </View>
              </View>
              <TextInput
                accessibilityLabel={L('အတည်ပြုလျှို့ဝှက် စကားလုံး', 'Confirmation keyword')}
                value={confirmationKeyword}
                onChangeText={setConfirmationKeyword}
                editable={isEditingConfirmationKeyword}
                placeholder={L('လျှို့ဝှက် စကားလုံး ရိုက်ထည့်ပါ', 'Enter confirmation phrase')}
                placeholderTextColor={colors.muted}
                className={`min-h-[52px] rounded-[13px] border border-[#EDE4D9] text-[#4F1115] text-[16px] px-[14px] ${
                  isEditingConfirmationKeyword ? 'bg-white' : 'bg-[#F5F2ED]'
                }`}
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
                  <Text className="text-[#741116] text-[12px] font-bold">
                    {L('ပြင်ရန်', 'Edit')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={!isEditingConfirmationKeyword}
                  onPress={() => {
                    if (!confirmationKeyword.trim()) {
                      setConfirmationKeyword(confirmationKeywordBeforeEdit);
                      Alert.alert(
                        L('စကားလုံး လိုအပ်သည်', 'Phrase Required'),
                        L('အတည်ပြုလျှို့ဝှက် စကားလုံးကို ထည့်သွင်းပါ။', 'Please enter a confirmation phrase.')
                      );
                      return;
                    }
                    setIsEditingConfirmationKeyword(false);
                  }}
                  className={`flex-1 min-h-[42px] rounded-[12px] flex-row items-center justify-center gap-[6px] ${
                    isEditingConfirmationKeyword ? 'bg-[#741116]' : 'bg-[#D7D0C7]'
                  }`}
                >
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text className="text-white text-[12px] font-bold">
                    {L('သိမ်းရန်', 'Done')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[18px] p-[16px]">
              <View className="flex-row items-center mb-[12px]">
                <View className="w-[42px] h-[42px] rounded-[14px] bg-[#F6E4E6] items-center justify-center mr-[10px]">
                  <Ionicons name="hand-left-outline" size={21} color={colors.burgundy} />
                </View>
                <View className="flex-1">
                  <Text className="text-[#4F1115] text-[15px] font-extrabold">
                    {L('အတည်ပြု လုပ်ဆောင်ချက်', 'Confirmation Gesture')}
                  </Text>
                  <Text className="text-[#8C7772] text-[11px] mt-[3px]">
                    {L('အရေးပေါ်အတည်ပြုမှုအတွက် ရွေးချယ်ပါ', 'Choose hardware gesture to confirm')}
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-[10px]">
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setSelectedAction('power')}
                  className={`flex-1 min-h-[74px] rounded-[14px] border items-center justify-center px-[8px] ${
                    selectedAction === 'power'
                      ? 'border-[#741116] bg-[#F6F0E4]'
                      : 'border-[#EDE4D9] bg-white'
                  }`}
                >
                  <Ionicons name="power-outline" size={22} color={colors.burgundy} />
                  <Text className="text-[#4F1115] text-[11px] font-bold mt-[5px] text-center">
                    {L('ပါဝါခလုတ် နှစ်ကြိမ်', 'Double Power Press')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => setSelectedAction('screen')}
                  className={`flex-1 min-h-[74px] rounded-[14px] border items-center justify-center px-[8px] ${
                    selectedAction === 'screen'
                      ? 'border-[#741116] bg-[#F6F0E4]'
                      : 'border-[#EDE4D9] bg-white'
                  }`}
                >
                  <Ionicons
                    name="phone-portrait-outline"
                    size={22}
                    color={colors.burgundy}
                  />
                  <Text className="text-[#4F1115] text-[11px] font-bold mt-[5px] text-center">
                    {L('ဖန်သားပြင်ကို နှိပ်ခြင်း', 'Screen Tap')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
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
                : L('ပြောင်းလဲမှုများ သိမ်းဆည်းရန်', 'Save Changes')}
            </Text>
          </TouchableOpacity>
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
