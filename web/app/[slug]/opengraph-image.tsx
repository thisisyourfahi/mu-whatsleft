import { PREVIEW_SIZE, previewTitle } from "@/lib/preview";
import { previewImage, sitePreview } from "@/lib/preview-image";
import { isValidSlug } from "@/lib/slug";
import { getThreadBySlug } from "@/lib/threads";

// A board's preview picture: its name on cork.
export const alt = "A batch's board on MU What's Left";
export const size = PREVIEW_SIZE;
export const contentType = "image/jpeg";

export default async function BoardPreview({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.toLowerCase();
  const thread = isValidSlug(slug) ? await getThreadBySlug(slug) : null;
  if (!thread) return sitePreview();
  return previewImage({ heading: previewTitle(thread), line: "See what’s left", siteName: true });
}
