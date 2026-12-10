/**
 * @fileoverview Setting rows: text, the control, pressing the row, the switch row and radio rows.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { PaperProvider, RadioButton } from 'react-native-paper';
import { paperTheme } from '@/constants/theme';
import { RadioRow } from './RadioRow';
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
    fireEvent(
      screen.getByTestId('vibration-switch', { includeHiddenElements: true }),
      'valueChange',
      true,
    );
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('is one switch with its state, the inner switch hidden from screen readers', () => {
    inPaper(
      <SwitchRow title="Enable vibration" value onValueChange={jest.fn()} testID="vibration" />,
    );

    expect(screen.getAllByRole('switch')).toHaveLength(1);
    const row = screen.getByRole('switch', { checked: true });
    expect(row.props.testID).toBe('vibration');
  });
});

describe('RadioRow', () => {
  it('is one radio with its state, and picks its value on press', () => {
    const onPress = jest.fn();
    inPaper(
      <RadioButton.Group value="a" onValueChange={jest.fn()}>
        <RadioRow value="a" title="First" checked onPress={onPress} testID="first" />
        <RadioRow
          value="b"
          title="Second"
          checked={false}
          onPress={jest.fn()}
          disabled
          testID="second"
        />
      </RadioButton.Group>,
    );

    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByTestId('first')).toBeChecked();
    expect(screen.getByTestId('second')).not.toBeChecked();
    expect(screen.getByTestId('second')).toBeDisabled();
    fireEvent.press(screen.getByTestId('first'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
