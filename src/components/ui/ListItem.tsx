/**
 * @fileoverview Paper's List.Item as the settings screens use it: titles of up to two lines and
 * descriptions of up to four (Paper cuts them at one and two), and the whole row faded while it is
 * disabled, as Material asks (Paper leaves the text as it is).
 */
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { List } from 'react-native-paper';

export type ListItemProps = ComponentProps<typeof List.Item>;

export function ListItem({ disabled = false, style, ...props }: ListItemProps) {
  return (
    <List.Item
      titleNumberOfLines={2}
      descriptionNumberOfLines={4}
      {...props}
      disabled={disabled}
      style={[disabled ? styles.disabled : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.38 },
});
