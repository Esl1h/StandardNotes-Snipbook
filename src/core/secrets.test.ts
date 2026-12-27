import { findSecret } from './secrets';

const fake = (prefix: string, length: number) => prefix + 'A1'.repeat(length).slice(0, length);

describe('findSecret', () => {
  it.each([
    [`-----BEGIN OPENSSH ${'PRIVATE'} KEY-----`, 'private key'],
    [fake('AKIA', 16), 'AWS access key'],
    [fake('ghp_', 36), 'GitHub token'],
    ['password = "correct horse"', 'password or token'],
    ['API_KEY=abc123def456', 'password or token'],
  ])('flags %j', (text, kind) => {
    expect(findSecret(`first\n${text}`)).toEqual({ kind, line: 2, from: 6 });
  });

  it.each([
    'password = "{{password}}"',
    'token: ${TOKEN}',
    'secret=<your-secret>',
    'const token = readToken(request)',
    'password: required',
  ])('leaves %j alone', (text) => {
    expect(findSecret(text)).toBeNull();
  });
});
