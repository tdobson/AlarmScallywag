/**
 * @fileoverview Global Jest setup: in-memory AsyncStorage so storage code runs in tests.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
