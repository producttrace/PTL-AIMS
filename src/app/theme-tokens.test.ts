import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Keeps DESIGN.md's contrast table honest: reads the real tokens from
 * globals.css and fails if any pairing drops below WCAG AA.
 */

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function tokensFor(selector: ":root" | ".dark"): Record<string, string> {
  const escaped = selector.replace(".", "\\.");
  const block = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!block) throw new Error(`No ${selector} block in globals.css`);
  const tokens: Record<string, string> = {};
  for (const [, name, value] of block[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    tokens[name] = value.trim();
  }
  return tokens;
}

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) throw new Error(`Expected a 6-digit hex colour, got "${hex}"`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The colour of `fg` at `alpha` laid over `bg`, as `bg-state-good/10` renders. */
function tint(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  return fg.map((c, i) => Math.round(c * alpha + bg[i] * (1 - alpha))) as Rgb;
}

const WHITE: Rgb = [255, 255, 255];
const AA_TEXT = 4.5;
const AA_UI = 3;

for (const theme of [":root", ".dark"] as const) {
  const t = tokensFor(theme);
  const c = (name: string) => hexToRgb(t[name]);
  const label = theme === ":root" ? "light" : "dark";

  describe(`${label} theme contrast`, () => {
    const textPairs: Array<[string, Rgb, Rgb]> = [
      ["foreground / background", c("foreground"), c("background")],
      ["muted-foreground / background", c("muted-foreground"), c("background")],
      ["muted-foreground / muted", c("muted-foreground"), c("muted")],
      ["primary-foreground / primary", c("primary-foreground"), c("primary")],
      ["white / brand-red", WHITE, c("brand-red")],
      ["brand-red-text / background", c("brand-red-text"), c("background")],
      ["brand-ink / brand-yellow", c("brand-ink"), c("brand-yellow")],
      ...(["state-good", "state-caution", "state-info", "destructive"] as const).map(
        (s) =>
          [`${s} on its 10% tint`, c(s), tint(c(s), c("background"), 0.1)] as [
            string,
            Rgb,
            Rgb,
          ],
      ),
    ];

    it.each(textPairs)("%s meets AA for text (4.5:1)", (_name, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("focus ring meets AA for UI (3:1)", () => {
      expect(contrast(c("ring"), c("background"))).toBeGreaterThanOrEqual(AA_UI);
    });
  });
}
