/**
 * @fileoverview STUB, replaced by the ring track: the screen shown while the alarm rings.
 */
import { StyleSheet, Text, View } from 'react-native';

export default function RingScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Alarm</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { color: '#dddddd', fontSize: 32 },
});
