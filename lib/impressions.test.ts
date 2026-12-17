import { expect, it } from "vitest";
import { normalizeImpressions } from "./impressions";

it("allows older clients to skip impressions and accepts up to three distinct tags", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  expect(normalizeImpressions(undefined)).toEqual({});
  expect(normalizeImpressions({ [id]: [0, 6, 11] })).toEqual({ [id]: [0, 6, 11] });
  for (const invalid of [[], [6, 6], [0, 1, 2, 3], [-1], [12], ["2"], [0.5]]) {
    expect(normalizeImpressions({ [id]: invalid })).toBeNull();
  }
  expect(normalizeImpressions({ stranger: [2] })).toBeNull();
});
