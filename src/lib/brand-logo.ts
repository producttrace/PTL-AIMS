import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The PTL logo as a data URL, for icons generated with ImageResponse (which
 * cannot fetch from the app while it builds). Server and build only; cached so icons stay prerendered.
 */
export async function logoDataUrl(): Promise<string> {
  "use cache";
  const png = await readFile(join(process.cwd(), "public/brand/ptl-logo.png"));
  return `data:image/png;base64,${png.toString("base64")}`;
}
