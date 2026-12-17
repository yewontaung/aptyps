import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type HomeScreenProps = {
  isProtectionOn?: boolean;
  onToggleProtection?: (val: boolean) => void;
  onBackToCalculator?: () => void;
  onSimulateMotion?: () => void;
  onSimulateVoice?: () => void;
  onManualSos?: () => void;
  onSelectTab?: (tab: 'guard' | 'contacts' | 'logs') => void;
};

const colors = {
  burgundy: '#741116',
  maroon: '#4F1115',
  red: '#941B25',
  cream: '#F6F0E4',
  paper: '#FFFCF8',
  border: '#EDE4D9',
  muted: '#8C7772',
  green: '#2E7D59',
  paleGreen: '#E8F3EC',
  white: '#FFFFFF',
};

const tabs = [
  { label: 'Home', key: 'guard' as const, icon: 'home-outline' as const },
  { label: 'Emergency contacts', key: 'contacts' as const, icon: 'call-outline' as const },
  { label: 'Logs', key: 'logs' as const, icon: 'list-outline' as const },
];

export default function HomeScreen({
  isProtectionOn = true,
  onToggleProtection,
  onBackToCalculator,
  onSimulateMotion,
  onSimulateVoice,
  onManualSos,
  onSelectTab,
}: HomeScreenProps) {
  const [localProtection, setLocalProtection] = useState(isProtectionOn);
  const [activeTab, setActiveTab] = useState('Home');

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
    Alert.alert('Calculator', 'The calculator screen is not connected yet.');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <View style={styles.brandLockup}>
              <View style={styles.brandIcon}>
                <Ionicons name="shield-checkmark" size={19} color={colors.white} />
              </View>
              <Text style={styles.brandName}>SafeHer</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={styles.notificationButton}
              onPress={() => showActionAlert('Notifications', 'You are all caught up.')}
            >
              <Ionicons name="notifications-outline" size={21} color={colors.maroon} />
              <View style={styles.notificationDot} />
            </TouchableOpacity>
          </View>

          <Text style={styles.eyebrow}>YOUR SAFETY DASHBOARD</Text>
          <Text style={styles.heading}>A little more{'\n'}peace of mind.</Text>
          <Text style={styles.subtitle}>Your safety tools are ready when you need them.</Text>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.backButton}
            onPress={handleBackToCalculator}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-back" size={17} color={colors.burgundy} />
            <Text style={styles.backButtonText}>Back to calculator</Text>
          </TouchableOpacity>

          <View style={styles.alertSetting}>
            <View style={styles.alertSettingText}>
              <View style={styles.alertIcon}>
                <Ionicons
                  name={protectionEnabled ? 'shield-checkmark' : 'shield-outline'}
                  size={17}
                  color={colors.burgundy}
                />
              </View>
              <View style={styles.alertLabels}>
                <Text style={styles.alertTitle}>
                  Protection: {protectionEnabled ? 'ON' : 'OFF'}
                </Text>
                <Text style={styles.alertDescription}>
                  ဖွင့်ထားလျှင် Motion Sensor နှင့် Voice Distress AI တို့ဖြင့် အန္တရာယ်ကို စောင့်ကြည့်ပေးနေပါမည်။
                </Text>
              </View>
            </View>
            <Switch
              accessibilityLabel="Protection ON/OFF"
              value={protectionEnabled}
              onValueChange={handleToggleProtection}
              style={styles.alertSwitch}
              trackColor={{ false: '#DED5CA', true: colors.burgundy }}
              thumbColor={colors.white}
              ios_backgroundColor="#DED5CA"
            />
          </View>

          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Safety tools</Text>
            <View style={styles.readyIndicator}>
              <View
                style={[
                  styles.readyDot,
                  !protectionEnabled && { backgroundColor: colors.muted },
                ]}
              />
              <Text style={styles.readyText}>
                {protectionEnabled ? '2 active' : 'Standby'}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardIcon, styles.motionIcon]}>
                <Ionicons name="pulse" size={21} color={colors.burgundy} />
              </View>
              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle}>Motion & Shake Guard</Text>
                <Text style={styles.cardSubtitle}>Threshold: 2.5G abnormal force</Text>
              </View>
              <View style={styles.armedBadge}>
                <Text style={styles.armedText}>
                  {protectionEnabled ? 'ARMED' : 'PAUSED'}
                </Text>
              </View>
            </View>

           

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.primaryCardButton}
              onPress={() => {
                if (onSimulateMotion) {
                  onSimulateMotion();
                } else {
                  showActionAlert(
                    'Shake simulation',
                    'Abnormal motion was detected in this demo. No emergency contacts were notified.',
                  );
                }
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="flash" size={17} color={colors.cream} />
              <Text style={styles.primaryCardButtonText}>Simulate Shake / Abnormal Motion</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={[styles.cardIcon, styles.voiceIcon]}>
                <Ionicons name="mic" size={20} color={colors.burgundy} />
              </View>
              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle}>Secret Voice Listener</Text>
                <Text style={styles.cardSubtitle}>
                  Trigger: <Text style={styles.triggerPhrase}>"help me now"</Text>
                </Text>
              </View>
              <View style={styles.soundBars} accessibilityLabel="Listening">
                <View style={[styles.soundBar, styles.soundBarShort]} />
                <View style={[styles.soundBar, styles.soundBarTall]} />
                <View style={[styles.soundBar, styles.soundBarMedium]} />
              </View>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.secondaryCardButton}
              onPress={() => {
                if (onSimulateVoice) {
                  onSimulateVoice();
                } else {
                  showActionAlert(
                    'Voice simulation',
                    'Secret keyword detected in this demo. No safety alert was sent.',
                  );
                }
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="chatbubble-ellipses" size={16} color={colors.burgundy} />
              <Text style={styles.secondaryCardButtonText}>
                Simulate Secret Keyword ("help me now")
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.sosButton}
            onPress={() => {
              if (onManualSos) {
                onManualSos();
              } else {
                Alert.alert(
                  'Emergency SOS',
                  'This is a demo. No emergency contacts have been notified.',
                );
              }
            }}
            activeOpacity={0.85}
          >
            <Ionicons name="radio-outline" size={19} color={colors.white} />
            <Text style={styles.sosButtonText}>IMMEDIATE EMERGENCY SOS</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.footerNote}>In an emergency, call your local emergency number.</Text>
        </ScrollView>

        <View style={styles.tabBar}>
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
                style={styles.tabItem}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.burgundy : colors.muted}
                />
                <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 22,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 23,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.burgundy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    color: colors.maroon,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.red,
    borderWidth: 1,
    borderColor: colors.cream,
  },
  eyebrow: {
    color: colors.burgundy,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  heading: {
    color: colors.maroon,
    fontSize: 31,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 17,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 13,
    height: 37,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    marginBottom: 15,
  },
  backButtonText: {
    color: colors.burgundy,
    fontSize: 12,
    fontWeight: '700',
  },
  alertSetting: {
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: colors.cream,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 23,
  },
  alertSettingText: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  alertIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  alertLabels: {
    flex: 1,
  },
  alertTitle: {
    color: colors.maroon,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 3,
  },
  alertDescription: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  alertSwitch: {
    transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }],
    marginLeft: 8,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  sectionTitle: {
    color: colors.maroon,
    fontSize: 17,
    fontWeight: '800',
  },
  readyIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  readyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  readyText: {
    color: colors.green,
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    borderRadius: 20,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  motionIcon: {
    backgroundColor: '#F1E2DD',
  },
  voiceIcon: {
    backgroundColor: '#EEE8F2',
  },
  cardHeading: {
    flex: 1,
  },
  cardTitle: {
    color: colors.maroon,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  cardSubtitle: {
    color: colors.muted,
    fontSize: 10,
  },
  armedBadge: {
    backgroundColor: colors.paleGreen,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    marginLeft: 5,
  },
  armedText: {
    color: colors.green,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  sensorPanel: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  sensorLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 9,
  },
  sensorLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '600',
  },
  sensorValue: {
    color: colors.green,
    fontSize: 10,
    fontWeight: '800',
  },
  meterTrack: {
    height: 7,
    borderRadius: 5,
    backgroundColor: '#EFEAE3',
    overflow: 'hidden',
  },
  meterFill: {
    height: '100%',
    width: '27%',
    borderRadius: 5,
    backgroundColor: colors.green,
  },
  primaryCardButton: {
    minHeight: 43,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: colors.red,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryCardButtonText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '800',
  },
  triggerPhrase: {
    color: colors.red,
    fontWeight: '700',
  },
  soundBars: {
    height: 21,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 8,
    marginRight: 3,
  },
  soundBar: {
    width: 4,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  soundBarShort: {
    height: 9,
  },
  soundBarTall: {
    height: 17,
  },
  soundBarMedium: {
    height: 12,
  },
  secondaryCardButton: {
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cream,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryCardButtonText: {
    color: colors.maroon,
    fontSize: 10,
    fontWeight: '700',
  },
  sosButton: {
    minHeight: 51,
    borderRadius: 16,
    backgroundColor: colors.burgundy,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sosButtonText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  footerNote: {
    color: colors.muted,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 10,
  },
  tabBar: {
    minHeight: 64,
    backgroundColor: colors.cream,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 4,
  },
  tabItem: {
    minWidth: 64,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 7,
  },
  tabLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '600',
  },
  activeTabLabel: {
    color: colors.burgundy,
    fontWeight: '800',
  },
});
