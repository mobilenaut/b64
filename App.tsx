import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { paperTheme } from './src/shared/theme/paperTheme';

const App = () => (
  <View style={styles.container}>
    <StatusBar barStyle="dark-content" />
    <Text style={styles.title}>Base64</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: '100%',
    backgroundColor: paperTheme.colors.paperBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: paperTheme.colors.inkPrimary,
  },
});

export default App;
