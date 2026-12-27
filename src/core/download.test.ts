import { fileNameFor } from './download';

describe('fileNameFor', () => {
  it.each([
    ['Backup of /etc', 'Shell', 'Backup-of-etc.sh'],
    ['x', 'Python', 'x.py'],
    ['../..', 'YAML', 'snippet.yaml'],
    ['x', 'Properties files', 'x.ini'],
    ['x', 'Dockerfile', 'Dockerfile'],
    ['', null, 'snippet.txt'],
  ])('%j in %s is %s', (title, language, name) => {
    expect(fileNameFor(title, language)).toBe(name);
  });
});
