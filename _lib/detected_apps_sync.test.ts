// Fails if gatus/detect_apps.ts or homepage/detect_apps.ts drifts from detected_apps_catalog.ts -
// i.e. someone edited the catalog without running `bun _lib/generate_detected_apps.ts`, or
// hand-edited a generated block directly. Run from the repo root: bun test _lib/detected_apps_sync.test.ts
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

import { DETECTED_APPS } from "./detected_apps_catalog";
import {
  regenerate,
  renderGatusCandidates,
  renderGatusTcpCandidates,
  renderHomepageCandidates,
  renderHomepageCategory,
  renderHomepageDescription,
  renderHomepageNonHttp,
  spliceGenerated,
} from "./generate_detected_apps";

// Normalized to \n: git's own checkout (core.autocrlf) can hand this test \r\n on Windows, which
// would otherwise fail every comparison below on line endings alone rather than real content.
function lf(s: string): string {
  return s.replace(/\r\n/g, "\n");
}

const gatusSource = lf(readFileSync("gatus/detect_apps.ts", "utf-8"));
const homepageSource = lf(readFileSync("homepage/detect_apps.ts", "utf-8"));

test("gatus/detect_apps.ts and homepage/detect_apps.ts match what the catalog would generate", () => {
  const { gatus, homepage } = regenerate(DETECTED_APPS, gatusSource, homepageSource);
  expect(gatusSource).toBe(gatus);
  expect(homepageSource).toBe(homepage);
});

test("every candidate id is unique and sorted, so the generated lists read the same way by hand", () => {
  const ids = DETECTED_APPS.map((e) => e.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b)));
});

test("rendering twice from the same catalog is stable (idempotent)", () => {
  const first = regenerate(DETECTED_APPS, gatusSource, homepageSource);
  const second = regenerate(DETECTED_APPS, first.gatus, first.homepage);
  expect(second.gatus).toBe(first.gatus);
  expect(second.homepage).toBe(first.homepage);
});

test("spliceGenerated throws on a target missing its markers, rather than silently no-op'ing", () => {
  expect(() => spliceGenerated("no markers here", "candidates", "x")).toThrow();
});

test("render helpers are pure functions of the catalog entries passed in", () => {
  const sample = [{ id: "sample-app", name: "Sample App", category: "Other", description: "A sample", protocol: "http" as const }];
  expect(renderGatusCandidates(sample)).toContain('["sample-app", "Sample App"]');
  expect(renderGatusTcpCandidates(sample)).toBe("const TCP_CANDIDATES = new Set([]);");
  expect(renderHomepageCandidates(sample)).toContain('["sample-app", "Sample App"]');
  expect(renderHomepageNonHttp(sample)).toBe("const NON_HTTP = new Set([]);");
  expect(renderHomepageCategory(sample)).toContain('"sample-app": "Other"');
  expect(renderHomepageDescription(sample)).toContain('"sample-app": "A sample"');
});
