import { fromCodeMode, languages } from './languages';

describe('languages of the Code editor', () => {
  it.each(['Django', 'Embedded Ruby', 'PEG.js', 'GitHub Flavored Markdown'])(
    'loads %s',
    async (name) => {
      const found = languages.find((language) => language.name === name)!;
      await expect(found.load()).resolves.toBeDefined();
    }
  );

  it('translates its mode names', () => {
    expect(fromCodeMode('Plain Text')).toBe('plain');
    expect(fromCodeMode('TypeScript-JSX')).toBe('TSX');
    expect(fromCodeMode('Shell')).toBe('Shell');
    expect(fromCodeMode('Nothing')).toBeNull();
  });
});
