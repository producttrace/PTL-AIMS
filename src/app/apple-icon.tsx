import { ImageResponse } from "next/og";
import { BRAND_HEX } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** iOS home-screen icon. Placeholder PTL mark until the real logo is supplied. */
export default function AppleIcon() {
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
          fontSize: 62,
          fontWeight: 700,
        }}
      >
        PTL
      </div>
    ),
    size,
  );
}
