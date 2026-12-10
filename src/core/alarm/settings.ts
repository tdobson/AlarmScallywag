/**
 * @fileoverview Settings validation and the persisted-data sanitiser.
 * STUB: signatures are the contract.
 */
import type { AlarmModuleId, AlarmSettings } from '@/types/alarm.types';
import type { AppData } from '@/types/app.types';

export interface ModuleInfo {
  id: AlarmModuleId;
  name: string;
  description: string;
}

/** Names and descriptions, from legacy/maemo/README.rst. */
export const MODULES: readonly ModuleInfo[] = [];

/** Fill missing fields with defaults and clamp numbers into SETTING_RANGES. Never throws. */
export function sanitizeSettings(_input: unknown): AlarmSettings {
  throw new Error('not implemented');
}

/** Validate a stored AppData blob (any shape, any version). Falls back to defaults. Never throws. */
export function sanitizeAppData(_input: unknown): AppData {
  throw new Error('not implemented');
}

export function defaultAppData(): AppData {
  throw new Error('not implemented');
}
