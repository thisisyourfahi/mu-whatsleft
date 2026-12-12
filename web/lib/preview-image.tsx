import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { headingSize, PREVIEW_COLORS, PREVIEW_SIZE } from "./preview";

/*
 * Draws a link's preview picture: a paper label on cork.
 *
 * The drawing tool (next/og) knows only part of CSS: flexbox, no Tailwind, no
 * noise filters. So the cork is a picture, made from the same noise as `.cork`
 * in globals.css, and the font is a file, as it can't read the site's own.
 * next.config.ts makes sure both are sent along when the site is deployed.
 */

type Preview = {
  heading: string;
  line: string;
  /** Adds the site's name in the corner, for when the heading isn't it. */
  siteName?: boolean;
};

export async function previewImage({ heading, line, siteName = false }: Preview): Promise<Response> {
  const [font, cork] = await Promise.all([
    readFile(join(process.cwd(), "assets/courier-prime/CourierPrime-Bold.ttf")),
    readFile(join(process.cwd(), "assets/cork.jpg")),
  ]);
  const { paper, ink } = PREVIEW_COLORS;
  const shadow = "0 4px 6px rgba(40, 20, 0, 0.25), 0 16px 36px rgba(40, 20, 0, 0.3)";

  const drawn = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 44,
          backgroundImage: `url(data:image/jpeg;base64,${cork.toString("base64")})`,
          fontFamily: "Courier Prime",
          fontWeight: 700,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            maxWidth: 1060,
            padding: "48px 56px 36px",
            borderRadius: 8,
            background: paper,
            color: ink,
            boxShadow: shadow,
            transform: "rotate(-1.5deg)",
            fontSize: headingSize(heading),
            lineHeight: 1.1,
            textAlign: "center",
            wordBreak: "break-word",
          }}
        >
          {heading}
        </div>
        <div
          style={{
            display: "flex",
            padding: "22px 36px 16px",
            borderRadius: 8,
            background: ink,
            color: paper,
            boxShadow: shadow,
            fontSize: 46,
            lineHeight: 1.1,
          }}
        >
          {line}
        </div>
        {siteName && (
          <div
            style={{
              position: "absolute",
              right: 36,
              bottom: 32,
              display: "flex",
              padding: "12px 18px 8px",
              borderRadius: 6,
              background: paper,
              color: ink,
              boxShadow: shadow,
              fontSize: 32,
              lineHeight: 1.1,
            }}
          >
            MU What’s Left
          </div>
        )}
      </div>
    ),
    { ...PREVIEW_SIZE, fonts: [{ name: "Courier Prime", data: font, weight: 700, style: "normal" }] },
  );

  // As drawn it's a PNG of about 1.5 MB, because of the cork; WhatsApp skips
  // pictures that big. As a JPEG it's a tenth of that.
  const jpeg = await sharp(await drawn.arrayBuffer()).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      // Short, so a renamed board's next link shows the new name.
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}

/** The picture for every page without its own, and for addresses with no board. */
export const sitePreview = () =>
  previewImage({ heading: "MU What’s Left", line: "Everything your batch still has due" });
