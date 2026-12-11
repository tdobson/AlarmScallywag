/**
 * @fileoverview About: the name and version, what it does, the EvilAlarm credits, the artwork
 * credits, the licence, and links that open in the browser.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { APP_NAME, REPO_URL } from '@/constants/brand';
import AboutScreen, { GPL_URL, PILPI_URL, UPSTREAM_URL } from './AboutScreen';
import { ARTWORK } from './about/credits';
import { renderScreen } from './test-utils';

describe('AboutScreen', () => {
  it('shows the name, the version and what it is based on', () => {
    renderScreen('About', AboutScreen);
    expect(APP_NAME).toBe('Wakeypop');
    expect(screen.getByText('Wakeypop')).toBeOnTheScreen();
    expect(screen.getByText('Version 2.0.0, based on EvilAlarm')).toBeOnTheScreen();
    expect(screen.getByText(/alarm clock you cannot turn off/)).toBeOnTheScreen();
    expect(screen.getByText(/you play a bubble game/)).toBeOnTheScreen();
    expect(screen.getByText('Based on EvilAlarm')).toBeOnTheScreen();
  });

  it('credits the original authors', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText('Christian Pulvermacher')).toBeOnTheScreen();
    expect(screen.getByText(/the app, the alarm types and Blubbels/)).toBeOnTheScreen();
    expect(screen.getByText('Olli Savolainen (pilpi)')).toBeOnTheScreen();
    expect(screen.getByText(/the Wakedo interface \(2011\)/)).toBeOnTheScreen();
  });

  it('credits only the artwork the app still ships', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText(/clock made of bubbles, drawn for this app, CC0/)).toBeOnTheScreen();
    expect(screen.queryByText(/Winter's Moon|Benjamin Bois|Sprott|BY-NC/)).toBeNull();
    expect(screen.queryByText(/Everaldo|Crystal/)).toBeNull();
    expect(screen.queryByText(/metal ball/i)).toBeNull();
  });

  it('credits the code from elsewhere, and no longer the Qt clocks example', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText(/mulberry32 by Tommy Ettinger, public domain/)).toBeOnTheScreen();
    expect(screen.queryByText(/Nokia Corporation|Qt clocks|BSD/)).toBeNull();
  });

  it('shows the licence and that libraries keep their own', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText(/GPL-2.0-or-later/)).toBeOnTheScreen();
    expect(screen.getByText(/libraries it uses keep their own licences/)).toBeOnTheScreen();
  });

  it.each([
    ['about-upstream', UPSTREAM_URL],
    ['about-source', REPO_URL],
    ['about-port', REPO_URL],
    ['about-gpl', GPL_URL],
    ['about-pilpi', PILPI_URL],
    ['about-pulvermacher', UPSTREAM_URL],
    ...ARTWORK.flatMap((entry) => (entry.url ? [[`about-${entry.id}`, entry.url]] : [])),
  ])('%s opens %s', (testID, url) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    renderScreen('About', AboutScreen);
    fireEvent.press(screen.getByTestId(testID));
    expect(open).toHaveBeenCalledWith(url);
    open.mockRestore();
  });

  it('links to the right places', () => {
    expect(UPSTREAM_URL).toBe('https://github.com/cpulvermacher/EvilAlarm');
    expect(REPO_URL).toBe('https://github.com/tdobson/Wakeypop');
    expect(GPL_URL).toBe('https://www.gnu.org/licenses/old-licenses/gpl-2.0.html');
    expect(PILPI_URL).toBe('http://www.pilpi.net/software/evilalarm/');
  });
});
