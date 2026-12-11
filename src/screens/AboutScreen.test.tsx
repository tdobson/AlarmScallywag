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
    expect(screen.getByText(/Wakedo clock interface/)).toBeOnTheScreen();
  });

  it('credits the artwork with its licences', () => {
    renderScreen('About', AboutScreen);
    expect(screen.getByText(/Winter's Moon/)).toBeOnTheScreen();
    expect(screen.getByText(/Drawn for this app in place of/)).toBeOnTheScreen();
    expect(screen.queryByText(/Sprott|BY-NC/)).toBeNull();
    expect(screen.getByText(/Benjamin Bois, public domain/)).toBeOnTheScreen();
    expect(screen.getByText(/clock made of bubbles, drawn for this app, CC0/)).toBeOnTheScreen();
    expect(screen.queryByText(/Everaldo|Crystal/)).toBeNull();
    expect(screen.getByText(/Nokia Corporation/)).toBeOnTheScreen();
    expect(screen.queryByText(/metal ball/i)).toBeNull();
  });

  it('carries the full Qt clocks BSD notice, folded away until opened', () => {
    renderScreen('About', AboutScreen);
    expect(screen.queryByText(/Redistributions in binary form must reproduce/)).toBeNull();

    fireEvent.press(screen.getByText('Qt clocks example licence (BSD)'));

    expect(screen.getByText(/Redistributions in binary form must reproduce/)).toBeOnTheScreen();
    expect(screen.getByText(/EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE/)).toBeOnTheScreen();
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
