import { timingSafeEqual } from "node:crypto";
import { sign } from "./oauth";
import { RefusedByUnion } from "./wedding";

/**
 * Most changes are saved at once: they can be put back, and the person's app
 * usually asks them before each call that writes. The few that weigh more
 * (what guests see, a reply already given, a long list) take two calls. The
 * first writes nothing: it answers with
 * what would change and a code. The second, the same with the code, writes.
 * So the assistant always has the recap in hand, worked out by Union, and
 * one slip of its own never writes. The code only fits that exact change: if
 * the request or what is stored moved in between, the new recap comes back.
 *
 * Union cannot see whether the person really said yes: the assistant is told
 * to ask them, and most apps ask on their own too. What it can see is a code
 * that comes back at once: nobody read the recap, so it is refused.
 */
export class NotConfirmed extends Error {
  constructor(readonly recap: object, readonly code: string) {
    super("Not confirmed yet");
  }
}

const VALID_MS = 30 * 60_000;
/** One was sent back 3 seconds after its recap, with nobody asked (2026-12-27). */
const READING_MS = 5_000;

export type Confirm = (recap: object) => void;

export function confirmation(change: { wedding: string; tool: string; input: object }, given: string | undefined, now = Date.now()): Confirm {
  return (recap) => {
    const codeFor = (until: number) => `${until}.${sign(JSON.stringify([change, recap, until]))}`;
    const until = Number(given?.split(".")[0]);
    if (given && until >= now && until <= now + VALID_MS) {
      const [a, b] = [Buffer.from(given), Buffer.from(codeFor(until))];
      if (a.length === b.length && timingSafeEqual(a, b)) {
        if (now - (until - VALID_MS) >= READING_MS) return;
        throw new RefusedByUnion("Nothing is saved: the code came back before anyone could read the recap. Show it to the person, wait for their answer, then make the same call with the same code.");
      }
    }
    throw new NotConfirmed(recap, codeFor(now + VALID_MS));
  };
}

/** Beyond this, a list is read before it is saved: a slip costs more. */
export const isMany = (entries: readonly unknown[]) => entries.length > 5;
