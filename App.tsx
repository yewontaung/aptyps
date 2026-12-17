import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-slate-950 items-center justify-center px-6">
        <Text className="text-2xl font-bold text-white mb-2">
          SafeHer AI
        </Text>
        <Text className="text-slate-400 text-center">
          Expo + NativeWind setup is ready!
        </Text>
        <StatusBar style="light" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
