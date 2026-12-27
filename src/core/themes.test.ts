import { chromeVariables, THEMES } from './themes';

describe('themes', () => {
  it('offers the app theme, two of its own and the 16 of ThemeMirror', () => {
    expect(Object.keys(THEMES)).toHaveLength(19);
  });

  it('paints the chrome for every theme but the app one', () => {
    for (const name of Object.keys(THEMES)) {
      expect(Object.keys(chromeVariables(name)).length > 0).toBe(name !== 'app');
    }
  });
});
