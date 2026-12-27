"use client";

import { useLocale } from "@/lib/i18n/client";

/**
 * At the end of the group link's invitation: the way into their own space for
 * a guest who has already replied, or while replies aren't open. Each look
 * brings its own classes.
 */
export function FindInvitation({
  className,
  buttonClassName,
  onFind,
}: {
  className: string;
  buttonClassName?: string;
  onFind: () => void;
}) {
  const copy = useLocale().t.guestJoin;
  return (
    <div className={className}>
      <p>{copy.alreadyReplied}</p>
      <button type="button" className={buttonClassName} onClick={onFind}>
        {copy.findMine}
      </button>
    </div>
  );
}
