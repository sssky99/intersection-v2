import { expect, it } from "vitest";
import { isDateCandidate } from "./dateSelection";

it("offers only opposite-gender participants with both genders known", () => {
  expect(isDateCandidate("여성", "남성")).toBe(true);
  expect(isDateCandidate("남성", "여성")).toBe(true);
  for (const gender of ["여성", "남성"]) {
    for (const other of [gender, "", "비공개", null, undefined]) {
      expect(isDateCandidate(gender, other)).toBe(false);
      expect(isDateCandidate(other, gender)).toBe(false);
    }
  }
});
