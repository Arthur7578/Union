import { describe, expect, it } from "vitest";
import { teamEmailLine, teamMembers, type TeamCollaborator } from "@union/shared";

const collab = (id: string, extra: Partial<TeamCollaborator> = {}): TeamCollaborator => ({
  id,
  email: `${id}@example.com`,
  user_id: `user-${id}`,
  status: "active",
  invited_at: "2026-01-01T00:00:00Z",
  joined_at: "2026-01-02T00:00:00Z",
  profile_full_name: null,
  ...extra,
});

const base = {
  ownerId: "user-owner",
  ownerName: "Alex Martin",
  ownerEmail: "alex@example.com",
  ownerFallback: "Alex",
};

const summary = (members: ReturnType<typeof teamMembers>) =>
  members.map((m) => `${m.name}|${m.role}${m.isYou ? "|you" : ""}`);

describe("teamMembers", () => {
  it("lists the owner first, marked as you, when you are the owner", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("sam", { profile_full_name: "Sam Rivera" }), collab("jo", { status: "pending", user_id: null, joined_at: null })],
      me: { id: "user-owner", email: "alex@example.com", name: "Alex M." },
    });
    expect(summary(members)).toEqual(["Alex M.|owner|you", "Sam Rivera|co-organiser", "jo@example.com|pending"]);
  });

  it("puts a co-organiser's own row first, then the owner by their account name", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("sam", { profile_full_name: "Sam Rivera" }), collab("kim", { profile_full_name: "Kim" })],
      me: { id: "user-kim", email: "kim@example.com", name: "Kim" },
    });
    expect(summary(members)).toEqual(["Kim|co-organiser|you", "Alex Martin|owner", "Sam Rivera|co-organiser"]);
  });

  it("marks the owner's partner, named by the wedding when their account has no name", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("sam"), collab("jo")],
      partner: { collaboratorId: "sam", name: "Sam" },
      me: { id: "user-owner", email: "alex@example.com", name: "Alex" },
    });
    expect(members.map((m) => [m.name, m.isPartner])).toEqual([["Alex", false], ["Sam", true], ["jo@example.com", false]]);
  });

  it("names you by your profile, by your email when you have no name", () => {
    const withName = teamMembers({
      ...base,
      collaborators: [collab("kim")],
      me: { id: "user-kim", email: "kim@example.com", name: "Kim Lee" },
    });
    expect(withName[0]).toMatchObject({ name: "Kim Lee", isYou: true });

    const noName = teamMembers({
      ...base,
      collaborators: [collab("kim")],
      me: { id: "user-kim", email: "kim@example.com", name: "  " },
    });
    expect(noName[0]).toMatchObject({ name: "kim@example.com", isYou: true });
  });

  it("falls back to partner_one when the owner's name is unknown", () => {
    const members = teamMembers({
      ...base,
      ownerName: null,
      collaborators: [collab("kim")],
      me: { id: "user-kim", email: "kim@example.com", name: null },
    });
    expect(members[1]).toMatchObject({ key: "owner", name: "Alex", isYou: false });
  });

  it("recognises a pending invite to your address as you, case aside", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("sam"), collab("kim", { status: "pending", user_id: null, email: "Kim@Example.com" })],
      me: { id: "user-kim", email: "kim@example.com", name: null },
    });
    expect(summary(members)).toEqual(["Kim@Example.com|pending|you", "Alex Martin|owner", "sam@example.com|co-organiser"]);
  });

  it("marks exactly one row as you", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("a"), collab("b"), collab("c")],
      me: { id: "user-b", email: "b@example.com", name: null },
    });
    expect(members.filter((m) => m.isYou).map((m) => m.key)).toEqual(["b"]);
  });

  it("marks nobody when you are not on the list", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("a")],
      me: { id: null, email: null, name: null },
    });
    expect(members.some((m) => m.isYou)).toBe(false);
    expect(members[0].key).toBe("owner");
  });

  it("carries each person's email, the owner's from get_wedding_owner", () => {
    const members = teamMembers({
      ...base,
      collaborators: [collab("sam", { profile_full_name: "Sam Rivera" })],
      me: { id: "user-sam", email: "sam@example.com", name: null },
    });
    expect(members.map((m) => [m.key, m.email])).toEqual([
      ["sam", "sam@example.com"],
      ["owner", "alex@example.com"],
    ]);
  });

  it("gives the owner your session email when you are the owner", () => {
    const members = teamMembers({
      ...base,
      ownerEmail: null,
      collaborators: [],
      me: { id: "user-owner", email: "me@example.com", name: "Alex" },
    });
    expect(members[0].email).toBe("me@example.com");
  });

  it("leaves the owner's email empty when it is unknown", () => {
    const members = teamMembers({
      ...base,
      ownerEmail: null,
      collaborators: [collab("kim")],
      me: { id: "user-kim", email: "kim@example.com", name: null },
    });
    expect(members[1]).toMatchObject({ key: "owner", email: null });
  });
});

describe("teamEmailLine", () => {
  it("shows the email under a name", () => {
    expect(teamEmailLine({ name: "Sam Rivera", email: "sam@example.com" })).toBe("sam@example.com");
  });

  it("does not repeat the email when it already is the name", () => {
    expect(teamEmailLine({ name: "Sam@Example.com ", email: "sam@example.com" })).toBeNull();
  });

  it("shows nothing without an email", () => {
    expect(teamEmailLine({ name: "Alex", email: null })).toBeNull();
  });
});
