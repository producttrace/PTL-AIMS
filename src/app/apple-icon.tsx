import { ImageResponse } from "next/og";
import { BRAND_HEX } from "@/lib/brand";
import { logoDataUrl } from "@/lib/brand-logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** iOS home-screen icon: the PTL logo on white (iOS rounds the corners itself). */
export default async function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND_HEX.white }}>
        <img src={await logoDataUrl()} width={144} height={144} alt="" />
      </div>
    ),
    size,
  );
}
