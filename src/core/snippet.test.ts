import { detectLanguage, fillVariables, findBlocks, findVariables } from './snippet';

describe('variables', () => {
  it('lists each name once, keeping the first default given', () => {
    expect(findVariables('{{user}}@{{host=box}} {{user=root}}')).toEqual([
      { name: 'user', fallback: 'root' },
      { name: 'host', fallback: 'box' },
    ]);
  });

  it('leaves template syntax of other tools alone', () => {
    expect(findVariables('{{ .Values.name }} {{ x }} ${{ env.A }}')).toEqual([]);
  });

  it('fills typed values, then defaults, and keeps the unfilled ones', () => {
    const text = 'ssh {{user=root}}@{{host}} -p {{port=22}}';
    expect(fillVariables(text, { port: '2222' })).toBe('ssh root@{{host}} -p 2222');
  });

  it('inserts values literally', () => {
    expect(fillVariables('{{p}}', { p: '$& {{q}}' })).toBe('$& {{q}}');
  });

  it('does not read object prototype keys as values', () => {
    expect(fillVariables('{{constructor}}', {})).toBe('{{constructor}}');
  });

  it('uses defaults declared elsewhere in the note', () => {
    expect(fillVariables('cd {{dir}}', {}, findVariables('{{dir=/srv}}'))).toBe('cd /srv');
  });
});

describe('blocks', () => {
  it('splits on markers of several comment styles', () => {
    const text = 'intro\n# %% Backup\ntar c .\n\n-- %%\nSELECT 1;';
    expect(findBlocks(text)).toEqual([
      { title: 'Backup', from: 6, body: 'tar c .' },
      { title: 'Block 2', from: 27, body: 'SELECT 1;' },
    ]);
  });
});

describe('language detection', () => {
  it.each([
    ['#!/usr/bin/env bash\nls', 'Shell'],
    ['#!/usr/bin/env python3\n', 'Python'],
    ['{"a": 1}', 'JSON'],
    ['{\n  "a": 1,\n}', 'JSON'],
    ['[section]\nkey = 1', 'Properties files'],
    ['[package]\nname = "x"', 'TOML'],
    ['FROM alpine\nRUN ls', 'Dockerfile'],
    ['# %% Login\nssh {{host}}', 'Shell'],
    ['name: ci\non:\n  push:', 'YAML'],
    ['SELECT * FROM t;', 'SQL'],
    ['<?xml version="1.0"?>\n<a/>', 'XML'],
    ['just some words', null],
    ['', null],
  ])('%j is %s', (text, language) => {
    expect(detectLanguage(text)).toBe(language);
  });
});

describe('variable options', () => {
  it('reads a list, the first being the default', () => {
    const [env] = findVariables('{{env=dev|prod}}');
    expect(env).toEqual({ name: 'env', fallback: 'dev', options: ['dev', 'prod'] });
    expect(fillVariables('{{env=dev|prod}}', {})).toBe('dev');
    expect(fillVariables('{{env=dev|prod}}', { env: 'prod' })).toBe('prod');
  });

  it('keeps a shell pipe as a plain default', () => {
    expect(findVariables('{{cmd=ls | wc}}')).toEqual([{ name: 'cmd', fallback: 'ls | wc' }]);
  });
});

describe('indented blocks', () => {
  it('keeps the indentation of the first line', () => {
    expect(findBlocks('# %% opts\n\n  a: 1\n  b: 2\n\n')[0].body).toBe('  a: 1\n  b: 2');
  });
});
