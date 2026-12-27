import { convertTimestamp, newPassword, newUuid, sha256 } from './tools';

describe('tools', () => {
  it('makes a v4 UUID', () => {
    expect(newUuid()).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  });

  it('makes passwords of the asked length that differ', () => {
    expect(newPassword(40)).toHaveLength(40);
    expect(newPassword()).not.toBe(newPassword());
  });

  it('converts seconds, milliseconds, dates and now', () => {
    const expected = '1970-01-12T13:46:40.000Z\n1000000';
    expect(convertTimestamp('1970-01-12T13:46:40Z')).toBe(expected);
    expect(convertTimestamp('', 1_000_000_000)).toBe(expected);
    expect(convertTimestamp('1700000000')).toContain('2023-11-14');
    expect(convertTimestamp('1700000000000')).toContain('2023-11-14');
    expect(() => convertTimestamp('soon')).toThrow();
  });

  it('hashes with SHA-256', async () => {
    expect(await sha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });
});
