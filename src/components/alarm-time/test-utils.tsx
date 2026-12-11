/**
 * @fileoverview Renders the alarm time components inside Paper (dark theme, no icon font) and safe
 * areas, as the app does.
 */
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme } from '@/constants/theme';

const METRICS = {
  frame: { x: 0, y: 0, width: 412, height: 915 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

export function renderInPaper(element: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme} settings={{ icon: () => null }}>
        {element}
      </PaperProvider>
    </SafeAreaProvider>,
  );
}
