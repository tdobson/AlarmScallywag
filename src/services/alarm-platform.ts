/**
 * @fileoverview AlarmPlatform for iOS and tests (Metro picks alarm-platform.android.ts and
 * alarm-platform.web.ts on those platforms). In-app timers and vibration only; see
 * alarm-platform-fallback.ts.
 */
import type { AlarmPlatform } from '@/types/platform.types';

import { createDefaultFallbackPlatform } from './alarm-platform-fallback';

let instance: AlarmPlatform | null = null;

/** The app-wide AlarmPlatform (created on first use). */
export function getAlarmPlatform(): AlarmPlatform {
  instance ??= createDefaultFallbackPlatform();
  return instance;
}
