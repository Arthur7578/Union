import { timingSafeEqual } from "node:crypto";
import { sign } from "./oauth";

/**
 * A change is made in two calls. The first writes nothing: it answers with
 * what would change and a code. The second, the same with the code, writes.
 * So the assistant always has the recap in hand, worked out by Union, and
 * one slip of its own never writes. The code only fits that exact change: if
 * the request or what is stored moved in between, the new recap comes back.
 *
 * Union cannot see whether the person really said yes: the assistant is told
 * to ask them, and most apps ask on their own too.
 */
export class NotConfirmed extends Error {
  constructor(readonly recap: object, readonly code: string) {
    super("Not confirmed yet");
  }
}

const VALID_MS = 30 * 60_000;

export type Confirm = (recap: object) => void;

export function confirmation(change: { wedding: string; tool: string; input: object }, given: string | undefined, now = Date.now()): Confirm {
  return (recap) => {
    const codeFor = (until: number) => `${until}.${sign(JSON.stringify([change, recap, until]))}`;
    const until = Number(given?.split(".")[0]);
    if (given && until >= now && until <= now + VALID_MS) {
      const [a, b] = [Buffer.from(given), Buffer.from(codeFor(until))];
      if (a.length === b.length && timingSafeEqual(a, b)) return;
    }
    throw new NotConfirmed(recap, codeFor(now + VALID_MS));
  };
}
