/**
 * @fileoverview The alarm switch toggles and reports its state to screen readers.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AlarmSwitch } from './AlarmSwitch';
import { clampKnobX, knobRestX, knobSettlesOn } from './useSwitchKnob';

describe('AlarmSwitch', () => {
  it('turns on when tapped while off', () => {
    const onValueChange = jest.fn();
    render(<AlarmSwitch value={false} onValueChange={onValueChange} />);

    fireEvent.press(screen.getByTestId('alarm-switch'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('turns off when tapped while on', () => {
    const onValueChange = jest.fn();
    render(<AlarmSwitch value onValueChange={onValueChange} />);

    fireEvent.press(screen.getByRole('switch'));

    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('exposes the checked state', () => {
    const { rerender } = render(<AlarmSwitch value={false} onValueChange={jest.fn()} />);
    expect(screen.getByRole('switch', { checked: false })).toBeTruthy();

    rerender(<AlarmSwitch value onValueChange={jest.fn()} />);
    expect(screen.getByRole('switch', { checked: true })).toBeTruthy();
  });

  it('shows the original labels', () => {
    render(<AlarmSwitch value={false} onValueChange={jest.fn()} />);
    expect(screen.getByText('Alarm:', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('OFF')).toBeTruthy();
    expect(screen.getByText('ON')).toBeTruthy();
  });
});

describe('switch knob', () => {
  it('rests left when on and right when off, as in Switch.qml', () => {
    expect(knobRestX(true)).toBe(1);
    expect(knobRestX(false)).toBe(118);
  });

  it('keeps the knob on the track', () => {
    expect(clampKnobX(-40)).toBe(1);
    expect(clampKnobX(400)).toBe(118);
  });

  it('rolls to the nearer end', () => {
    expect(knobSettlesOn(20)).toBe(true);
    expect(knobSettlesOn(100)).toBe(false);
  });
});
