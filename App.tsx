import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Flip7Cards</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#123B4A', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFF6DC', fontSize: 36, fontWeight: '800' },
});
