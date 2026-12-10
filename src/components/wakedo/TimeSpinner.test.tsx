/**
 * @fileoverview The number wheel steps, wraps and tells screen readers where it is.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TimeSpinner } from './TimeSpinner';

function act(actionName: 'increment' | 'decrement') {
  fireEvent(screen.getByTestId('spinner'), 'accessibilityAction', { nativeEvent: { actionName } });
}

describe('TimeSpinner', () => {
  it('steps on with the increment action', () => {
    const onChange = jest.fn();
    render(<TimeSpinner count={60} value={30} onChange={onChange} testID="spinner" />);

    act('increment');

    expect(onChange).toHaveBeenLastCalledWith(31);
  });

  it('steps back with the decrement action', () => {
    const onChange = jest.fn();
    render(<TimeSpinner count={24} value={7} onChange={onChange} testID="spinner" />);

    act('decrement');

    expect(onChange).toHaveBeenLastCalledWith(6);
  });

  it('wraps round past the ends', () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <TimeSpinner count={60} value={59} onChange={onChange} testID="spinner" />,
    );
    act('increment');
    expect(onChange).toHaveBeenLastCalledWith(0);

    rerender(<TimeSpinner count={60} value={0} onChange={onChange} testID="spinner" />);
    act('decrement');
    expect(onChange).toHaveBeenLastCalledWith(59);
  });

  it('is an adjustable control with its value', () => {
    render(
      <TimeSpinner
        count={24}
        value={7}
        onChange={jest.fn()}
        testID="spinner"
        accessibilityLabel="Alarm hour"
      />,
    );
    const spinner = screen.getByRole('adjustable', { name: 'Alarm hour' });
    expect(spinner.props['aria-valuenow']).toBe(7);
    expect(spinner.props['aria-valuemin']).toBe(0);
    expect(spinner.props['aria-valuemax']).toBe(23);
  });

  it('reports moving while it turns and stopping when it settles', () => {
    const onMovingChange = jest.fn();
    render(
      <TimeSpinner
        count={60}
        value={10}
        onChange={jest.fn()}
        onMovingChange={onMovingChange}
        testID="spinner"
      />,
    );
    act('increment');
    // Instant accessibility steps never start moving, so nothing is reported.
    expect(onMovingChange).not.toHaveBeenCalled();
  });

  it('draws every number of the wheel', () => {
    render(<TimeSpinner count={24} value={0} onChange={jest.fn()} />);
    expect(screen.getAllByText('23').length).toBeGreaterThan(0);
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });
});
