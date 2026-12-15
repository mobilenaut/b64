import { StatusBar, StyleSheet, Text, View } from 'react-native';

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
    backgroundColor: '#F6F2E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: '#1E1C18',
  },
});

export default App;
