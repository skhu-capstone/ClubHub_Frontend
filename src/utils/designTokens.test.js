import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../theme.css", import.meta.url), "utf8");
const parse = (block) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
const light = parse(css.match(/:root \{([\s\S]*?)\n {2}\}/)[1]);
const dark = { ...light, ...parse(css.match(/:root\.dark \{([\s\S]*?)\n {2}\}/)[1]) };

function contrast(tokens, foreground, background) {
  const resolve = (key) => tokens[key].startsWith("var(") ? resolve(tokens[key].slice(4, -1)) : tokens[key];
  const luminance = (hex) => {
    assert.match(hex, /^#[0-9a-f]{6}$/i);
    const [r, g, b] = hex.slice(1).match(/../g).map((value) => parseInt(value, 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [high, low] = [luminance(resolve(foreground)), luminance(resolve(background))].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

for (const [mode, tokens] of Object.entries({ light, dark })) {
  test(`${mode}: common controls, notices, header and footer retain accessible contrast`, () => {
    const check = (foreground, background, minimum = 4.5) => {
      const value = contrast(tokens, `--theme-${foreground}`, `--theme-${background}`);
      assert.ok(value >= minimum, `${foreground}/${background}: ${value.toFixed(2)} < ${minimum}`);
    };
    for (const surface of ["page", "surface", "subtle", "hover"]) {
      check("text", surface);
      check("secondary", surface);
      check("control-border", surface, 3);
    }
    check("muted", "page");
    check("muted", "surface");
    check("header-text", "header");
    check("link", "accent");
    for (const action of ["primary", "primary-hover", "primary-pressed", "danger-action", "danger-hover"]) check("on-action", action);
    for (const status of ["info", "success", "warning"]) check(status, `${status}-bg`);
    check("danger-foreground", "danger-bg");
    for (const text of ["footer-text", "footer-secondary", "footer-muted", "footer-caption"]) check(text, "footer");
  });
}
