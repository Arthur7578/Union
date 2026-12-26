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
  /** Their account email, shown under the name; null when unknown. */
  email: string | null;
  role: "owner" | "co-organiser" | "pending";
  isYou: boolean;
  /** The owner's partner, one of the couple. */
  isPartner: boolean;
  /** The collaborator behind the row; null for the owner. */
  collaborator: TeamCollaborator | null;
};

export type TeamInput = {
  ownerId: string;
  /** The owner's profile name and email (get_wedding_owner), when known. */
  ownerName: string | null;
  ownerEmail: string | null;
  /** Shown for the owner when they have no name: their first name on the wedding. */
  ownerFallback: string;
  collaborators: readonly TeamCollaborator[];
  /** The co-organiser who is the owner's partner, and their first name. */
  partner?: { collaboratorId: string | null; name: string | null };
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
    email: (ownerIsMe ? clean(me.email) : null) ?? clean(input.ownerEmail),
    role: "owner",
    isYou: ownerIsMe,
    isPartner: false,
    collaborator: null,
  };

  const others = input.collaborators.map((c): TeamMember => {
    const isYou =
      !ownerIsMe &&
      ((me.id !== null && c.user_id === me.id) ||
        (c.user_id === null && meEmail !== null && c.email.toLowerCase() === meEmail));
    const isPartner = c.id === input.partner?.collaboratorId;
    return {
      key: c.id,
      name: (isYou ? meName : null) ?? clean(c.profile_full_name) ?? (isPartner ? clean(input.partner?.name) : null) ?? c.email,
      email: clean(c.email),
      role: c.status === "active" ? "co-organiser" : "pending",
      isYou,
      isPartner,
      collaborator: c,
    };
  });

  const you = others.filter((m) => m.isYou);
  const rest = others.filter((m) => !m.isYou);
  return ownerIsMe ? [owner, ...rest] : [...you, owner, ...rest];
}

/** The email line under a member's name: null when there is no email, or when
 *  the name already is the email (no name given), so it is never shown twice. */
export function teamEmailLine(member: Pick<TeamMember, "name" | "email">): string | null {
  if (!member.email) return null;
  return member.email.toLowerCase() === member.name.trim().toLowerCase() ? null : member.email;
}
