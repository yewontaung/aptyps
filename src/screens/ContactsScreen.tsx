import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import { Ionicons } from '@expo/vector-icons';
import { NeuButton, NeuCard } from '../components/NeuSurface';
import { SecuritySettings, TrustedContact } from '../types';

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
      className="flex-1 px-6 pt-3"
      contentContainerStyle={{ paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      <Text className="text-2xl font-bold text-slate-100 mb-1">
        Contacts & Security
      </Text>
      <Text className="text-xs text-slate-400 mb-5">
        Stored locally on device • No account required
      </Text>

      {/* Trusted Contacts */}
      <Text className="text-sm font-semibold text-slate-300 mb-2.5">
        Trusted Contacts
      </Text>
      <View className="gap-2.5 mb-4">
        {contacts.map((c) => (
          <NeuCard
            key={c.id}
            variant="raised"
            className="px-4 py-3 flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-3">
              <NeuCard
                variant="debossed"
                className="w-9 h-9 rounded-full items-center justify-center"
              >
                <Ionicons name="person" size={16} color="#94A3B8" />
              </NeuCard>
              <View>
                <Text className="text-slate-100 font-semibold text-sm">
                  {c.name}
                </Text>
                <Text className="text-slate-400 text-xs">{c.phone}</Text>
              </View>
            </View>
            <NeuButton
              onPress={() => handleRemoveContact(c.id)}
              className="p-2 rounded-full"
            >
              <Ionicons name="trash-outline" size={16} color="#FB7185" />
            </NeuButton>
          </NeuCard>
        ))}
      </View>

      {/* Add Contact Form */}
      <NeuCard variant="debossed" className="p-4 mb-6 gap-2.5">
        <Text className="text-xs font-semibold text-slate-400">
          Add Trusted Contact (Use sample data for demo)
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Name (e.g. Mom)"
          placeholderTextColor="#64748B"
          className="bg-[#14171D] text-slate-100 px-3.5 py-2.5 rounded-xl text-sm border border-slate-800"
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="Phone (e.g. 09-790-000-111)"
          placeholderTextColor="#64748B"
          keyboardType="phone-pad"
          className="bg-[#14171D] text-slate-100 px-3.5 py-2.5 rounded-xl text-sm border border-slate-800"
        />
        <View className="flex-row gap-2.5 mt-1">
          <NeuButton
            onPress={handleAddContact}
            className="flex-1 py-2.5 items-center"
          >
            <Text className="text-emerald-400 font-semibold text-sm">
              + Add Contact
            </Text>
          </NeuButton>
          <NeuButton
            onPress={handleOpenPhoneContacts}
            className="flex-1 py-2.5 flex-row items-center justify-center gap-1.5"
          >
            <Ionicons name="book-outline" size={15} color="#38BDF8" />
            <Text className="text-sky-400 font-semibold text-xs">
              From Contacts
            </Text>
          </NeuButton>
        </View>
      </NeuCard>

      {/* Security PINs */}
      <Text className="text-sm font-semibold text-slate-300 mb-2.5">
        Security PINs
      </Text>
      <NeuCard variant="raised" className="p-4 gap-3">
        <View>
          <Text className="text-xs text-slate-400 mb-1.5">
            Safe PIN (Cancels Alarm)
          </Text>
          <TextInput
            value={safePin}
            onChangeText={setSafePin}
            maxLength={4}
            keyboardType="number-pad"
            secureTextEntry
            className="bg-[#171A21] text-slate-100 px-3.5 py-2.5 rounded-xl text-sm border border-slate-800 tracking-widest"
          />
        </View>

        <View>
          <Text className="text-xs text-amber-400/90 mb-1.5">
            Secret Duress PIN (Fake Cancel + Silent SOS)
          </Text>
          <TextInput
            value={duressPin}
            onChangeText={setDuressPin}
            maxLength={4}
            keyboardType="number-pad"
            secureTextEntry
            className="bg-[#171A21] text-slate-100 px-3.5 py-2.5 rounded-xl text-sm border border-slate-800 tracking-widest"
          />
        </View>

        <NeuButton onPress={handleSavePins} className="py-3 items-center mt-1">
          <Text className="text-slate-100 font-semibold text-sm">
            Save Security PINs
          </Text>
        </NeuButton>
      </NeuCard>

      {/* Phone Contact Picker Modal */}
      <Modal visible={pickerVisible} animationType="slide" transparent={false}>
        <View className="flex-1 bg-[#1E222A] px-6 pt-14 pb-6">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-slate-100">
              Select Contact
            </Text>
            <NeuButton
              onPress={() => setPickerVisible(false)}
              className="px-3.5 py-1.5 rounded-full"
            >
              <Text className="text-xs text-slate-300 font-semibold">Close</Text>
            </NeuButton>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
          >
            {phoneContacts.map((item) => (
              <NeuButton
                key={item.id}
                onPress={() => handleSelectPhoneContact(item)}
                className="px-4 py-3 flex-row items-center justify-between"
              >
                <View>
                  <Text className="text-slate-100 font-semibold text-sm">
                    {item.name}
                  </Text>
                  <Text className="text-slate-400 text-xs">{item.phone}</Text>
                </View>
                <Ionicons name="add-circle-outline" size={20} color="#34D399" />
              </NeuButton>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}
