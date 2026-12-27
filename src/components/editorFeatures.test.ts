import { linkAt } from './editorFeatures';

describe('linkAt', () => {
  it('finds the link under a position, without the closing punctuation', () => {
    const line = 'see (https://example.org/a?b=1), or not';
    expect(linkAt(line, 10)).toBe('https://example.org/a?b=1');
    expect(linkAt(line, 1)).toBeUndefined();
    expect(linkAt('go to http://x.test.', 8)).toBe('http://x.test');
  });

  it('ignores other schemes', () => {
    expect(linkAt('javascript:alert(1)', 3)).toBeUndefined();
  });
});
