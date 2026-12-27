import { guestPaper, isGuestPageTemplate } from "@union/shared";
import { Providers } from "@/components/Providers";
import { GuestPreview } from "./GuestPreview";

/**
 * The organiser's two previews of the guest page, both under the same bar:
 *
 * - their own page, exactly as a guest opening their link for the first time
 *   sees it (`?template=` tries another look, `?paper=` a paper on trial);
 * - a look with a fictional couple's content (`?sample=1`), every part on and
 *   filled, to judge the look before anything is written.
 *
 * Nothing is written by either.
 */
export default async function GuestPreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { template, paper, sample } = await searchParams;
  return (
    <Providers>
      <GuestPreview
        look={isGuestPageTemplate(template) ? template : null}
        paper={typeof paper === "string" ? guestPaper(paper) : null}
        sample={sample === "1"}
      />
    </Providers>
  );
}
