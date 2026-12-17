import "./global.css";
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import FakeHomeScreen from './src/screens/fakehome';

export default function App() {
  return (
    <SafeAreaProvider>
      <FakeHomeScreen />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
