/**
 * @fileoverview The icons at the sides of a Paper List.Item, with the colour and margins List.Item
 * hands them.
 */
import type { StyleProp, ViewStyle } from 'react-native';
import { List } from 'react-native-paper';

/** What List.Item hands its left and right sides (the right gets no style on some versions). */
export interface ListSideProps {
  color: string;
  style?: StyleProp<ViewStyle>;
}

/** A List.Item side icon (a Material Community Icons name). */
export function listIcon(icon: string) {
  return ({ color, style }: ListSideProps) => <List.Icon color={color} style={style} icon={icon} />;
}

/** The chevron of a row that opens another screen. */
export const chevronIcon = listIcon('chevron-right');
