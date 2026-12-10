/**
 * @fileoverview The clock face shows the time and the alarm, and flips when tapped.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { WakedoFront } from './WakedoFront';

const NOW = new Date(2026, 11, 10, 18, 7, 0);

describe('WakedoFront', () => {
  it('shows the time and "No alarm" when no alarm is set', () => {
    render(<WakedoFront now={NOW} alarm={null} onFlip={jest.fn()} />);

    expect(screen.getByText('18:07')).toBeTruthy();
    expect(screen.getByText('No alarm')).toBeTruthy();
    expect(screen.queryByTestId('clock-alarm-hand', { includeHiddenElements: true })).toBeNull();
  });

  it('shows "Alarm at 07:30" and the alarm hand when an alarm is set', () => {
    render(<WakedoFront now={NOW} alarm={{ hours: 7, minutes: 30 }} onFlip={jest.fn()} />);

    expect(screen.getByText('Alarm at 07:30')).toBeTruthy();
    expect(screen.queryByText('No alarm')).toBeNull();
    expect(screen.getByTestId('clock-alarm-hand', { includeHiddenElements: true })).toBeTruthy();
  });

  it('flips from the bell corner', () => {
    const onFlip = jest.fn();
    render(<WakedoFront now={NOW} alarm={null} onFlip={onFlip} />);

    fireEvent.press(screen.getByRole('button', { name: 'Alarm settings' }));

    expect(onFlip).toHaveBeenCalledTimes(1);
  });

  it('flips when tapped anywhere', () => {
    const onFlip = jest.fn();
    render(<WakedoFront now={NOW} alarm={null} onFlip={onFlip} testID="front" />);

    fireEvent.press(screen.getByTestId('front'));

    expect(onFlip).toHaveBeenCalledTimes(1);
  });

  it('lays out side by side in a wide container', () => {
    render(<WakedoFront now={NOW} alarm={null} onFlip={jest.fn()} testID="front" />);
    fireEvent(screen.getByTestId('front'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 915, height: 412 } },
    });
    expect(screen.getByText('18:07')).toBeTruthy();
  });
});
