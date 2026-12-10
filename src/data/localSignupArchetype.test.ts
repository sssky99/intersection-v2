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

it("treats setting up the phone as neutral, including when reading ties another interest", () => {
  const interests = answer(2101, ["연애·관계", "책"]);
  const photo = answer(2119, groupPhotoOptions[0]);
  expect(classifyLocalSignup([interests, photo])).toBe(classifyLocalSignup([interests]));
  expect(classifyLocalSignup([answer(2103, ["독서"]), photo])).toBe("stoic");
});
