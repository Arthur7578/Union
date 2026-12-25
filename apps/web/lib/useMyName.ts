"use client";

import { useEffect, useState } from "react";
import { isOneOfCouple, nameOnWedding } from "@union/shared";
import { useAuth } from "./auth";
import { fetchMyCollaboratorId } from "./data";
import { useProfile } from "./profile";
import { useWedding } from "./wedding";

/** Who the signed-in person is on this wedding. `name` is what to call them
 *  (`nameOnWedding`), null when Union does not know. `oneOfCouple` is null
 *  until it is known: no wedding, or a co-organiser's link still loading. */
export function useMe(): { name: string | null; oneOfCouple: boolean | null } {
  const { session } = useAuth();
  const { profile } = useProfile();
  const { wedding } = useWedding();
  const [mine, setMine] = useState<{ weddingId: string; id: string | null } | null>(null);
  const userId = session?.user.id ?? null;
  const weddingId = wedding?.id;
  // Only a co-organiser of a wedding with a linked partner may be that partner.
  const ask = !!wedding && !!userId && wedding.owner_id !== userId && wedding.partner_collaborator_id != null;

  useEffect(() => {
    if (!ask || !weddingId || !userId) return;
    let ok = true;
    fetchMyCollaboratorId(weddingId, userId).then((id) => ok && setMine({ weddingId, id }), () => {});
    return () => {
      ok = false;
    };
  }, [ask, weddingId, userId]);

  const loaded = mine && mine.weddingId === weddingId ? mine : null;
  const me = { userId, collaboratorId: loaded?.id ?? null };
  return {
    name: nameOnWedding(wedding, { ...me, profileName: profile?.full_name }),
    oneOfCouple: wedding && userId && (!ask || loaded) ? isOneOfCouple(wedding, me) : null,
  };
}

export function useMyName(): string | null {
  return useMe().name;
}
