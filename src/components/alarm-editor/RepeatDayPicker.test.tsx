/**
 * @fileoverview The repeat days: the week in the locale's order, the summary, and toggling a day.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { renderInPaper } from '@/components/alarm-time/test-utils';
import type { Weekday } from '@/types/alarm.types';
import { dayTargetSize, RepeatDayPicker } from './RepeatDayPicker';

function renderPicker(days: Weekday[], firstDay: Weekday = 1) {
  const onChange = jest.fn();
  renderInPaper(<RepeatDayPicker days={days} firstDay={firstDay} onChange={onChange} />);
  return onChange;
}

describe('RepeatDayPicker', () => {
  it('sums up the days chosen', () => {
    renderPicker([1, 2, 3, 4, 5]);
    expect(screen.getByText('Repeat')).toBeOnTheScreen();
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Weekdays');
  });

  it('says Once when no day is chosen', () => {
    renderPicker([]);
    expect(screen.getByTestId('repeat-summary')).toHaveTextContent('Once');
  });

  it('lays out the week from the first day of the locale', () => {
    renderPicker([], 0);
    const names = screen.getAllByRole('checkbox').map((day) => day.props.accessibilityLabel);
    expect(names[0]).toBe('Sunday');
    expect(names[6]).toBe('Saturday');
  });

  it('marks the chosen days and switches a day over when pressed', () => {
    const onChange = renderPicker([1, 5]);
    expect(screen.getByLabelText('Monday')).toBeChecked();
    expect(screen.getByLabelText('Tuesday')).not.toBeChecked();

    fireEvent.press(screen.getByLabelText('Wednesday'));
    expect(onChange).toHaveBeenLastCalledWith([1, 3, 5]);
    fireEvent.press(screen.getByLabelText('Friday'));
    expect(onChange).toHaveBeenLastCalledWith([1]);
  });
});

describe('dayTargetSize', () => {
  it('is 44 px where seven fit, and smaller on a narrow screen so they stay on one line', () => {
    expect(dayTargetSize(null)).toBe(44);
    expect(dayTargetSize(380)).toBe(44);
    expect(dayTargetSize(288)).toBe(41);
    expect(7 * dayTargetSize(288)).toBeLessThanOrEqual(288);
  });
});
