import { checkSyntax, formatText } from './format';

describe('checkSyntax', () => {
  it.each([
    ['{"a": 1}', 'JSON'],
    ['{"port": {{port=22}}, "host": "{{host}}"}', 'JSON'],
    ['host: {{host}}\nport: 22\n', 'YAML'],
    ['a: 1\n---\nb: 2\n', 'YAML'],
    ['', 'JSON'],
  ] as const)('accepts %j as %s', async (text, language) => {
    expect(await checkSyntax(text, language)).toBeNull();
  });

  it('places the trailing comma JSON does not allow', async () => {
    expect((await checkSyntax('{\n  "a": 1,\n}', 'JSON'))?.from).toBeGreaterThan(9);
  });

  it('places a YAML error past the first line', async () => {
    const problem = await checkSyntax('a: 1\nb: [1,\nc: }\n', 'YAML');
    expect(problem?.from).toBeGreaterThan(4);
  });
});

describe('XML', () => {
  it('accepts a well formed document with variables', async () => {
    expect(await checkSyntax('<a id="{{id}}">{{body}}</a>', 'XML')).toBeNull();
  });

  it('reports an unclosed element', async () => {
    expect(await checkSyntax('<a>\n<b>\n</a>', 'XML')).not.toBeNull();
  });
});

describe('formatText', () => {
  it('formats JSON and keeps variables as written', async () => {
    expect(await formatText('{"a":{{n=1}},"b":"x-{{host}}"}', 'JSON')).toBe(
      '{ "a": {{n=1}}, "b": "x-{{host}}" }\n'
    );
  });

  it('formats YAML', async () => {
    expect(await formatText('a:    1\nb:   {{v}}\n', 'YAML')).toBe('a: 1\nb: {{v}}\n');
  });

  it('fails on broken input, so nothing is replaced', async () => {
    await expect(formatText('{"a":', 'JSON')).rejects.toThrow();
  });
});
