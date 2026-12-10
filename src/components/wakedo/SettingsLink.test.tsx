/**
 * @fileoverview The settings links get a 44 px touch target without the text moving.
 */
import { MIN_TARGET, targetStyle } from './SettingsLink';

describe('targetStyle', () => {
  it('leaves a link that is tall enough alone', () => {
    expect(targetStyle({ height: 62 }, 'both')).toBeNull();
    expect(targetStyle({ width: 100 }, 'both')).toBeNull();
  });

  it('grows an absolutely placed link evenly and keeps its text centred where it was', () => {
    const style = targetStyle({ position: 'absolute', top: 300, height: 30 }, 'both');
    expect(style).toEqual({ height: MIN_TARGET, paddingTop: 7, paddingBottom: 7, top: 293 });
  });

  it('grows the upper of two stacked links upwards only', () => {
    const style = targetStyle([{ height: 32 }, { marginTop: 3 }], 'up');
    expect(style).toEqual({
      height: MIN_TARGET,
      paddingTop: 12,
      paddingBottom: 0,
      marginTop: -9,
      marginBottom: 0,
    });
  });

  it('grows the lower of two stacked links downwards only', () => {
    const style = targetStyle({ height: 32 }, 'down');
    expect(style).toEqual({
      height: MIN_TARGET,
      paddingTop: 0,
      paddingBottom: 12,
      marginTop: 0,
      marginBottom: -12,
    });
  });
});
