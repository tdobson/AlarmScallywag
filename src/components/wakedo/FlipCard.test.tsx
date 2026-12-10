/**
 * @fileoverview The flip card shows one face to touch and screen readers at a time.
 */
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { FlipCard } from './FlipCard';

describe('FlipCard', () => {
  it('shows the front and hides the back when not flipped', () => {
    render(
      <FlipCard
        flipped={false}
        front={<Text>Front</Text>}
        back={<Text>Back</Text>}
        testID="card"
      />,
    );

    expect(screen.getByText('Front')).toBeTruthy();
    expect(screen.queryByText('Back')).toBeNull();
    expect(
      screen.getByTestId('card-back', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('none');
  });

  it('shows the back and hides the front when flipped', () => {
    render(<FlipCard flipped front={<Text>Front</Text>} back={<Text>Back</Text>} testID="card" />);

    expect(screen.getByText('Back')).toBeTruthy();
    expect(screen.queryByText('Front')).toBeNull();
  });
});
