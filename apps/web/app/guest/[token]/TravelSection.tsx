"use client";

import { useState } from "react";
import { Flow, type FlowStep } from "@/components/guest/flow/Flow";
import { FlowChoices, FlowLongText, FlowText } from "@/components/guest/flow/fields";
import { OliveBranch } from "@/components/guest/OliveBranch";
import { shortDate } from "@/lib/dateLabels";
import { useLocale } from "@/lib/i18n/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { SectionHead } from "./SectionHead";

/** How a trip is made; its words are `travelFlow.methods`. */
type Method = "driving" | "rental" | "ride";

type Trip = {
  id: string;
  name: string;
  from: string;
  /** "YYYY-MM-DD", or null when the wedding has no date yet. */
  day: string | null;
  method: Method;
  seats: number;
  notes: string;
};

/** The day before a day, both "YYYY-MM-DD". */
const dayBefore = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** The example trips the board starts with (a real board: #109), in the
 *  guest's language and around the wedding's own date. */
export function sampleTrips(samples: Dictionary["travelFlow"]["samples"], firstDay: string | null): Trip[] {
  const eve = firstDay && dayBefore(firstDay);
  return [
    { id: "match-1", name: "Julie & Thomas", day: eve, method: "driving", seats: 3, ...samples.lyon },
    { id: "match-2", name: "Emma Roussel", day: firstDay, method: "rental", seats: 2, ...samples.airport },
    { id: "match-3", name: "Michael Chen", day: firstDay, method: "ride", seats: 0, ...samples.paris },
  ];
}

/** Sharing one's own trip on the board, one question at a time. */
function ShareTravelFlow({
  onPublish,
  onClose,
}: {
  onPublish: (trip: { from: string; method: Method; seats: string; notes: string }) => void;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const copy = t.travelFlow;
  const [from, setFrom] = useState("");
  const [method, setMethod] = useState<Method | null>(null);
  const [seats, setSeats] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const driving = method === "driving" || method === "rental";

  const steps: FlowStep[] = [
    {
      key: "intro",
      kind: "intro",
      before: <OliveBranch className="tf-ornament" />,
      title: copy.intro,
      description: copy.introBody,
      body: <p className="tf-meta">{t.guestFlow.duration(1)}</p>,
    },
    {
      key: "from",
      title: copy.from,
      body: <FlowText value={from} onChange={setFrom} placeholder={copy.fromPlaceholder} />,
      valid: from.trim() !== "",
    },
    {
      key: "method",
      title: copy.method,
      body: (
        <FlowChoices
          options={[
            { id: "driving", label: copy.driving },
            { id: "rental", label: copy.rental },
            { id: "ride", label: copy.lookingForRide },
          ]}
          value={method}
          onChange={(id) => {
            setMethod(id as Method);
            if (id === "ride") setSeats(null);
          }}
        />
      ),
      valid: method !== null,
      hideOk: method === null,
    },
  ];
  if (driving) {
    steps.push({
      key: "seats",
      title: copy.seats,
      body: (
        <FlowChoices
          options={["0", "1", "2", "3", "4"].map((n) => ({ id: n, label: n === "4" ? "4+" : n }))}
          value={seats}
          onChange={setSeats}
        />
      ),
      valid: seats !== null,
      hideOk: seats === null,
    });
  }
  steps.push(
    {
      key: "notes",
      title: copy.notes,
      description: t.guestFlow.optional,
      body: <FlowLongText value={notes} onChange={setNotes} placeholder={copy.notesPlaceholder} />,
      okLabel: copy.publish,
      onNext: () => onPublish({ from: from.trim(), method: method ?? "driving", seats: seats ?? "0", notes }),
    },
    {
      key: "end",
      kind: "end",
      before: <OliveBranch className="tf-ornament" />,
      title: copy.thanks,
      description: copy.thanksBody,
      okLabel: t.guestFlow.back,
      onNext: () => {
        onClose();
        return false;
      },
    },
  );

  return <Flow label={copy.intro} steps={steps} onClose={onClose} />;
}

/** Travel & carsharing board: other guests' trips, and sharing one's own. */
export function TravelSection({ guestName, firstDay }: { guestName: string; firstDay: string | null }) {
  const { t, locale } = useLocale();
  const copy = t.travelFlow;
  // The guest's own trips; the examples are read each time, so they follow the language.
  const [own, setOwn] = useState<Trip[]>([]);
  const [asked, setAsked] = useState<string[]>([]);
  const trips = [...own, ...sampleTrips(copy.samples, firstDay)];
  const [requested, setRequested] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const requestContact = (matchId: string) => {
    setAsked((prev) => [...prev, matchId]);
    setRequested(matchId);
  };

  return (
    <>
      <SectionHead title={copy.title} lead={copy.lead} />

      <div className="gh-center">
        <button type="button" className="gh-btn" onClick={() => setSharing(true)}>
          {copy.open}
        </button>
      </div>

      {trips.length > 0 ? (
        <ul className="gh-list">
          {trips.map((match) => (
            <li key={match.id} className="gh-card">
              <h3 className="gh-card-title">{match.name}</h3>
              <p className="gh-card-meta">
                {copy.leaving(match.from, shortDate(match.day, locale))}
              </p>
              <p className="gh-card-body">{match.notes}</p>
              <p className="gh-card-meta">
                {copy.methods[match.method]}
                {match.seats > 0 ? ` · ${copy.seatsOpen(match.seats)}` : ""}
              </p>
              <div className="gh-card-actions">
                {asked.includes(match.id) ? (
                  <p className="gh-status">{copy.asked}</p>
                ) : (
                  <button
                    type="button"
                    className="gh-btn gh-btn--small gh-btn--ghost"
                    onClick={() => requestContact(match.id)}
                  >
                    {copy.ask}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="gh-empty">{copy.none}</p>
      )}

      {sharing && (
        <ShareTravelFlow
          onClose={() => setSharing(false)}
          onPublish={(trip) =>
            setOwn((prev) => [
              {
                id: `match-custom-${Date.now()}`,
                name: guestName,
                from: trip.from,
                day: firstDay,
                method: trip.method,
                seats: Number(trip.seats),
                notes: trip.notes.trim() || copy.defaultNote,
              },
              ...prev,
            ])
          }
        />
      )}

      {requested && (
        <div className="gh-dialog-scrim" onClick={() => setRequested(null)}>
          <div
            className="gh-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gh-request-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="gh-request-title" className="gh-card-title">
              {copy.sent}
            </h3>
            <p className="gh-card-body">
              {copy.sentBody}
            </p>
            <button type="button" className="gh-btn" onClick={() => setRequested(null)} autoFocus>
              {t.common.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
