import { profileArchetypeIds, type ProfileArchetypeId } from "./profileArchetypes";
import { haircutOptions, signupExpectations } from "./localSignupQuestions";
import type { StoredAnswerRow } from "@/types/question";

// Provisional affinities for v18. Only volunteered preferences and conversational
// choices contribute. Identity, photos and free-text risk answers are not scored.
export function classifyLocalSignup(rows: StoredAnswerRow[]): ProfileArchetypeId {
  const answers = new Map(rows.map(row => [row.question_order, row]));
  const topics = answers.get(2101)?.answer_values ?? [];
  const activities = answers.get(2103)?.answer_values ?? [];
  const likes = new Set([...topics, ...activities]);
  const likesAny = (...options: string[]) => Number(options.some(option => likes.has(option)));
  const expectation = answers.get(2105)?.answer_value;
  const wants = (index: number) => Number(expectation === signupExpectations[index]);
  const initiates = (Number(answers.get(2108)?.answer_value ?? 3) - 1) / 4;
  const reassures = Number(answers.get(2106)?.answer_value === haircutOptions[1]);
  const scores: Record<ProfileArchetypeId, number> = {
    romantic: 2 * wants(3) + likesAny("연애·관계") + reassures,
    sentimental: likesAny("음악", "음악 감상") + likesAny("영화·드라마") + reassures + 1 - initiates,
    bohemian: 2 * likesAny("여행") + likesAny("음악", "음악 감상") + wants(2),
    adventurer: 2 * likesAny("운동·스포츠", "스포츠") + likesAny("여행") + initiates,
    experientialist: 2 * wants(2) + likesAny("산책·나들이", "맛집·카페") + initiates,
    stoic: 2 * likesAny("집에서 쉬기") + likesAny("독서", "책") + 1 - initiates,
    searcher: 2 * wants(1) + likesAny("책", "독서") + 1 - initiates,
    idealist: 2 * wants(0) + likesAny("연애·관계") + reassures,
    artisan: 2 * likesAny("요리·만들기", "전시·공연") + wants(0) + likesAny("음악", "음악 감상"),
    visionary: 2 * likesAny("일·커리어") + wants(1) + initiates,
  };
  return profileArchetypeIds.reduce((best, id) => scores[id] > scores[best] ? id : best);
}
