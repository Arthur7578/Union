import { useRef } from "react";
import type { FairePartLines } from "@/lib/fairePart";
import { useFitToBox } from "./useFitToBox";

interface FairePartFacesProps {
  partnerOne?: string | null;
  partnerTwo?: string | null;
  /** What each line says; an empty line is left out. */
  lines: FairePartLines;
  /** Both sides stacked for the opening sequence (the back starts hidden), or one side shown flat. */
  side?: "both" | "front" | "back";
  /** Tells whether a side's text still does not fit the card once it is as small as it may get. */
  onOverflow?: (side: "front" | "back", overflows: boolean) => void;
}

/**
 * How far the text may shrink to fit its side of the card, and how far the back
 * may grow when it has room to spare (a factor on the stylesheet's sizes). The
 * front never grows: only its free lines (the intro, the dates, the place)
 * shrink, the names stay as they are.
 */
const BACK_FIT = { min: 0.8, max: 1.12 };
const FRONT_FIT = { min: 0.72, max: 1 };

/**
 * The two printed sides of the faire-part card. Shared by the guest's opening
 * sequence (which turns the card over) and the organiser's preview (which lays
 * both sides out flat). The `data-id`s and classes are what the sequence and
 * the stylesheet hook onto. The text is fitted to the card: the couple's own
 * wording can be longer than the default, and the card does not grow.
 */
export function FairePartFaces({ partnerOne, partnerTwo, lines, side = "both", onOverflow }: FairePartFacesProps) {
  const frontRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const text = JSON.stringify(lines);
  useFitToBox(frontRef, FRONT_FIT, onOverflow && ((over) => onOverflow("front", over)), `${text}|${partnerOne}|${partnerTwo}`);
  useFitToBox(backRef, BACK_FIT, onOverflow && ((over) => onOverflow("back", over)), text);

  const back: Array<[keyof FairePartLines, string]> = [
    ["greeting", "greet"],
    ["moments", ""],
    ["invite", ""],
    ["hope", ""],
    ["closing", ""],
    ["signature", "sign"],
  ];
  return (
    <>
      {side !== "back" && (
        <section className="side recto" data-id="recto" ref={frontRef}>
          <div>
            <h2 className="names">
              {partnerOne}
              {partnerOne && partnerTwo ? <b>&amp;</b> : null}
              {partnerTwo}
            </h2>
            {lines.front_intro ? <p className="joy">{lines.front_intro}</p> : null}
          </div>
          <div>
            {lines.front_dates ? <p className="when">{lines.front_dates}</p> : null}
            {lines.front_place ? <p className="where">{lines.front_place}</p> : null}
          </div>
        </section>
      )}
      {side !== "front" && (
        <section className="side verso" data-id="verso" hidden={side === "both"}>
          <div className="verso-in" ref={backRef}>
            {back.map(([slot, cls]) =>
              lines[slot] ? (
                <p key={slot} className={`${cls} line`.trim()}>
                  {lines[slot]}
                </p>
              ) : null,
            )}
          </div>
        </section>
      )}
    </>
  );
}
