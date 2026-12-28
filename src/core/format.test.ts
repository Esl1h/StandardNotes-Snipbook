import { checkSyntax, formatText, jsonToYaml, yamlToJson } from './format';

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

describe('INI', () => {
  it('accepts sections, comments, bare keys and continuations', async () => {
    const text = '; c\n[a b]\nk={{v}}\nskip-name-resolve\nExecStart=a \\\n  b c\n';
    expect(await checkSyntax(text, 'Properties files')).toBeNull();
  });

  it.each(['[a\nk=1', '[a]\n=1', '[a]\nsome words'])('rejects %j', async (text) => {
    expect(await checkSyntax(text, 'Properties files')).not.toBeNull();
  });
});

describe('TOML', () => {
  it('accepts tables with variables', async () => {
    expect(await checkSyntax('[s]\nport = {{port=22}}\nhost = "{{h}}"\n', 'TOML')).toBeNull();
  });

  it('places the error on its line', async () => {
    const problem = await checkSyntax('a = 1\nb = \n', 'TOML');
    expect(problem?.from).toBeGreaterThanOrEqual(6);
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

  it('keeps variables that touch each other or a digit', async () => {
    const url = '{{host}}{{path}}0950{{port}}8';
    expect(await formatText(`{"u":"${url}"}`, 'JSON')).toBe(`{ "u": "${url}" }\n`);
    expect(await formatText(`u:   ${url}\n`, 'YAML')).toBe(`u: ${url}\n`);
    expect(await jsonToYaml(`{"u":"${url}"}`)).toBe(`u: "${url}"\n`);
  });

  it('keeps each of a thousand variables in its place', async () => {
    const yaml = Array.from({ length: 1200 }, (_, n) => `k${n}: {{v${n}}}\n`).join('');
    expect(await formatText(yaml, 'YAML')).toBe(yaml);
  });

  it('fails on broken input, so nothing is replaced', async () => {
    await expect(formatText('{"a":', 'JSON')).rejects.toThrow();
  });
});

describe('conversion', () => {
  it('turns JSON into YAML and back, keeping variables', async () => {
    const yaml = await jsonToYaml('{"port": {{port=22}}, "host": "{{host}}"}');
    expect(yaml).toBe('port: {{port=22}}\nhost: "{{host}}"\n');
    expect(await yamlToJson(yaml)).toBe('{\n  "port": {{port=22}},\n  "host": "{{host}}"\n}\n');
  });

  it('refuses input that is not in the source format', async () => {
    await expect(jsonToYaml('a: 1')).rejects.toThrow();
    await expect(yamlToJson('a: [')).rejects.toThrow();
  });
});

describe('SQL and XML formatting', () => {
  it('breaks a query into lines, keeping its case and variables', async () => {
    expect(await formatText('select a from t where id = {{id}};', 'SQL')).toBe(
      'select\n  a\nfrom\n  t\nwhere\n  id = {{id}};\n'
    );
  });

  it('indents XML', async () => {
    expect(await formatText('<a><b id="{{id}}">x</b></a>', 'XML')).toBe(
      '<a>\n  <b id="{{id}}">x</b>\n</a>\n'
    );
  });

  it('refuses XML that does not parse', async () => {
    await expect(formatText('not xml <', 'XML')).rejects.toThrow();
  });
});

describe('numbers too large to keep exact', () => {
  it('refuses to convert them instead of changing them', async () => {
    await expect(jsonToYaml('{"id": 12345678901234567890}')).rejects.toThrow('too large');
    await expect(yamlToJson('id: 12345678901234567890\n')).rejects.toThrow('too large');
  });

  it('still converts exact numbers, fractions and digits inside strings', async () => {
    const json = '{"a": 9007199254740991, "b": 1.5, "c": "12345678901234567890"}';
    expect(await yamlToJson(await jsonToYaml(json))).toContain('"12345678901234567890"');
  });
});
