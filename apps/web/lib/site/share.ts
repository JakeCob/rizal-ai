import type { Metadata } from "next";

/**
 * What a shared link shows (plan 030, D57): when the site's address is
 * pasted into a post or a message, the other site reads a few tags from the
 * page's head and builds a small card from them: a picture, a title, a line
 * of text. Without the tags the card is a bare address.
 *
 * For a reader who knows Python better: Next.js writes the head from a
 * `metadata` object that a layout exports. A layout's object applies to its
 * page and every page under it, and a page's own layout can replace parts of
 * it. Two things are easy to get wrong, and this file exists so they are
 * written once:
 * - the tags for a preview (`openGraph`, `twitter`) do not follow the page's
 *   `title` by themselves, and a layout that sets `openGraph` replaces the
 *   whole of its parent's, the picture included. So each page's layout
 *   builds its metadata with `pageMeta`, which fills all of it in.
 * - a preview's picture must be a full address, with the site's name in it:
 *   the site that builds the card fetches the picture itself. `metadataBase`
 *   is what Next.js puts in front of "/share/rizalai.jpg".
 *
 * The words are English, as everything the server sends is
 * (docs/tech-debt.md, item 63).
 */

/** The site's public address. NEXT_PUBLIC_SITE_URL replaces it if the site ever moves to a name of its own. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://rizal-ai.vercel.app";
export const SITE_NAME = "RizalAI";
const SITE_DESCRIPTION = "The works and life of José Rizal, one short chapter at a time.";

/** The one picture every preview shows: the owner's logo on navy, 1200 by 630 (scripts/render-logo.cjs). */
export const SHARE_PICTURE = {
  url: "/share/rizalai.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "The RizalAI logo: José Rizal in front of a gold sun, on navy",
};

function preview(title: string, description: string, path: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", siteName: SITE_NAME, title, description, url: path, images: [SHARE_PICTURE] },
    // "summary_large_image" asks for the wide card with the picture on top.
    twitter: { card: "summary_large_image", title, description, images: [SHARE_PICTURE] },
  };
}

/** The root layout's part: the site's own title, description and preview, which a lesson and practice keep. */
export const siteMeta: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  ...preview(SITE_NAME, SITE_DESCRIPTION, "/"),
};

/**
 * A page's metadata: its name in the tab (the root's template adds the
 * site's name), its own description, and a preview that says both.
 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return { title, description, ...preview(`${title} | ${SITE_NAME}`, description, path) };
}
