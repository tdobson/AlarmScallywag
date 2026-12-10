/**
 * @fileoverview App root. Until the navigation shell lands this only hosts the dev previews:
 * on web, ?preview=wakedo or ?preview=blubbels shows that component set.
 */
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, Text, View } from 'react-native';
import BlubbelsPreview from './src/dev/BlubbelsPreview';
import WakedoPreview from './src/dev/WakedoPreview';

function previewName(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get('preview');
}

export default function App() {
  const preview = previewName();
  if (preview === 'wakedo') {
    return <WakedoPreview />;
  }
  if (preview === 'blubbels') {
    return <BlubbelsPreview />;
  }
  return (
    <View style={styles.container}>
      <Text style={styles.text}>EvilAlarm</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#141518',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: '#dddddd', fontSize: 32 },
});
