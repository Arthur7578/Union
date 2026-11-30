import { RsvpFormRedirect } from "./RsvpFormRedirect";

/**
 * The RSVP form now lives under the Forms hub, as one form among several.
 * This route stays as a redirect so old links and bookmarks keep working.
 */
export default function RsvpFormRedirectPage() {
  return <RsvpFormRedirect />;
}
