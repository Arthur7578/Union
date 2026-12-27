/** Where the guest preview was opened from when nothing says otherwise. */
export const PREVIEW_HOME = "/guests/modules";

/** The preview, opened in its own tab from `path`: closing it leads back there. */
export const previewHrefFrom = (path: string) => `/guest/preview?from=${encodeURIComponent(path)}`;

/**
 * Where "Close" leads when there is no page to go back to (the preview has its
 * own tab): the screen named by `?from=`, only ever one of the Guests screens.
 */
export function previewExit(search: string): string {
  const from = new URLSearchParams(search).get("from");
  return from && /^\/guests(\/[\w-]+)*$/.test(from) ? from : PREVIEW_HOME;
}
