/**
 * @fileoverview A line of supporting text in a list section, under its subheader or its rows, in
 * the quieter colour and lined up with the subheader.
 */
import { StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

export interface SectionNoteProps {
  text: string;
  testID?: string;
}

export function SectionNote({ text, testID }: SectionNoteProps) {
  const { colors } = useTheme();
  return (
    <Text
      variant="bodyMedium"
      style={[styles.note, { color: colors.onSurfaceVariant }]}
      testID={testID}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 16, paddingBottom: 8 },
});
