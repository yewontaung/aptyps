import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { SecuritySettings, TrustedContact } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

const colors = {
  burgundy: '#741116',
  maroon: '#4F1115',
  red: '#941B25',
  cream: '#F6F0E4',
  muted: '#8C7772',
  green: '#2E7D59',
  white: '#FFFFFF',
};

interface ContactsScreenProps {
  contacts: TrustedContact[];
  settings: SecuritySettings;
  onUpdateContacts: (contacts: TrustedContact[]) => void;
  onUpdateSettings: (settings: SecuritySettings) => void;
  onConnectAsFamily?: (
    roomCode: string,
    guardianName: string,
    guardianPhone: string
  ) => Promise<boolean>;
  onDisconnectFamily?: () => void;
  onGenerateNewRoomCode?: () => void;
  onPreviewFamilyMap?: () => void;
}

export function ContactsScreen({
  contacts,
  settings,
  onUpdateContacts,
  onUpdateSettings,
  onConnectAsFamily,
  onDisconnectFamily,
  onGenerateNewRoomCode,
  onPreviewFamilyMap,
}: ContactsScreenProps) {
  const { L } = useLanguage();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [safePin, setSafePin] = useState(settings.safePin);
  const [duressPin, setDuressPin] = useState(settings.duressPin);
  const [joinCode, setJoinCode] = useState(settings.familyRoomCode || '');
  const [guardianName, setGuardianName] = useState(
    settings.guardianName || ''
  );
  const [guardianPhone, setGuardianPhone] = useState(
    settings.guardianPhone || ''
  );
  const [editingCircle, setEditingCircle] = useState(false);

  useEffect(() => {
    if (settings.familyRoomCode) {
      setJoinCode(settings.familyRoomCode);
    }
  }, [settings.familyRoomCode]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [phoneContacts, setPhoneContacts] = useState<
    { id: string; name: string; phone: string }[]
  >([]);

  const handleOpenPhoneContacts = async () => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          L('ခွင့်ပြုချက် လိုအပ်သည်', 'Permission Required'),
          L('ဖုန်း Contact များ ယူရန် Contacts permission ပေးပါ။', 'Please allow Contacts permission to import from your phone.')
        );
        return;
      }
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
      });
      const valid = data
        .filter((c) => c.phoneNumbers && c.phoneNumbers.length > 0)
        .slice(0, 40)
        .map((c) => ({
          id: c.id ?? String(Math.random()),
          name: c.name || 'Unknown',
          phone: c.phoneNumbers?.[0]?.number || '',
        }));
      if (valid.length === 0) {
        Alert.alert(L('Contact မတွေ့ပါ', 'No Contacts'), L('ဖုန်းနံပါတ်ပါသော Contact မရှိသေးပါ။', 'No contacts with phone numbers found.'));
        return;
      }
      setPhoneContacts(valid);
      setPickerVisible(true);
    } catch {
      Alert.alert(L('အမှား', 'Error'), L('ဖုန်း Contacts များကို ဖတ်၍မရပါ။', 'Unable to read phone contacts.'));
    }
  };

  const handleSelectPhoneContact = (item: {
    id: string;
    name: string;
    phone: string;
  }) => {
    const updated: TrustedContact[] = [
      ...contacts,
      { id: Date.now().toString(), name: item.name, phone: item.phone },
    ];
    onUpdateContacts(updated);
    setPickerVisible(false);
  };

  const handleAddContact = () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert(L('အချက်အလက် မပြည့်စုံပါ', 'Missing Info'), L('အမည်နှင့် ဖုန်းနံပါတ် နှစ်ခုလုံး ထည့်ပါ။', 'Please enter both name and phone number.'));
      return;
    }
    const updated: TrustedContact[] = [
      ...contacts,
      { id: Date.now().toString(), name: name.trim(), phone: phone.trim() },
    ];
    onUpdateContacts(updated);
    setName('');
    setPhone('');
  };

  const handleRemoveContact = (id: string) => {
    onUpdateContacts(contacts.filter((c) => c.id !== id));
  };

  const handleSavePins = () => {
    if (safePin.length !== 4 || duressPin.length !== 4) {
      Alert.alert(L('PIN မမှန်ပါ', 'Invalid PIN'), L('PIN သည် ဂဏန်း ၄ လုံး တိတိ ဖြစ်ရပါမည်။', 'Both PINs must be exactly 4 digits.'));
      return;
    }
    if (safePin === duressPin) {
      Alert.alert(
        L('PIN တူနေပါသည်', 'PIN Conflict'),
        L('Safe PIN နှင့် Secret Duress PIN မတူညီအောင် ထားပါ။', 'Safe PIN and Secret Duress PIN must be different.')
      );
      return;
    }
    onUpdateSettings({ ...settings, safePin, duressPin });
    Alert.alert(L('သိမ်းဆည်းပြီး', 'Saved'), L('Security PIN များကို သိမ်းဆည်းပြီးပါပြီ။', 'Security PINs updated locally.'));
  };

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerClassName="px-[22px] pt-[14px] pb-[24px]"
      showsVerticalScrollIndicator={false}
    >
      <Text className="text-[22px] font-bold text-[#4F1115] mb-[3px]">
        {L('အဆက်အသွယ်နှင့် လုံခြုံရေး', 'Contacts & Security')}
      </Text>
      <Text className="text-[13px] text-[#8C7772] mb-[16px]">
        {L('ဖုန်းထဲတွင် သိမ်းဆည်းထားသည် • Account မလိုအပ်ပါ', 'Stored locally on device • No account required')}
      </Text>

      {/* Unified Mutual Safety Circle Card — Every Phone is BOTH Protected & Rescuer */}
      <View className="p-[16px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] mb-[20px] gap-[12px]">
        <View className="flex-row items-center justify-between gap-[8px]">
          <View className="flex-1 flex-row items-center gap-[8px]">
            <Ionicons name="radio" size={18} color={colors.burgundy} />
            <Text className="flex-1 text-[14px] font-bold text-[#4F1115]">
              {L('Safety Circle (အပြန်အလှန် ကာကွယ်ရေး)', 'Safety Circle (Mutual Protection)')}
            </Text>
          </View>
          <View className="shrink-0 px-[10px] py-[4px] rounded-full bg-[#E8F3EC]">
            <Text className="text-[11px] font-bold text-[#2E7D59]">
              {settings.isFamilyConnected
                ? L(`🟢 #${settings.familyRoomCode} ချိတ်ပြီး`, `🟢 #${settings.familyRoomCode} Paired`)
                : L(`ကုဒ် #${settings.familyRoomCode || '8829'}`, `Code #${settings.familyRoomCode || '8829'}`)}
            </Text>
          </View>
        </View>

        <Text className="text-[12px] text-[#6e5a55]">
          {L(
            'မိသားစု/သူငယ်ချင်းတိုင်း App တစ်ခုတည်းဖြင့် ကာကွယ်ခံရသူရော ကူညီမည့်သူပါ အပြန်အလှန် ချိတ်ဆက်နိုင်ပါသည်။',
            'Everyone installs the same 4Safe app — share one room code to protect and rescue each other mutually.'
          )}
        </Text>

        {/* Shareable Circle Code Box */}
        <View className="flex-row items-center justify-between bg-[#FFFCF8] px-[14px] py-[10px] rounded-[12px] border border-[#EDE4D9]">
          <View>
            <Text className="text-[10px] font-bold text-[#8C7772]">
              {L('CIRCLE ချိတ်ဆက်ကုဒ် (SHARE CODE)', 'SHAREABLE CIRCLE CODE')}
            </Text>
            <Text className="text-[24px] font-extrabold tracking-[4px] text-[#741116]">
              {settings.familyRoomCode || '8829'}
            </Text>
          </View>
          {onGenerateNewRoomCode ? (
            <TouchableOpacity
              onPress={onGenerateNewRoomCode}
              activeOpacity={0.8}
              className="px-[12px] py-[8px] rounded-[10px] bg-[#F6F0E4] border border-[#EDE4D9]"
            >
              <Text className="text-[11px] font-bold text-[#741116]">
                {L('ကုဒ်အသစ်ထုတ်ရန်', 'New Code')}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Unified Join / My Circle Identity Form */}
        <View className="bg-[#FFFCF8] border border-[#EDE4D9] rounded-[14px] p-[14px] gap-[10px]">
          {settings.isFamilyConnected && !editingCircle ? (
            <View className="gap-[10px]">
              <View className="p-[12px] rounded-[12px] bg-[#E8F3EC] flex-row items-center gap-[10px]">
                <Ionicons name="checkmark-circle" size={22} color="#2E7D59" />
                <View className="flex-1">
                  <Text className="text-[13px] font-extrabold text-[#2E7D59]">
                    {L(
                      `#${settings.familyRoomCode} Circle တွင် (${settings.guardianName}) အဖြစ် ချိတ်ပြီး!`,
                      `Paired in #${settings.familyRoomCode} as ${settings.guardianName}!`
                    )}
                  </Text>
                  <Text className="text-[11px] text-[#2E7D59] mt-[2px]">
                    {L(
                      'သင့်ဖုန်း SOS ဖြစ်လျှင်လည်း ပို့ပေးမည် • သူတို့ SOS ဖြစ်လျှင်လည်း Live Map ပွင့်လာပါမည်။',
                      'Your SOS alerts go to the circle • Their SOS pops up on your Live Map.'
                    )}
                  </Text>
                </View>
              </View>
              <View className="flex-row gap-[8px]">
                <TouchableOpacity
                  onPress={() => setEditingCircle(true)}
                  activeOpacity={0.8}
                  className="flex-1 py-[9px] rounded-[10px] bg-[#F6F0E4] border border-[#EDE4D9] items-center"
                >
                  <Text className="text-[11px] font-bold text-[#741116]">
                    {L('ပြင်မည် / ကုဒ်ပြောင်းမည်', 'Edit / Change Code')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setGuardianName('');
                    setGuardianPhone('');
                    setEditingCircle(false);
                    if (onDisconnectFamily) {
                      onDisconnectFamily();
                    } else {
                      onUpdateContacts(contacts.filter((c) => !c.isLiveMapPaired));
                      onUpdateSettings({
                        ...settings,
                        isFamilyConnected: false,
                        guardianName: '',
                        guardianPhone: '',
                        connectedGuardians: [],
                        familyRoomCode: '8829',
                      });
                    }
                  }}
                  activeOpacity={0.8}
                  className="px-[12px] py-[9px] rounded-[10px] bg-[#FFFCF8] border border-[#EDE4D9] items-center"
                >
                  <Text className="text-[11px] font-bold text-[#941B25]">
                    {L('ချိတ်ဆက်မှု ဖြုတ်မည်', 'Disconnect')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View className="gap-[9px]">
              <Text className="text-[12px] font-bold text-[#4F1115]">
                {L(
                  'တစ်ဖက်ဖုန်းများက သင့်ကို Trusted Contact မှတ်နိုင်ရန် ဖြည့်ပြီး ချိတ်ဆက်ပါ-',
                  'Enter your name, phone & room code so peers auto-sync you into Trusted Contacts:'
                )}
              </Text>
              <TextInput
                value={guardianName}
                onChangeText={setGuardianName}
                placeholder={L('သင့်အမည် (ဥပမာ - စုစု / အမေ)', 'Your Name (e.g. Su Su / Mom)')}
                placeholderTextColor="#8C7772"
                className="bg-[#F6F0E4] text-[#4F1115] px-[13px] py-[10px] rounded-[11px] text-[13px] border border-[#EDE4D9]"
              />
              <TextInput
                value={guardianPhone}
                onChangeText={setGuardianPhone}
                keyboardType="phone-pad"
                placeholder={L('သင့်ဖုန်းနံပါတ် (Offline SMS အတွက် 09790000111)', 'Your Phone Number (for Offline SMS)')}
                placeholderTextColor="#8C7772"
                className="bg-[#F6F0E4] text-[#4F1115] px-[13px] py-[10px] rounded-[11px] text-[13px] border border-[#EDE4D9]"
              />
              <TextInput
                value={joinCode}
                onChangeText={setJoinCode}
                maxLength={8}
                keyboardType="number-pad"
                placeholder={L('Circle ကုဒ် (ဥပမာ 8829)', 'Circle Room Code (e.g. 8829)')}
                placeholderTextColor="#8C7772"
                className="bg-[#F6F0E4] text-[#4F1115] px-[13px] py-[10px] rounded-[11px] text-[14px] font-bold border border-[#EDE4D9]"
              />
              <TouchableOpacity
                disabled={isConnecting}
                onPress={async () => {
                  const cleanName = guardianName.trim();
                  const cleanPhone = guardianPhone.trim();
                  const cleanCode = joinCode.trim();
                  if (!cleanName) {
                    Alert.alert(
                      L('အမည် လိုအပ်သည်', 'Name Required'),
                      L('တစ်ဖက်ဖုန်းတွင် ပေါ်စေရန် သင့်အမည် ထည့်ပါ။', 'Enter your name so circle peers can identify you.')
                    );
                    return;
                  }
                  if (!cleanPhone) {
                    Alert.alert(
                      L('ဖုန်းနံပါတ် လိုအပ်သည်', 'Phone Number Required'),
                      L('အင်တာနက်မရှိချိန် Offline SMS ပို့နိုင်ရန် သင့်ဖုန်းနံပါတ် ထည့်ပေးပါ။', 'Enter your phone number for offline SMS fallback.')
                    );
                    return;
                  }
                  if (!cleanCode) {
                    Alert.alert(
                      L('ကုဒ် လိုအပ်သည်', 'Room Code Required'),
                      L('ချိတ်ဆက်မည့် ဂဏန်း ၄ လုံး ကုဒ် ထည့်ပါ။', 'Enter a 4-digit room code to connect.')
                    );
                    return;
                  }
                  setIsConnecting(true);
                  const ok = onConnectAsFamily
                    ? await onConnectAsFamily(cleanCode, cleanName, cleanPhone)
                    : true;
                  setIsConnecting(false);
                  setEditingCircle(false);
                  if (ok) {
                    Alert.alert(
                      L('Safety Circle ချိတ်ဆက်ပြီး!', 'Safety Circle Connected!'),
                      L(
                        `#${cleanCode} အဖွဲ့သို့ ချိတ်ဆက်ပြီးပါပြီ။ တူညီသောကုဒ်ရှိသူအားလုံး အပြန်အလှန် Live Map နှင့် Trusted Contact (${cleanPhone}) အဖြစ် မှတ်သားသွားပါမည်။`,
                        `Joined Room #${cleanCode}. Everyone with the same code will auto-sync Live Map & Trusted Contact (${cleanPhone}).`
                      )
                    );
                  } else {
                    Alert.alert(
                      L('အင်တာနက် စစ်ဆေးပါ', 'Check Internet Connection'),
                      L('ကုဒ် မှတ်သားပြီးပါပြီ။ အင်တာနက်ရရှိချိန် အလိုအလျောက် ချိတ်ဆက်ပါမည်။', 'Room code saved. Will sync automatically once back online.')
                    );
                  }
                }}
                activeOpacity={0.85}
                className="py-[12px] rounded-[12px] bg-[#741116] flex-row items-center justify-center gap-[7px]"
              >
                <Ionicons name="link" size={16} color="#FFFFFF" />
                <Text className="text-white font-extrabold text-[13px]">
                  {isConnecting
                    ? L('ချိတ်ဆက်နေသည်...', 'Connecting...')
                    : L('Safety Circle ချိတ်ဆက်မည်', 'Connect to Safety Circle')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {onPreviewFamilyMap ? (
          <TouchableOpacity
            onPress={onPreviewFamilyMap}
            activeOpacity={0.8}
            className="py-[10px] rounded-[12px] bg-[#FFFCF8] border border-[#741116] flex-row items-center justify-center gap-[6px]"
          >
            <Ionicons name="map-outline" size={15} color={colors.burgundy} />
            <Text className="text-[#741116] font-bold text-[12px]">
              {L('SOS Alert မြင်ရမည့် Live Leaflet Map စမ်းကြည့်ရန်', 'Preview Rescuer Live Map')}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Trusted Contacts */}
      <Text className="text-[14px] font-bold text-[#4F1115] mb-[2px]">
        {L('Trusted Contacts', 'Trusted Contacts')}
      </Text>
      <Text className="text-[11px] text-[#8C7772] mb-[10px]">
        {L(
          'ကုဒ်ဖြင့် ချိတ်ဆက်ထားသူများ အလိုအလျောက် ဝင်လာပါမည် • App မရှိသူများကို SMS သီးသန့် ထပ်ထည့်နိုင်သည်',
          'Room peers auto-sync here • Add offline-only contacts below for SMS fallback'
        )}
      </Text>
      <View className="gap-[10px] mb-[16px]">
        {contacts.map((c) => {
          const isPaired =
            c.isLiveMapPaired || settings.connectedGuardians?.includes(c.name);
          return (
            <View
              key={c.id}
              className="px-[14px] py-[12px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] flex-row items-center justify-between gap-[8px]"
            >
              <View className="flex-1 flex-row items-center gap-[12px]">
                <View className="w-[38px] h-[38px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9] items-center justify-center">
                  <Ionicons name="person" size={17} color={colors.burgundy} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center flex-wrap gap-[6px]">
                    <Text className="text-[#4F1115] font-bold text-[14px]">
                      {c.name}
                    </Text>
                    <View
                      className={`px-[7px] py-[2px] rounded-full ${
                        isPaired ? 'bg-[#E8F3EC]' : 'bg-[#FFFCF8] border border-[#EDE4D9]'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold ${
                          isPaired ? 'text-[#2E7D59]' : 'text-[#8C7772]'
                        }`}
                      >
                        {isPaired ? '🟢 Live Map + SMS' : '📞 SMS Only'}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[#6e5a55] text-[12px] mt-[2px]">
                    {c.phone}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => handleRemoveContact(c.id)}
                activeOpacity={0.75}
                className="w-[34px] h-[34px] rounded-[10px] bg-[#FFFCF8] border border-[#EDE4D9] items-center justify-center"
              >
                <Ionicons name="trash-outline" size={16} color={colors.red} />
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {/* Add Contact Form */}
      <View className="p-[16px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] mb-[22px] gap-[10px]">
        <Text className="text-[12px] font-semibold text-[#6e5a55]">
          {L(
            'Add Trusted Contact (SMS Only — 4Safe App မရှိသူများအတွက်)',
            'Add Trusted Contact (SMS Only — for phones without 4Safe)'
          )}
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={L('အမည် (ဥပမာ - အမေ)', 'Name (e.g. Mom)')}
          placeholderTextColor="#8C7772"
          className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[14px] border border-[#EDE4D9]"
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder={L('ဖုန်းနံပါတ် (ဥပမာ 09-790-000-111)', 'Phone (e.g. 09-790-000-111)')}
          placeholderTextColor="#8C7772"
          keyboardType="phone-pad"
          className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[14px] border border-[#EDE4D9]"
        />
        <View className="flex-row gap-[10px] mt-[4px]">
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleAddContact}
            activeOpacity={0.85}
            className="flex-1 py-[12px] rounded-[12px] bg-[#741116] items-center justify-center"
          >
            <Text className="text-white font-bold text-[13px]">
              {L('+ ထပ်ထည့်မည်', '+ Add Contact')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleOpenPhoneContacts}
            activeOpacity={0.8}
            className="flex-1 py-[12px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9] flex-row items-center justify-center gap-[6px]"
          >
            <Ionicons name="book-outline" size={15} color={colors.burgundy} />
            <Text className="text-[#741116] font-bold text-[13px]">
              {L('ဖုန်းထဲမှယူရန်', 'From Contacts')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Security PINs */}
      <Text className="text-[14px] font-bold text-[#4F1115] mb-[10px]">
        {L('လုံခြုံရေး PIN များ', 'Security PINs')}
      </Text>
      <View className="p-[16px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] gap-[12px]">
        <View>
          <Text className="text-[12px] font-semibold text-[#6e5a55] mb-[6px]">
            {L('Safe PIN (သတိပေးသံ ပိတ်ရန်)', 'Safe PIN (Cancels Alarm)')}
          </Text>
          <TextInput
            value={safePin}
            onChangeText={setSafePin}
            maxLength={4}
            keyboardType="number-pad"
            secureTextEntry
            className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[14px] border border-[#EDE4D9] tracking-widest"
          />
        </View>

        <View>
          <Text className="text-[12px] font-semibold text-[#941B25] mb-[6px]">
            {L('Secret Duress PIN (ပိတ်ဟန်ဆောင် + Silent SOS ပို့ရန်)', 'Secret Duress PIN (Fake Cancel + Silent SOS)')}
          </Text>
          <TextInput
            value={duressPin}
            onChangeText={setDuressPin}
            maxLength={4}
            keyboardType="number-pad"
            secureTextEntry
            className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[14px] border border-[#EDE4D9] tracking-widest"
          />
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleSavePins}
          activeOpacity={0.85}
          className="py-[13px] rounded-[12px] bg-[#741116] items-center mt-[4px]"
        >
          <Text className="text-white font-bold text-[14px]">
            {L('Security PIN များ သိမ်းမည်', 'Save Security PINs')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Phone Contact Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent={false}>
        <View className="flex-1 bg-white px-[22px] pt-[56px] pb-[24px]">
          <View className="flex-row justify-between items-center mb-[16px]">
            <Text className="text-[20px] font-bold text-[#4F1115]">
              {L('Contact ရွေးချယ်ပါ', 'Select Contact')}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setPickerVisible(false)}
              activeOpacity={0.8}
              className="px-[14px] py-[7px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9]"
            >
              <Text className="text-[12px] text-[#741116] font-bold">
                {L('ပိတ်မည်', 'Close')}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
          >
            {phoneContacts.map((item) => (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="button"
                onPress={() => handleSelectPhoneContact(item)}
                activeOpacity={0.8}
                className="px-[14px] py-[12px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] flex-row items-center justify-between"
              >
                <View>
                  <Text className="text-[#4F1115] font-bold text-[14px]">
                    {item.name}
                  </Text>
                  <Text className="text-[#6e5a55] text-[12px]">
                    {item.phone}
                  </Text>
                </View>
                <Ionicons
                  name="add-circle-outline"
                  size={21}
                  color={colors.green}
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}
