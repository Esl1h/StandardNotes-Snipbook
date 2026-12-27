import { textChange } from './textChange';

describe('textChange', () => {
  it.each([
    ['abc', 'abXc'],
    ['aaa', 'aa'],
    ['aa', 'aaa'],
    ['', 'x'],
    ['x', ''],
    ['one\ntwo', 'zero\none\ntwo!'],
  ])('turns %j into %j', (before, after) => {
    const { from, to, insert } = textChange(before, after);
    expect(before.slice(0, from) + insert + before.slice(to)).toBe(after);
  });
});
