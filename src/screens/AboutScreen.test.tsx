/**
 * @fileoverview About: version, what it does, credits, licence and the upstream link.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import AboutScreen, { UPSTREAM_URL } from './AboutScreen';
import { renderScreen } from './test-utils';

describe('AboutScreen', () => {
  it('shows the version, the credits and the licence', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText('Version 2.0.0')).toBeOnTheScreen();
    expect(screen.getByText(/alarm clock you cannot turn off/)).toBeOnTheScreen();
    expect(screen.getByText('Christian Pulvermacher, for the Nokia N900')).toBeOnTheScreen();
    expect(screen.getByText('pilpi')).toBeOnTheScreen();
    expect(screen.getByText(/GPL-2.0-or-later/)).toBeOnTheScreen();
  });

  it('opens the upstream repository', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    renderScreen('About', AboutScreen);
    fireEvent.press(screen.getByTestId('about-upstream'));
    expect(open).toHaveBeenCalledWith(UPSTREAM_URL);
    expect(UPSTREAM_URL).toBe('https://github.com/cpulvermacher/EvilAlarm');
  });
});
