import React, { useState } from 'react';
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
}

export function ContactsScreen({
  contacts,
  settings,
  onUpdateContacts,
  onUpdateSettings,
}: ContactsScreenProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [safePin, setSafePin] = useState(settings.safePin);
  const [duressPin, setDuressPin] = useState(settings.duressPin);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [phoneContacts, setPhoneContacts] = useState<
    { id: string; name: string; phone: string }[]
  >([]);

  const handleOpenPhoneContacts = async () => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please allow Contacts permission to import from your phone.'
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
        Alert.alert('No Contacts', 'No contacts with phone numbers found.');
        return;
      }
      setPhoneContacts(valid);
      setPickerVisible(true);
    } catch {
      Alert.alert('Error', 'Unable to read phone contacts.');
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
      Alert.alert('Missing Info', 'Please enter both name and phone number.');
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
      Alert.alert('Invalid PIN', 'Both PINs must be exactly 4 digits.');
      return;
    }
    if (safePin === duressPin) {
      Alert.alert(
        'PIN Conflict',
        'Safe PIN and Secret Duress PIN must be different.'
      );
      return;
    }
    onUpdateSettings({ ...settings, safePin, duressPin });
    Alert.alert('Saved', 'Security PINs updated locally.');
  };

  return (
    <ScrollView
      className="flex-1 bg-white"
      contentContainerClassName="px-[22px] pt-[14px] pb-[24px]"
      showsVerticalScrollIndicator={false}
    >
      <Text className="text-[22px] font-bold text-[#4F1115] mb-[3px]">
        Contacts & Security
      </Text>
      <Text className="text-[13px] text-[#8C7772] mb-[20px]">
        Stored locally on device • No account required
      </Text>

      {/* Trusted Contacts */}
      <Text className="text-[14px] font-bold text-[#4F1115] mb-[10px]">
        Trusted Contacts
      </Text>
      <View className="gap-[10px] mb-[16px]">
        {contacts.map((c) => (
          <View
            key={c.id}
            className="px-[14px] py-[12px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-[12px]">
              <View className="w-[38px] h-[38px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9] items-center justify-center">
                <Ionicons name="person" size={17} color={colors.burgundy} />
              </View>
              <View>
                <Text className="text-[#4F1115] font-bold text-[14px]">
                  {c.name}
                </Text>
                <Text className="text-[#6e5a55] text-[12px]">{c.phone}</Text>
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
        ))}
      </View>

      {/* Add Contact Form */}
      <View className="p-[16px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] mb-[22px] gap-[10px]">
        <Text className="text-[12px] font-semibold text-[#6e5a55]">
          Add Trusted Contact (Use sample data for demo)
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Name (e.g. Mom)"
          placeholderTextColor="#8C7772"
          className="bg-[#FFFCF8] text-[#4F1115] px-[14px] py-[11px] rounded-[12px] text-[14px] border border-[#EDE4D9]"
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone (e.g. 09-790-000-111)"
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
              + Add Contact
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
              From Contacts
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Security PINs */}
      <Text className="text-[14px] font-bold text-[#4F1115] mb-[10px]">
        Security PINs
      </Text>
      <View className="p-[16px] rounded-[16px] bg-[#F6F0E4] border border-[#EDE4D9] gap-[12px]">
        <View>
          <Text className="text-[12px] font-semibold text-[#6e5a55] mb-[6px]">
            Safe PIN (Cancels Alarm)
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
            Secret Duress PIN (Fake Cancel + Silent SOS)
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
            Save Security PINs
          </Text>
        </TouchableOpacity>
      </View>

      {/* Phone Contact Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent={false}>
        <View className="flex-1 bg-white px-[22px] pt-[56px] pb-[24px]">
          <View className="flex-row justify-between items-center mb-[16px]">
            <Text className="text-[20px] font-bold text-[#4F1115]">
              Select Contact
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setPickerVisible(false)}
              activeOpacity={0.8}
              className="px-[14px] py-[7px] rounded-[12px] bg-[#FFFCF8] border border-[#EDE4D9]"
            >
              <Text className="text-[12px] text-[#741116] font-bold">
                Close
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
