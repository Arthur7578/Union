/**
 * The people on Plan together (/plan/team), in the order the page lists them.
 *
 * The signed-in person comes first and is marked as "you", so with several
 * co-organisers it is never a guess which row is yours; then the owner (when
 * that is not you), then the other co-organisers in invite order.
 */

export type TeamCollaborator = {
  id: string;
  email: string;
  user_id: string | null;
  status: string;
  invited_at: string;
  joined_at: string | null;
  profile_full_name: string | null;
};

export type TeamMember = {
  /** "owner" for the owner's row, otherwise the collaborator's id. */
  key: string;
  name: string;
  role: "owner" | "co-organiser" | "pending";
  isYou: boolean;
  /** The collaborator behind the row; null for the owner. */
  collaborator: TeamCollaborator | null;
};

export type TeamInput = {
  ownerId: string;
  /** The owner's profile name (get_wedding_owner_name), when known. */
  ownerName: string | null;
  /** Shown for the owner when they have no name: the wedding's partner_one. */
  ownerFallback: string;
  collaborators: readonly TeamCollaborator[];
  /** The signed-in person. */
  me: { id: string | null; email: string | null; name: string | null };
};

const clean = (s: string | null | undefined): string | null => {
  const v = s?.trim();
  return v ? v : null;
};

export function teamMembers(input: TeamInput): TeamMember[] {
  const { me } = input;
  const meName = clean(me.name);
  const meEmail = me.email?.trim().toLowerCase() ?? null;
  const ownerIsMe = me.id !== null && me.id === input.ownerId;

  const owner: TeamMember = {
    key: "owner",
    name: (ownerIsMe ? meName : null) ?? clean(input.ownerName) ?? input.ownerFallback,
    role: "owner",
    isYou: ownerIsMe,
    collaborator: null,
  };

  const others = input.collaborators.map((c): TeamMember => {
    const isYou =
      !ownerIsMe &&
      ((me.id !== null && c.user_id === me.id) ||
        (c.user_id === null && meEmail !== null && c.email.toLowerCase() === meEmail));
    return {
      key: c.id,
      name: (isYou ? meName : null) ?? clean(c.profile_full_name) ?? c.email,
      role: c.status === "active" ? "co-organiser" : "pending",
      isYou,
      collaborator: c,
    };
  });

  const you = others.filter((m) => m.isYou);
  const rest = others.filter((m) => !m.isYou);
  return ownerIsMe ? [owner, ...rest] : [...you, owner, ...rest];
}
