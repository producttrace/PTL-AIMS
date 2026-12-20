import { ImageResponse } from "next/og";
import { BRAND_HEX } from "@/lib/brand";

/*
 * App icons, generated at build time (no binary files in the repo).
 * Served at /icon/192 and /icon/512 and used by the web app manifest.
 * Placeholder PTL mark until the real logo artwork is supplied.
 */

const SIZES = [192, 512] as const;

export function generateImageMetadata() {
  return SIZES.map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: "image/png",
  }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const size = Number(await id);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_HEX.red,
          color: BRAND_HEX.white,
          fontSize: size * 0.34,
          fontWeight: 700,
          letterSpacing: -size * 0.01,
        }}
      >
        PTL
      </div>
    ),
    { width: size, height: size },
  );
}
