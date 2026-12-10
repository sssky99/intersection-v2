import { profileArchetypeIds, type ProfileArchetypeId } from "./profileArchetypes";
import { groupPhotoOptions, haircutOptions, signupExpectations } from "./localSignupQuestions";
import type { StoredAnswerRow } from "@/types/question";

// Provisional affinities for v18. Only volunteered preferences and conversational
// choices contribute. Identity, photos and free-text risk answers are not scored.
function scoreAnswers(answers: Map<number, StoredAnswerRow>) {
  const topics = answers.get(2101)?.answer_values ?? [];
  const activities = answers.get(2103)?.answer_values ?? [];
  const likes = new Set([...topics, ...activities]);
  const likesAny = (...options: string[]) => Number(options.some(option => likes.has(option)));
  const expectation = answers.get(2105)?.answer_value;
  const wants = (index: number) => Number(expectation === signupExpectations[index]);
  const photo = answers.get(2119)?.answer_value;
  // From the December 10 scoring revision, option 0 is neutral. Previously saved types keep their original assignment (+1 stoic under the prior rule).
  const photoBonus = (index: number) => photo === groupPhotoOptions[index] ? 2 : 0;
  const initiative = answers.get(2108)?.answer_value;
  const initiates = initiative ? (Number(initiative) - 1) / 4 : 0;
  const waits = initiative ? 1 - initiates : 0;
  const reassures = Number(answers.get(2106)?.answer_value === haircutOptions[1]);
  const scores: Record<ProfileArchetypeId, number> = {
    romantic: 2 * wants(3) + likesAny("연애·관계") + reassures,
    sentimental: photoBonus(3) + likesAny("음악", "음악 감상") + likesAny("영화·드라마") + reassures + waits,
    bohemian: photoBonus(1) + 2 * likesAny("여행") + likesAny("음악", "음악 감상") + wants(2),
    adventurer: 2 * likesAny("운동·스포츠", "스포츠") + likesAny("여행") + initiates,
    experientialist: 2 * wants(2) + likesAny("산책·나들이", "맛집·카페") + initiates,
    stoic: 2 * likesAny("집에서 쉬기") + likesAny("독서", "책") + waits,
    searcher: 2 * wants(1) + likesAny("책", "독서") + waits,
    idealist: 2 * wants(4) + 2 * wants(0) + likesAny("연애·관계") + reassures,
    artisan: Number(answers.get(2109)?.answer_value === "디자인·예술") + 2 * likesAny("요리·만들기", "전시·공연") + wants(0) + likesAny("음악", "음악 감상"),
    visionary: photoBonus(2) + 2 * likesAny("일·커리어") + wants(1) + initiates,
  };
  return scores;
}

export function classifyLocalSignup(rows: StoredAnswerRow[]): ProfileArchetypeId {
  const answers = new Map(rows.map(row => [row.question_order, row] as const));
  const scores = scoreAnswers(answers);
  const highest = Math.max(...Object.values(scores));
  const leaders = profileArchetypeIds.filter(id => scores[id] === highest);
  if (leaders.length === 1) return leaders[0];

  // Score each question independently so several choices in one answer count once.
  const byQuestion = Array.from(answers, entry => scoreAnswers(new Map([entry])));
  const support = (id: ProfileArchetypeId) => byQuestion.filter(score => score[id] > 0).length;
  return leaders.reduce((best, id) => support(id) > support(best) ? id : best);
}
