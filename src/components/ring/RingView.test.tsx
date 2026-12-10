/**
 * @fileoverview The Ring screen's content per alarm type, driven by the real session rules: the
 * header (time, state, countdown, Snooze), Stop where it belongs, the Blubbels game-over flow,
 * and the Movement instructions and meter.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { boardGeometry, bubbleCenter } from '@/components/blubbels/board-geometry';
import { LAST_PAIR, nearlyFinishedGame } from '@/components/blubbels/test-boards';
import { paperTheme } from '@/constants/theme';
import { reduceSession } from '@/core/alarm/session';
import { MINUTE, ring, settingsWith, T0 } from '@/core/alarm/test-utils';
import type { AlarmMotion } from '@/hooks/useAlarmSensors';
import { applyEvent, stampEvent } from '@/hooks/useAlarmSessionStore';
import type { AlarmSettings, SessionState } from '@/types/alarm.types';
import type { SessionInput } from '@/types/state.types';
import { RingView } from './RingView';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const METRICS = {
  frame: { x: 0, y: 0, width: 412, height: 915 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const NO_MOTION: AlarmMotion = { available: null, level: 0 };

interface HarnessProps {
  initial: SessionState;
  settings: AlarmSettings;
  motion?: AlarmMotion;
  onSend?: (event: SessionInput) => void;
  onClose?: () => void;
  withBoard?: boolean;
}

/** RingView with the session kept in state and run through the real rules, as the provider does. */
function Harness({
  initial,
  settings,
  motion = NO_MOTION,
  onSend,
  onClose,
  withBoard,
}: HarnessProps) {
  const [session, setSession] = useState(initial);
  const send = (input: SessionInput) => {
    onSend?.(input);
    setSession((s) => applyEvent(s, stampEvent(input, T0), settings, motion.available));
  };
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <PaperProvider theme={paperTheme}>
        <RingView
          session={session}
          settings={settings}
          now={T0}
          motion={motion}
          send={send}
          close={onClose ?? jest.fn()}
          gameOptions={
            withBoard
              ? { initialState: nearlyFinishedGame(), animate: false }
              : { seed: 1, animate: false }
          }
        />
      </PaperProvider>
    </SafeAreaProvider>
  );
}

function snoozed(session: SessionState, settings: AlarmSettings): SessionState {
  return reduceSession(session, { type: 'snooze', now: T0 }, settings);
}

function gaveUp(session: SessionState, settings: AlarmSettings): SessionState {
  return reduceSession(session, { type: 'tick', now: T0 + 6 * MINUTE }, settings);
}

describe('a Normal alarm', () => {
  const settings = settingsWith({ module: 'normal' });

  it('shows the time, the countdown, Snooze and a big Stop', () => {
    const onSend = jest.fn();
    render(<Harness initial={ring('normal')} settings={settings} onSend={onSend} />);

    expect(screen.getByTestId('ring-time')).toHaveTextContent(/^\d\d:\d\d$/);
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Alarm');
    expect(screen.getByTestId('ring-remaining')).toHaveTextContent('5 min, 0 s remaining');
    expect(screen.queryByTestId('ring-test-tag')).toBeNull();
    expect(screen.getByText('Snooze (0/1)')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('ring-stop'));
    expect(onSend).toHaveBeenCalledWith({ type: 'stop' });
  });

  it('snoozes, and then shows the snooze countdown with Snooze used up', () => {
    render(<Harness initial={ring('normal')} settings={settings} />);
    fireEvent.press(screen.getByTestId('ring-snooze'));

    expect(screen.getByTestId('ring-title')).toHaveTextContent('Snoozing');
    expect(screen.getByTestId('ring-remaining')).toHaveTextContent('Snooze: 10 min, 0 s remaining');
    expect(screen.getByTestId('ring-snooze')).toBeDisabled();
    expect(screen.getByText('Snooze (1/1)')).toBeOnTheScreen();
  });

  it('has no Snooze when snoozing is switched off', () => {
    render(<Harness initial={ring('normal')} settings={settingsWith({ numSnoozeMax: 0 })} />);
    expect(screen.queryByTestId('ring-snooze')).toBeNull();
  });

  it('says when it gave up', () => {
    render(<Harness initial={gaveUp(ring('normal'), settings)} settings={settings} />);
    expect(screen.getByTestId('ring-note')).toHaveTextContent(
      'The alarm gave up after 5 minutes. Press Stop to turn it off.',
    );
    expect(screen.getByTestId('ring-stop')).toBeOnTheScreen();
  });
});

describe('a Blubbels alarm', () => {
  const settings = settingsWith({ module: 'blubbels', blubbelsThreshold: 10 });

  function layOut() {
    fireEvent(screen.getByTestId('ring-blubbels'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 1000 } },
    });
  }

  function popLastPair() {
    const center = bubbleCenter(boardGeometry(400), LAST_PAIR.x, LAST_PAIR.y);
    const surface = screen.getByTestId('blubbels-board-surface', { includeHiddenElements: true });
    for (let i = 0; i < 2; i++) {
      fireEvent(surface, 'responderRelease', {
        nativeEvent: { locationX: center.x, locationY: center.y },
      });
    }
  }

  it('shows the game and no Stop while it rings', () => {
    render(<Harness initial={ring('blubbels')} settings={settings} />);
    expect(screen.getByTestId('ring-blubbels')).toBeOnTheScreen();
    expect(screen.getByText('Need: 10')).toBeOnTheScreen();
    expect(screen.queryByTestId('ring-stop')).toBeNull();
  });

  it('keeps the game while snoozing', () => {
    const initial = snoozed(ring('blubbels'), settings);
    render(<Harness initial={initial} settings={settings} />);
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Snoozing');
    expect(screen.getByTestId('ring-blubbels')).toBeOnTheScreen();
  });

  it('offers Stop once it gave up, and always for a test', () => {
    const { unmount } = render(
      <Harness initial={gaveUp(ring('blubbels'), settings)} settings={settings} />,
    );
    expect(screen.getByTestId('ring-note')).toBeOnTheScreen();
    expect(screen.getByTestId('ring-stop')).toBeOnTheScreen();
    unmount();

    render(<Harness initial={ring('blubbels', true)} settings={settings} />);
    expect(screen.getByTestId('ring-test-tag')).toHaveTextContent('Test');
    expect(screen.getByTestId('ring-stop')).toBeOnTheScreen();
  });

  it('a losing game is acknowledged and a new game starts', () => {
    const onSend = jest.fn();
    const onClose = jest.fn();
    render(
      <Harness
        initial={ring('blubbels')}
        settings={settings}
        onSend={onSend}
        onClose={onClose}
        withBoard
      />,
    );
    layOut();
    popLastPair();

    expect(onSend).toHaveBeenCalledWith({ type: 'activity' });
    expect(onSend).toHaveBeenCalledWith({ type: 'gameOver', score: 4 });
    expect(screen.getByText('You need 10 to turn off the alarm, try again!')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('blubbels-game-over-continue'));
    expect(onSend).toHaveBeenLastCalledWith({ type: 'ackGameOver' });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByTestId('blubbels-game-over')).toBeNull();
  });

  it('a winning game says Congratulations and OK closes the alarm', () => {
    const winning = settingsWith({ module: 'blubbels', blubbelsThreshold: 4 });
    const onClose = jest.fn();
    render(<Harness initial={ring('blubbels')} settings={winning} onClose={onClose} withBoard />);
    layOut();
    popLastPair();

    expect(screen.getByText('Congratulations!')).toBeOnTheScreen();
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Alarm off');
    fireEvent.press(screen.getByTestId('blubbels-game-over-continue'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('a Plop alarm', () => {
  const settings = settingsWith({ module: 'blubbels', blubbelsThreshold: 10 });
  const plopRing = () => ({ ...ring('blubbels'), game: 'plop' as const });

  it('opens Plop instead of Blubbels when the ring picked it, with the same target', () => {
    render(<Harness initial={plopRing()} settings={settings} />);

    expect(screen.getByTestId('ring-plop')).toBeOnTheScreen();
    expect(screen.queryByTestId('ring-blubbels')).toBeNull();
    expect(screen.getByText('Need: 10')).toBeOnTheScreen();
    expect(screen.queryByTestId('ring-stop')).toBeNull();
  });

  it('counts a drop as activity, which quietens the ring', () => {
    const onSend = jest.fn();
    render(<Harness initial={plopRing()} settings={settings} onSend={onSend} />);
    fireEvent(screen.getByTestId('ring-plop'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 1000 } },
    });
    const surface = screen.getByTestId('plop-board-surface');
    const touch = { nativeEvent: { locationX: 200, locationY: 100, pageX: 200, pageY: 100 } };

    fireEvent(surface, 'responderGrant', touch);
    fireEvent(surface, 'responderRelease', touch);

    expect(onSend).toHaveBeenCalledWith({ type: 'activity' });
  });
});

describe('a Movement alarm', () => {
  const settings = settingsWith({ module: 'movement', movementThreshold: 50 });

  it('says to keep moving and shows the movement against the threshold', () => {
    render(
      <Harness
        initial={ring('movement')}
        settings={settings}
        motion={{ available: true, level: 37 }}
      />,
    );
    expect(screen.getByText('Keep moving!')).toBeOnTheScreen();
    expect(screen.getByTestId('ring-movement-level')).toHaveTextContent('37 / 50');
    expect(screen.getByTestId('ring-remaining')).toHaveTextContent('5 min, 0 s remaining');
    expect(screen.queryByTestId('ring-stop')).toBeNull();
    expect(screen.queryByText(/charger/)).toBeNull();
  });

  it('mentions the charger when it can stop the alarm', () => {
    const charger = settingsWith({ module: 'movement', turnOffViaCharger: true });
    render(<Harness initial={ring('movement')} settings={charger} />);
    expect(screen.getByText(/Plugging in the charger turns it off\./)).toBeOnTheScreen();
  });

  it('hides the meter while snoozing', () => {
    render(<Harness initial={snoozed(ring('movement'), settings)} settings={settings} />);
    expect(screen.queryByTestId('ring-movement-meter')).toBeNull();
    expect(screen.getByText(/rings again when the snooze is over/)).toBeOnTheScreen();
  });

  it('says when there is no motion sensor and offers Stop', () => {
    const onSend = jest.fn();
    render(
      <Harness
        initial={ring('movement')}
        settings={settings}
        motion={{ available: false, level: 0 }}
        onSend={onSend}
      />,
    );
    expect(screen.getByText('No motion sensor')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('ring-stop'));
    expect(onSend).toHaveBeenCalledWith({ type: 'stop' });
    expect(screen.getByTestId('ring-title')).toHaveTextContent('Alarm off');
  });
});
