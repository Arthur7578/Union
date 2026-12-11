import localFont from "next/font/local";

/**
 * The app's three typefaces, self-hosted. They used to come from
 * `next/font/google`, which downloads them from Google at every build: when
 * that download failed on a CI runner, the build failed with it. The files
 * here are the same Latin subset Google served (from Fontsource 5.3.0), so
 * nothing leaves the repo at build time or on a guest's phone.
 *
 * All three are under the SIL Open Font License (OFL.txt in each folder).
 */

/** Cormorant Garamond, the headings face. 400 and the italics are for the invitation envelope. */
export const serif = localFont({
  src: [
    { path: "./cormorant-garamond/cormorant-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./cormorant-garamond/cormorant-garamond-latin-500-italic.woff2", weight: "500", style: "italic" },
  ],
  variable: "--font-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

/** Instrument Sans, the body face (variable, weights 400 to 700). */
export const sans = localFont({
  src: "./instrument-sans/instrument-sans-latin-wght-normal.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-sans",
  display: "swap",
});

/**
 * Hanken Grotesk, design system v2's face (see DESIGN.md; variable, 100 to
 * 900). Not preloaded: only pages that have moved to it (class `ds`) download it.
 */
export const ds = localFont({
  src: "./hanken-grotesk/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-ds",
  display: "swap",
  preload: false,
});

/** The three font variables, for the root element. */
export const fontVariables = `${serif.variable} ${sans.variable} ${ds.variable}`;
