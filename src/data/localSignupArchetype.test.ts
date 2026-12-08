import { expect, it } from "vitest";
import { classifyLocalSignup } from "./localSignupArchetype";
import { groupPhotoOptions } from "./localSignupQuestions";
import type { StoredAnswerRow } from "@/types/question";

function answer(id: number, value: string | string[]): StoredAnswerRow {
  return { question_order: id, answer_text: null, other_text: null,
    answer_value: typeof value === "string" ? value : null,
    answer_values: Array.isArray(value) ? value : null };
}

it("uses independent questions to break a tie in total points", () => {
  const photo = answer(2119, groupPhotoOptions[3]);
  const topic = answer(2101, ["여행"]);
  expect(classifyLocalSignup([photo, topic])).toBe("sentimental");
  expect(classifyLocalSignup([photo, topic, answer(2103, ["여행"])])).toBe("bohemian");
});

it("gives the practical photo suggestion less weight than a two-point preference", () => {
  expect(classifyLocalSignup([answer(2119, groupPhotoOptions[0]), answer(2101, ["일·커리어"])])).toBe("visionary");
});
