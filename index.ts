import { AppRegistry, Platform } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';
import { runHeadlessSosTask } from './src/services/headlessSosTask';

if (
  Platform.OS === 'android' &&
  typeof AppRegistry?.registerHeadlessTask === 'function'
) {
  AppRegistry.registerHeadlessTask(
    'EchoGuardHeadlessSos',
    () => runHeadlessSosTask
  );
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
