import localFont from "next/font/local";

/**
 * The guest experience's two typefaces, from the couple's stationery:
 * Exmouth (a script) for titles, EB Garamond for subtitles and text.
 *
 * Self-hosted so a guest's phone never waits on a third-party font host. The
 * Exmouth folder ships unchanged, notes included: its free licence allows
 * passing the font on only as long as nothing in that folder is changed or
 * missing. EB Garamond is under the SIL Open Font License (OFL.txt); the
 * woff2 files are the 0.016 TTFs recompressed, glyphs untouched.
 */
export const guestScript = localFont({
  src: "./exmouth/exmouth_.ttf",
  variable: "--font-guest-script",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

export const guestSerif = localFont({
  src: [
    { path: "./eb-garamond/EBGaramond12-Regular.woff2", weight: "400", style: "normal" },
    { path: "./eb-garamond/EBGaramond12-Italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-guest-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

/*
 * The medallion template's own faces (Margot's design): Cormorant Garamond
 * for display, Pinyon Script and Monsieur La Doulaise for the scripts,
 * Instrument Sans for buttons and labels. All four under the SIL Open Font
 * License (OFL.txt in each folder), latin subset from Fontsource, unchanged.
 * The carton template uses the first two as well: keep them if the medallion goes.
 * Not preloaded: a guest on the classic design never downloads them.
 */
export const medallionDisplay = localFont({
  src: [
    { path: "./cormorant-garamond/cormorant-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mdl-display",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});

export const medallionScript = localFont({
  src: "./pinyon-script/pinyon-script-latin-400-normal.woff2",
  variable: "--font-mdl-script",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});

export const medallionMonogram = localFont({
  src: "./monsieur-la-doulaise/monsieur-la-doulaise-latin-400-normal.woff2",
  variable: "--font-mdl-monogram",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});

export const medallionSans = localFont({
  src: [
    { path: "./instrument-sans/instrument-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./instrument-sans/instrument-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./instrument-sans/instrument-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mdl-sans",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
});

/** Every guest font variable, for the element that hosts the guest experience. */
export const guestFontVariables = [
  guestScript.variable,
  guestSerif.variable,
  medallionDisplay.variable,
  medallionScript.variable,
  medallionMonogram.variable,
  medallionSans.variable,
].join(" ");
