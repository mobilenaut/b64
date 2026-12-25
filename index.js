/**
 * @format
 */

import { AppRegistry, Platform } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { registerNativeFileAdapters } from './src/shared/services/nativeFileAdapters';
import { registerWebFileAdapters } from './src/shared/services/webFileAdapters';

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  registerWebFileAdapters();
} else if (Platform.OS !== 'web') {
  registerNativeFileAdapters();
}

AppRegistry.registerComponent(appName, () => App);

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const rootTag =
    document.getElementById('root') ?? document.getElementById('main');
  if (rootTag) {
    AppRegistry.runApplication(appName, { rootTag });
  }
}
