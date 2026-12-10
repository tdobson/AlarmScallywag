import { NativeModule, requireNativeModule } from 'expo';

import type { EvilAlarmNativeModuleEvents } from './EvilAlarmNative.types';

declare class EvilAlarmNativeModule extends NativeModule<EvilAlarmNativeModuleEvents> {
  hello(): string;
  setValueAsync(value: string): Promise<void>;
}

export default requireNativeModule<EvilAlarmNativeModule>('EvilAlarmNative');
