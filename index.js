/**
 * @format
 */

import { AppRegistry, Platform } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { registerWebFileAdapters } from './src/shared/services/webFileAdapters';

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  registerWebFileAdapters();
}

AppRegistry.registerComponent(appName, () => App);

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const rootTag =
    document.getElementById('root') ?? document.getElementById('main');
  if (rootTag) {
    AppRegistry.runApplication(appName, { rootTag });
  }
}