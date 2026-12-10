/**
 * @fileoverview Setting rows: text, the control, pressing the row, and the switch row.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { paperTheme } from '@/constants/theme';
import { SettingRow } from './SettingRow';
import { SwitchRow } from './SwitchRow';

function inPaper(element: React.ReactElement) {
  return render(
    <PaperProvider theme={paperTheme} settings={{ icon: () => null }}>
      {element}
    </PaperProvider>,
  );
}

describe('SettingRow', () => {
  it('shows the title, the description and the control', () => {
    inPaper(
      <SettingRow title="Snooze time" description="Minutes">
        <Text>control</Text>
      </SettingRow>,
    );
    expect(screen.getByText('Snooze time')).toBeOnTheScreen();
    expect(screen.getByText('Minutes')).toBeOnTheScreen();
    expect(screen.getByText('control')).toBeOnTheScreen();
  });

  it('is a button only when it has onPress', () => {
    const onPress = jest.fn();
    inPaper(<SettingRow title="Open" onPress={onPress} testID="row" />);
    fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('SwitchRow', () => {
  it('toggles from the row and from the switch', () => {
    const onValueChange = jest.fn();
    inPaper(
      <SwitchRow
        title="Enable vibration"
        value={false}
        onValueChange={onValueChange}
        testID="vibration"
      />,
    );
    fireEvent.press(screen.getByTestId('vibration'));
    expect(onValueChange).toHaveBeenLastCalledWith(true);
    fireEvent(screen.getByTestId('vibration-switch'), 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });
});
