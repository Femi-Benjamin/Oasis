import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DARK_THEME, LIGHT_THEME } from "@/theme/tokens";

function contrastRatio(first: string, second: string): number {
  const luminance = (color: string) => {
    const channels = color.slice(1).match(/../g)!.map((value) => parseInt(value, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  };
  const a = luminance(first); const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("Theme tokens", () => {
  it("keeps macro colors distinct and key text/control pairs above AA contrast", () => {
    assert.notEqual(LIGHT_THEME.colors.calories, LIGHT_THEME.colors.carbs);
    assert.notEqual(DARK_THEME.colors.calories, DARK_THEME.colors.carbs);
    assert.ok(contrastRatio(LIGHT_THEME.colors.textSecondary, LIGHT_THEME.colors.background) >= 4.5);
    assert.ok(contrastRatio(DARK_THEME.colors.textSecondary, DARK_THEME.colors.background) >= 4.5);
    assert.ok(contrastRatio(LIGHT_THEME.colors.success, LIGHT_THEME.colors.surfaceSecondary) >= 4.5);
    assert.ok(contrastRatio(DARK_THEME.colors.success, DARK_THEME.colors.card) >= 4.5);
    assert.ok(contrastRatio(LIGHT_THEME.colors.onPrimary, LIGHT_THEME.colors.water) >= 4.5);
    assert.ok(contrastRatio(DARK_THEME.colors.onPrimary, DARK_THEME.colors.water) >= 4.5);
    assert.ok(contrastRatio(LIGHT_THEME.colors.overTarget, LIGHT_THEME.colors.card) >= 3);
    assert.ok(contrastRatio(DARK_THEME.colors.overTarget, DARK_THEME.colors.card) >= 3);
  });
});
