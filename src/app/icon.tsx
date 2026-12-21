import { ImageResponse } from "next/og";
import { BRAND_HEX } from "@/lib/brand";
import { logoDataUrl } from "@/lib/brand-logo";

/*
 * App icons and favicon, generated at build time from public/brand/ptl-logo.png.
 * Served at /icon/32, /icon/192 and /icon/512; the manifest uses 192 and 512.
 * The logo sits on white with a margin, inside the safe zone of maskable icons.
 */

const SIZES = [32, 192, 512] as const;

export function generateImageMetadata() {
  return SIZES.map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: "image/png",
  }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  // Favicons are tiny: use the whole square. App icons leave room for masks.
  const logo = Math.round(size * (size <= 32 ? 1 : 0.74));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND_HEX.white }}>
        <img src={await logoDataUrl()} width={logo} height={logo} alt="" />
      </div>
    ),
    { width: size, height: size },
  );
}
