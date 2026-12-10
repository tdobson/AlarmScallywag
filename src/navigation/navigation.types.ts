/**
 * @fileoverview The screens of the root stack and their params. While an alarm session exists the
 * stack holds only 'Ring'; otherwise every other screen, starting at 'Home'.
 */
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Home: undefined;
  AlarmType: undefined;
  Settings: undefined;
  History: undefined;
  About: undefined;
  Play: undefined;
  Plop: undefined;
  Ring: undefined;
};

export type RootScreenName = keyof RootStackParamList;

export type RootScreenProps<Name extends RootScreenName> = NativeStackScreenProps<
  RootStackParamList,
  Name
>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
