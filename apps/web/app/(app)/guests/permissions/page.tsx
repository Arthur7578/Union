import { RsvpFormRedirect } from "../rsvp-form/RsvpFormRedirect";

/**
 * The plus-one and children defaults now live in the RSVP form's editor
 * ("Extra guests"). This route stays as a redirect so old links keep working.
 */
export default function GuestPermissionsRedirectPage() {
  return <RsvpFormRedirect />;
}
