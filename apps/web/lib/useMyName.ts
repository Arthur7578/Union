"use client";

import { useEffect, useState } from "react";
import { nameOnWedding } from "@union/shared";
import { useAuth } from "./auth";
import { fetchMyCollaboratorId } from "./data";
import { useProfile } from "./profile";
import { useWedding } from "./wedding";

/** What to call the signed-in person (`nameOnWedding`). Null while a
 *  co-organiser's link is loading, and when Union does not know their name. */
export function useMyName(): string | null {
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

  return nameOnWedding(wedding, {
    userId,
    collaboratorId: mine && mine.weddingId === weddingId ? mine.id : null,
    profileName: profile?.full_name,
  });
}
