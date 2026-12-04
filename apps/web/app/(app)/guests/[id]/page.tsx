"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { ChevronLeft } from "@/components/icons";
import { useGuestRecord } from "./useGuestRecord";
import { RecordHeader } from "./RecordHeader";
import { InviteSection } from "./InviteSection";
import { RsvpSection } from "./RsvpSection";
import { FormsSection } from "./FormsSection";
import { RelationshipsSection } from "./RelationshipsSection";
import { DetailsForm } from "./DetailsForm";

/**
 * A guest's record: the one page about one person. Their link and how it
 * reaches them, their reply as the couple records it, what they answered,
 * who they come with, and their details. Each section lives in a sibling
 * file; this page loads the data (useGuestRecord) and lays them out.
 */
export default function GuestDetailPage() {
  const t = useT();
  const id = useParams<{ id: string }>()?.id;
  const { wedding } = useWedding();
  const rec = useGuestRecord(wedding?.id, id);
  const { guest } = rec;

  if (guest === undefined || !wedding) {
    return (
      <main className="u-main ds ds-wide">
        <div className="ds-narrow" aria-busy="true">
          <span className="ds-skeleton" style={{ display: "block", height: 40, maxWidth: 260, marginBottom: 20 }} />
          <span className="ds-skeleton" style={{ display: "block", height: 140 }} />
        </div>
      </main>
    );
  }
  if (!guest) {
    return (
      <main className="u-main ds ds-wide">
        <div className="ds-narrow">
          <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start" }}>
            <Link href="/guests" className="ds-back" aria-label={t.guests.record.back}>
              <ChevronLeft stroke="currentColor" />
            </Link>
            <h1 className="ds-h1" style={{ fontSize: 30 }}>
              {t.guests.record.notFound}
            </h1>
          </header>
        </div>
      </main>
    );
  }

  const patch = (p: Partial<typeof guest>) => rec.setGuest((prev) => (prev ? { ...prev, ...p } : prev));
  const formAnswers = rec.formAnswers;

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <RecordHeader guest={guest} onSaved={patch} />
        <InviteSection guest={guest} wedding={wedding} onGuestChanged={rec.setGuest} />
        <RsvpSection
          key={`rsvp-${guest.id}`}
          guest={guest}
          allowMaybe={wedding.allow_rsvp_maybe === true}
          rsvpForms={formAnswers?.filter(({ form }) => form.kind === "rsvp") ?? null}
          dependents={rec.dependents}
          onSaved={(rsvps) => patch({ rsvps })}
        />
        <FormsSection
          guest={guest}
          forms={formAnswers?.filter(({ form }) => form.kind === "custom") ?? null}
          failed={rec.formAnswersFailed}
          dependents={rec.dependents}
        />
        <RelationshipsSection
          guest={guest}
          weddingId={wedding.id}
          links={rec.links}
          linksFailed={rec.linksFailed}
          otherGuests={rec.otherGuests}
          allGroups={rec.allGroups}
          onCreateGroup={rec.createGroup}
          onChanged={async (others) => {
            await rec.reloadLinks();
            if (others) await rec.reloadOthers();
          }}
        />
        <DetailsForm
          key={`details-${guest.id}`}
          guest={guest}
          wedding={wedding}
          allGroups={rec.allGroups}
          rooms={rec.rooms}
          tables={rec.tables}
          onCreateGroup={rec.createGroup}
          onSaved={patch}
          onReload={rec.reloadGuest}
        />
      </div>
    </main>
  );
}
