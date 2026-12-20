import type { MetadataRoute } from "next";
import { BRAND_HEX } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PTL Asset Identification and Management System",
    short_name: "PTL AIMS",
    description: "Identify, verify, track and manage assets with permanent IDs and QR labels.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: BRAND_HEX.white,
    theme_color: BRAND_HEX.ink,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
