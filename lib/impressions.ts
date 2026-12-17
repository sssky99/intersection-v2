// Persisted IDs are positions. Append only.
export const impressions = [
  ["😆", "유쾌했어요"],
  ["👂", "이야기를 잘 들어줬어요"],
  ["☀️", "긍정적인 에너지가 넘쳤어요"],
  ["🫶", "배려심이 깊었어요"],
  ["💬", "대화가 잘 통했어요"],
  ["🧠", "생각이 깊었어요"],
  ["🌿", "편안했어요"],
  ["✨", "매력적이었어요"],
  ["🎨", "취향이 멋졌어요"],
  ["🙌", "리액션이 좋았어요"],
  ["🔥", "열정적이었어요"],
  ["💡", "새로운 관점을 줬어요"],
];

export type Votes = Record<string, number[]>;

export function normalizeImpressions(raw: unknown): Votes | null {
  if (raw === undefined) return {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const votes: Votes = {};
  for (const [id, choices] of Object.entries(raw)) {
    if (
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ||
      !Array.isArray(choices) ||
      !choices.length ||
      choices.length > 3 ||
      new Set(choices).size !== choices.length ||
      !choices.every(
        (n) => Number.isInteger(n) && n >= 0 && n < impressions.length,
      )
    )
      return null;
    votes[id] = choices;
  }
  return votes;
}
