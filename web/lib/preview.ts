import { threadTitle } from "./slug";

/*
 * What goes on a link's preview picture (the one a group chat shows). Drawing
 * it is preview-image.tsx's job.
 *
 * Chats keep the picture they fetched when a link was shared, so nothing that
 * changes from day to day goes on it: no task count, no next deadline.
 */

/** Chats expect this size; it's also what the cork picture is. */
export const PREVIEW_SIZE = { width: 1200, height: 630 };

/** The picture's colors: the same as --paper and --ink in globals.css. */
export const PREVIEW_COLORS = { paper: "#fbf6ea", ink: "#2a1b0f" };

/*
 * The characters our font file can draw: English, most European letters and
 * common punctuation. For anything else (Bangla, emoji) the drawing tool would
 * send the text to Google or a CDN to find a font, and Bangla would still come
 * out with its letters in the wrong places.
 */
const DRAWABLE = /^[\u0020-\u007e\u00a1-\u0137–—‘’“”•…]+$/;

/** A board's name on its picture: its address if the font can't draw its title. */
export function previewTitle(thread: { title?: string; slug: string }): string {
  const title = threadTitle(thread);
  return DRAWABLE.test(title) ? title : threadTitle({ slug: thread.slug });
}

/** Letter size in pixels: shorter names are bigger, the longest take three lines. */
export function headingSize(heading: string): number {
  if (heading.length <= 14) return 112;
  return heading.length <= 26 ? 92 : 76;
}
