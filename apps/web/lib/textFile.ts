/**
 * The text of a spreadsheet export. Most are UTF-8, but French Excel's
 * "CSV (séparateur : point-virgule)" saves in Windows-1252: read as UTF-8,
 * every accent breaks ("Pr�nom") and the header goes unrecognised. Bytes
 * that aren't valid UTF-8 are read as Windows-1252 instead.
 */
export function decodeTextFile(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
