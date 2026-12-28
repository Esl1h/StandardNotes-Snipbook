import { decodeJwt, TRANSFORMS } from './transforms';

const run = (name: string, text: string) =>
  TRANSFORMS.find((transform) => transform.name === name)!.run(text);

describe('transforms', () => {
  it('round trips non ASCII text through base64', () => {
    expect(run('Base64 decode', run('Base64 encode', 'ação ✓'))).toBe('ação ✓');
  });

  it('encodes a large text', () => {
    const text = 'ação '.repeat(100_000);
    expect(run('Base64 decode', run('Base64 encode', text))).toBe(text);
  });

  it('refuses base64 that is not text, instead of corrupting it', () => {
    expect(() => run('Base64 decode', '/w==')).toThrow();
  });

  it('sorts and deduplicates keeping the final line break', () => {
    expect(run('Sort lines', 'b\na\n')).toBe('a\nb\n');
    expect(run('Remove duplicate lines', 'a\na\n')).toBe('a\n');
  });

  it('shows header and payload of a JWT', () => {
    const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
    const token = `${part({ alg: 'none' })}.${part({ sub: '1' })}.sig`;
    expect(JSON.parse(decodeJwt(token))).toEqual({
      header: { alg: 'none' },
      payload: { sub: '1' },
    });
    expect(() => decodeJwt('nope')).toThrow('Not a JWT');
  });
});
