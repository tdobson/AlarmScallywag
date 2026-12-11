/**
 * @fileoverview One alarm card: what it shows, what it reads out, and its tap, long press and
 * switch.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { renderInPaper } from '@/components/alarm-time/test-utils';
import { paperTheme } from '@/constants/theme';
import { alarmWith } from '@/core/alarm/test-utils';
import type { Alarm } from '@/types/alarm.types';
import { AlarmCard } from './AlarmCard';
import type { ListFormat } from './list-text';

// Thursday 10 December 2026, 21:54.
const NOW = new Date(2026, 11, 10, 21, 54).getTime();
const UK: ListFormat = { uses24Hour: true, firstDay: 1 };

function renderCard(alarm: Alarm, format: ListFormat = UK) {
  const handlers = { onEdit: jest.fn(), onDelete: jest.fn(), onToggle: jest.fn() };
  renderInPaper(<AlarmCard alarm={alarm} now={NOW} format={format} {...handlers} />);
  return handlers;
}

describe('AlarmCard', () => {
  it('shows the time, the label, the day and the type of a one-shot alarm', () => {
    renderCard(
      alarmWith({ id: 'x', label: 'Train', triggerAt: new Date(2026, 11, 11, 7).getTime() }),
    );
    expect(screen.getByText('07:00')).toBeOnTheScreen();
    expect(screen.getByText('Train')).toBeOnTheScreen();
    expect(screen.getByText('Tomorrow')).toBeOnTheScreen();
    expect(screen.getByText('Bubble game')).toBeOnTheScreen();
    expect(screen.getByLabelText('07:00, Train, Tomorrow, Bubble game')).toBeOnTheScreen();
  });

  it('draws the week with the chosen days in the accent colour while the alarm is on', () => {
    renderCard(alarmWith({ id: 'x', repeatDays: [0, 6], module: 'movement' }));
    const days = screen.getByTestId('alarm-card-x-days', { includeHiddenElements: true });
    expect(days).toHaveTextContent('MTWTFSS');
    const sunday = screen.getAllByText('S', { includeHiddenElements: true }).at(-1);
    expect(sunday).toHaveStyle({ color: paperTheme.colors.primary, fontWeight: 'bold' });
    expect(screen.getByText('M', { includeHiddenElements: true })).toHaveStyle({
      color: paperTheme.colors.outline,
    });
    expect(screen.getByLabelText('07:00, Weekends, Movement')).toBeOnTheScreen();
  });

  it('dims the time while the alarm is off', () => {
    renderCard(alarmWith({ id: 'x', enabled: false }));
    expect(screen.getByTestId('alarm-card-x-time')).toHaveStyle({
      color: paperTheme.colors.onSurfaceVariant,
    });
    expect(screen.getByRole('switch', { name: '07:00 alarm' })).not.toBeChecked();
  });

  it('writes a 12 hour time with AM or PM', () => {
    renderCard(alarmWith({ time: { hours: 19, minutes: 5 } }), { uses24Hour: false, firstDay: 0 });
    expect(screen.getByText('7:05')).toBeOnTheScreen();
    expect(screen.getByText('PM')).toBeOnTheScreen();
  });

  it('opens on a tap, offers to delete on a long press, and switches with its switch', () => {
    const handlers = renderCard(alarmWith({ id: 'x' }));
    fireEvent.press(screen.getByTestId('alarm-card-x-open'));
    expect(handlers.onEdit).toHaveBeenCalledWith('x');
    fireEvent(screen.getByTestId('alarm-card-x-open'), 'longPress');
    expect(handlers.onDelete).toHaveBeenCalledWith('x');
    fireEvent.press(screen.getByRole('switch', { name: '07:00 alarm' }));
    expect(handlers.onToggle).toHaveBeenCalledWith('x', false);
  });

  it('offers Delete to screen readers as an action', () => {
    const handlers = renderCard(alarmWith({ id: 'x' }));
    fireEvent(screen.getByTestId('alarm-card-x-open'), 'accessibilityAction', {
      nativeEvent: { actionName: 'delete' },
    });
    expect(handlers.onDelete).toHaveBeenCalledWith('x');
  });
});
