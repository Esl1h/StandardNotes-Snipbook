import { readSettings } from './settings';

describe('readSettings', () => {
  it('has defaults, also for values it does not know', () => {
    const defaults = {
      keys: 'default',
      indent: '2',
      zoom: 100,
      whitespace: false,
      minimap: false,
      autocomplete: true,
    };
    expect(readSettings(() => undefined)).toEqual(defaults);
    expect(readSettings(() => 'nonsense')).toEqual(defaults);
  });

  it('reads stored values', () => {
    const stored: Record<string, string> = { keys: 'emacs', indent: 'tab', zoom: '150' };
    expect(readSettings((key) => stored[key])).toMatchObject({
      keys: 'emacs',
      indent: 'tab',
      zoom: 150,
    });
  });
});
