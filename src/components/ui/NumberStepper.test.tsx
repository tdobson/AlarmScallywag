/**
 * @fileoverview The number field: buttons, typing, the range, and screen reader actions.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { paperTheme } from '@/constants/theme';
import { NumberStepper } from './NumberStepper';

const RANGE = { min: 1, max: 60, step: 1 };

function setup(value = 10) {
  const onChange = jest.fn();
  render(
    <PaperProvider theme={paperTheme} settings={{ icon: () => null }}>
      <NumberStepper
        value={value}
        range={RANGE}
        onChange={onChange}
        unit="min"
        accessibilityLabel="Snooze time"
        testID="snooze"
      />
    </PaperProvider>,
  );
  return onChange;
}

describe('NumberStepper', () => {
  it('shows the value and its unit', () => {
    setup();
    expect(screen.getByTestId('snooze-input')).toHaveDisplayValue('10');
    expect(screen.getByText('min')).toBeOnTheScreen();
  });

  it('steps up and down with the buttons', () => {
    const onChange = setup();
    fireEvent.press(screen.getByTestId('snooze-plus'));
    expect(onChange).toHaveBeenLastCalledWith(11);
    fireEvent.press(screen.getByTestId('snooze-minus'));
    expect(onChange).toHaveBeenLastCalledWith(9);
  });

  it('cannot go past the ends of the range', () => {
    setup(60);
    expect(screen.getByTestId('snooze-plus')).toBeDisabled();
    expect(screen.getByTestId('snooze-minus')).toBeEnabled();
  });

  it('takes a typed number, clamped into the range', () => {
    const onChange = setup();
    const input = screen.getByTestId('snooze-input');
    fireEvent.changeText(input, '90');
    fireEvent(input, 'endEditing');
    expect(onChange).toHaveBeenLastCalledWith(60);
    expect(input).toHaveDisplayValue('60');
  });

  it('puts the old value back when the text is not a number', () => {
    const onChange = setup();
    const input = screen.getByTestId('snooze-input');
    fireEvent.changeText(input, 'abc');
    fireEvent(input, 'endEditing');
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveDisplayValue('10');
  });

  it('is adjustable for screen readers', () => {
    const onChange = setup();
    const stepper = screen.getByTestId('snooze');
    expect(stepper).toHaveAccessibilityValue({ min: 1, max: 60, now: 10, text: '10 min' });
    fireEvent(stepper, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenLastCalledWith(11);
  });
});
