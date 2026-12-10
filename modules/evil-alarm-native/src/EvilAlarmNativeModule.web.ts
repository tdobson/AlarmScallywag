import { NativeModule, registerWebModule } from 'expo';

import type { EvilAlarmNativeModuleEvents } from './EvilAlarmNative.types';

// EvilAlarmNativeModule is not available on the web platform.
class EvilAlarmNativeModule extends NativeModule<EvilAlarmNativeModuleEvents> {}

export default registerWebModule(EvilAlarmNativeModule, 'EvilAlarmNativeModule');
