/**
 * @fileoverview The Material list rows of the settings screens: the switch row, the radio row,
 * and the number row with its dialog (typing, the range, plus and minus, Cancel and OK).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { paperTheme } from '@/constants/theme';
import { NumberListItem, type NumberSetting } from './NumberListItem';
import { RadioListItem } from './RadioListItem';
import { SwitchListItem } from './SwitchListItem';

function inPaper(element: React.ReactElement) {
  return render(
    <PaperProvider theme={paperTheme} settings={{ icon: () => null }}>
      {element}
    </PaperProvider>,
  );
}

describe('SwitchListItem', () => {
  it('toggles from the row and from the switch', () => {
    const onValueChange = jest.fn();
    inPaper(
      <SwitchListItem
        title="Vibration"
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

  it('is one switch with its state and name, the inner switch hidden from screen readers', () => {
    inPaper(
      <SwitchListItem
        title="Vibration"
        description="Vibrates while it rings"
        value
        onValueChange={jest.fn()}
        testID="vibration"
      />,
    );
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    const row = screen.getByRole('switch', { checked: true, name: /Vibration/ });
    expect(row.props.testID).toBe('vibration');
    expect(screen.getByText('Vibrates while it rings')).toBeOnTheScreen();
  });

  it('does nothing while disabled', () => {
    const onValueChange = jest.fn();
    inPaper(
      <SwitchListItem title="Plop" value onValueChange={onValueChange} disabled testID="plop" />,
    );
    expect(screen.getByTestId('plop')).toBeDisabled();
    fireEvent.press(screen.getByTestId('plop'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('RadioListItem', () => {
  it('is one radio with its state, and picks its value on press', () => {
    const onPress = jest.fn();
    inPaper(
      <>
        <RadioListItem title="First" checked onPress={onPress} testID="first" />
        <RadioListItem
          title="Second"
          description="Not here"
          checked={false}
          onPress={jest.fn()}
          disabled
          testID="second"
        />
      </>,
    );
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByTestId('first')).toBeChecked();
    expect(screen.getByTestId('second')).not.toBeChecked();
    expect(screen.getByTestId('second')).toBeDisabled();
    expect(screen.getByText('Not here')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('first'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

const SNOOZE: NumberSetting = {
  title: 'Snooze time',
  help: 'How long Snooze waits.',
  fieldLabel: 'Minutes',
  range: { min: 1, max: 60, step: 1 },
  format: (value) => `${value} min`,
};

function setupNumber(value = 10) {
  const onChange = jest.fn();
  inPaper(<NumberListItem setting={SNOOZE} value={value} onChange={onChange} testID="snooze" />);
  return onChange;
}

async function openDialog() {
  fireEvent.press(screen.getByTestId('snooze'));
  return screen.findByTestId('snooze-dialog-input');
}

describe('NumberListItem', () => {
  it('shows the setting and its value on a button row', () => {
    setupNumber();
    expect(screen.getByRole('button', { name: /Snooze time/ })).toBeOnTheScreen();
    expect(screen.getByText('10 min')).toBeOnTheScreen();
    expect(screen.queryByTestId('snooze-dialog')).toBeNull();
  });

  it('opens a dialog with the help, the value and the range', async () => {
    setupNumber();
    const input = await openDialog();
    expect(screen.getByText('How long Snooze waits.')).toBeOnTheScreen();
    expect(input).toHaveDisplayValue('10');
    expect(screen.getByTestId('snooze-dialog-hint')).toHaveTextContent('From 1 to 60');
  });

  it('saves a typed number with OK', async () => {
    const onChange = setupNumber();
    fireEvent.changeText(await openDialog(), '25');
    fireEvent.press(screen.getByTestId('snooze-dialog-ok'));
    expect(onChange).toHaveBeenCalledWith(25);
  });

  it('steps with plus and minus, and stops at the ends of the range', async () => {
    const onChange = setupNumber(59);
    const input = await openDialog();
    fireEvent.press(screen.getByTestId('snooze-dialog-plus'));
    expect(input).toHaveDisplayValue('60');
    expect(screen.getByTestId('snooze-dialog-plus')).toBeDisabled();
    fireEvent.press(screen.getByTestId('snooze-dialog-minus'));
    fireEvent.press(screen.getByTestId('snooze-dialog-minus'));
    expect(input).toHaveDisplayValue('58');
    fireEvent.press(screen.getByTestId('snooze-dialog-ok'));
    expect(onChange).toHaveBeenCalledWith(58);
  });

  it('says what to type, and will not save, when the number is out of range', async () => {
    const onChange = setupNumber();
    fireEvent.changeText(await openDialog(), '90');
    expect(screen.getByTestId('snooze-dialog-hint')).toHaveTextContent(
      'Enter a whole number from 1 to 60.',
    );
    expect(screen.getByTestId('snooze-dialog-ok')).toBeDisabled();
    fireEvent(screen.getByTestId('snooze-dialog-input'), 'submitEditing');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('saves from the keyboard Done key', async () => {
    const onChange = setupNumber();
    const input = await openDialog();
    fireEvent.changeText(input, '5');
    fireEvent(input, 'submitEditing');
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('keeps the value on Cancel, and starts again from it next time', async () => {
    const onChange = setupNumber();
    fireEvent.changeText(await openDialog(), '42');
    fireEvent.press(screen.getByTestId('snooze-dialog-cancel'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('snooze'));
    expect(screen.getByTestId('snooze-dialog-input')).toHaveDisplayValue('10');
    // Lets the dialog's hide and show animations finish inside act.
    await act(() => new Promise((done) => setTimeout(done, 500)));
  });

  it('does not report a save that changes nothing', async () => {
    const onChange = setupNumber();
    await openDialog();
    fireEvent.press(screen.getByTestId('snooze-dialog-ok'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
