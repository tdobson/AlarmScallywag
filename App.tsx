/**
 * @fileoverview App root: safe areas, the Paper theme, the app state, the alarm session and the
 * navigator. On the web, ?preview=wakedo, blubbels or ring shows that component set instead
 * (dev previews, see src/dev).
 */
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from './src/constants/theme';
import BlubbelsPreview from './src/dev/BlubbelsPreview';
import RingPreview from './src/dev/RingPreview';
import WakedoPreview from './src/dev/WakedoPreview';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AlarmSessionProvider } from './src/state/AlarmSessionProvider';
import { AppStateProvider } from './src/state/AppStateProvider';

function previewName(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  return new URLSearchParams(window.location.search).get('preview');
}

export default function App() {
  const preview = previewName();
  if (preview === 'wakedo') {
    return <WakedoPreview />;
  }
  if (preview === 'blubbels') {
    return <BlubbelsPreview />;
  }
  if (preview === 'ring') {
    return <RingPreview />;
  }
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <AppStateProvider>
          <AlarmSessionProvider>
            <RootNavigator />
          </AlarmSessionProvider>
        </AppStateProvider>
        <StatusBar style="light" />
      </PaperProvider>
    </SafeAreaProvider>
  );
}
