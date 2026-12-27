/**
 * The smallest single change from one text to another, so that an update from
 * outside leaves the caret where it was. Edits far apart are still one change,
 * and a caret between them moves to its start.
 */
export function textChange(before: string, after: string) {
  const shortest = Math.min(before.length, after.length);
  let from = 0;
  while (from < shortest && before[from] === after[from]) from++;
  let tail = 0;
  while (
    tail < shortest - from &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  )
    tail++;
  return { from, to: before.length - tail, insert: after.slice(from, after.length - tail) };
}
