import { fold } from "./wedding";

const words = (name: string) => fold(name).replace(/[^\p{L}\p{N}]+/gu, " ").replace(/ (and|et) /g, " ").trim();

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Names that may be the same vendor spelt otherwise: a letter or two apart, or
 *  one name inside the other ("Fleurs", "Fleurs & Co"). To ask, never to decide. */
export function nearNames(name: string, known: readonly string[]): string[] {
  const typed = words(name);
  if (!typed) return [];
  return known.filter((other) => {
    const there = words(other);
    if (!there) return false;
    const [short, long] = typed.length <= there.length ? [typed, there] : [there, typed];
    if (short.length >= 3 && ` ${long} `.includes(` ${short} `)) return true;
    const apart = short.length >= 8 ? 2 : short.length >= 4 ? 1 : 0;
    return distance(typed.replaceAll(" ", ""), there.replaceAll(" ", "")) <= apart;
  });
}
