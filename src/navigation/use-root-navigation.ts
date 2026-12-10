/**
 * @fileoverview Typed navigation for the screens of the root stack.
 */
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from './navigation.types';

export type RootNavigation = NativeStackNavigationProp<RootStackParamList>;

export function useRootNavigation(): RootNavigation {
  return useNavigation<RootNavigation>();
}
