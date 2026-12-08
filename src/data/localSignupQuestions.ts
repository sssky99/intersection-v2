import { mbtiOptions } from "./mbti";
import type { ProfileQuestion } from "@/types/question";

export const signupQuestionnaireVersion = "preferences-v18";

export const signupExpectations = [
  "취향이 통하는 사람과 좋아하는 얘기를 실컷 했을 때",
  "평소엔 만날 일 없는 사람에게 새로운 이야기를 들었을 때",
  "다 같이 웃고 떠들면서 한 주의 기분을 환기했을 때",
  "다음 참여에서도 또 만나고 싶은 사람이 생겼을 때",
  "서로 요즘 도전하는 일을 얘기하고 진심으로 응원했을 때",
];
export const groupPhotoOptions = [
  "여기서 찍자. 저기 폰 세워두면 다 나오겠는데?",
  "야, 우리 한 장만 좀 웃기게 찍자. 서로 모르는 사람인 척해 봐.",
  "우리 만날 때마다 이렇게 한 장씩 찍을까? 나중에 쭉 모아보게.",
  "아, 우리 전에 찍은 거 보여줄까? 나 아직 갖고 있어.",
];

export const haircutOptions = [
  "나는 긴 머리가 조금 더 잘 어울리는 것 같아.",
  "나는 이번 단발이 조금 더 잘 어울리는 것 같아.",
];

function scale(id: number, question: string, low: string, high: string): ProfileQuestion {
  return { id, question, category: "자기소개", type: "single_choice",
    options: ["1", "2", "3", "4", "5"], scaleMinLabel: low, scaleMaxLabel: high };
}

const directInput = { value: "other", label: "직접 입력", hasTextInput: true };

// IDs identify answers across releases. Display order is the array order.
export const localSignupQuestions: ProfileQuestion[] = [
  { id: 2101, category: "흥미", question: "어떤 얘기가 나오면 나도 모르게 말이 많아지나요?",
    type: "multi_choice", maxSelections: 3, description: "최대 3개까지 골라주세요.",
    options: ["음식·맛집", "여행", "영화·드라마", "음악", "전시·공연", "스포츠", "게임", "책", "연애·관계", "일·커리어", "일상 속 웃긴 이야기", directInput] },
  { id: 2102, category: "자기정보", question: "MBTI가 무엇인가요?", type: "single_choice", inputKind: "mbti", options: [...mbtiOptions] },
  { id: 2103, category: "흥미", question: "쉬는 날 주로 무엇을 하며 보내나요?",
    type: "multi_choice", maxSelections: 3, description: "최대 3개까지 골라주세요.",
    options: ["맛집·카페", "산책·나들이", "운동·스포츠", "전시·공연", "영화·드라마", "음악 감상", "여행", "게임", "독서", "요리·만들기", "집에서 쉬기", directInput] },
  { id: 2001, category: "자기정보", question: "이름을 알려주세요.", type: "text", inputKind: "name", placeholder: "ex) 김서연" },
  { id: 2105, category: "관계 기대", question: "교집합에 참여하게 된다면 어떤 시간이 가장 만족스러울까요?",
    type: "single_choice", description: "가장 기대되는 한 가지를 골라주세요.", options: signupExpectations },
  { id: 2106, category: "자기소개", question: "단발로 자른 친구가 물어요.\n“나 머리 어때? 솔직하게 말해줘.”",
    description: "내 눈에는 긴 머리가 조금 더 잘 어울린다면?", type: "single_choice", options: haircutOptions },
  { id: 2030, category: "자기정보", question: "성별은 무엇인가요?", type: "single_choice", options: ["남자", "여자"] },
  scale(2108, "처음 만난 사람들과 한자리에 있으면, 보통 어느 쪽에 가까운가요?", "누군가 먼저 말을 걸어오면 대화를 시작하는 편이에요.", "제가 먼저 말을 걸어 대화를 시작하는 편이에요."),
  { id: 2109, category: "자기정보", question: "현재 어떤 일을 하고 있나요?", type: "single_choice",
    options: ["학생", "교육", "IT·개발", "기획·마케팅", "디자인·예술", "미디어·콘텐츠", "의료·보건", "연구·기술", "사무·경영·금융", "영업·서비스", "생산·현장", "공공·행정", "그 밖의 분야", "현재 쉬는 중"] },
  { id: 2119, category: "자기소개", question: "오랜만에 만난 친구들과 헤어지려는데, 누가 ‘가기 전에 우리 사진 한 장 찍자!’라고 해요.",
    description: "이때 내가 할 법한 말은?", type: "single_choice", options: groupPhotoOptions },
  scale(2110, "처음 보는 사람에게도 장난을 잘 치는 편인가요?", "전혀 그렇지 않아요", "매우 그래요"),
  { id: 2029, category: "자기정보", question: "생년월일을 입력해 주세요.", type: "text", inputKind: "birthday" },
  scale(2112, "다른 사람의 불편한 기색을 잘 읽는 편인가요?", "전혀 그렇지 않아요", "매우 그래요"),
  { id: 2113, category: "흥미", question: "좋아하는 가수가 있나요?", type: "text",
    description: "여러 명이어도 좋아요.\n예: 한로로, 악동뮤지션, 아이유, 빈지노, 코르티스, 테일러 스위프트" },
  { id: 2114, category: "배경", question: "지금 살고 있는 동네는 어디인가요? 그 동네에 추천하고 싶은 맛집이 있나요?", type: "text", description: "떠오르는 맛집이 없다면 ‘없어요’라고 적어도 괜찮아요." },
  { id: 2115, category: "자기소개", question: "나에 대해 소개하기 좋은 소소한 TMI가 하나 있나요?", type: "text", description: "예: 겨울이면 붕어빵 맛집을 찾아다녀요." },
  { id: 2116, category: "자기소개", question: "친구들이 바라보는 나는 어떤 사람인가요?", type: "text" },
  { id: 2117, category: "자기소개", question: "최근에 들었을 때 기분 좋았던 칭찬이 있나요?", type: "text" },
];
