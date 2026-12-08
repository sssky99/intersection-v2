import type { StoredAnswerRow } from "@/types/question";
import type { Gender } from "@/types/user";
import { signupQuestionnaireVersion } from "@/data/localSignupQuestions";

const DRAFT_KEY = "intersection-guest-onboarding-v17";
const PHOTO_DATABASE = "intersection-guest-onboarding";
const PHOTO_STORE = "draft-files";
const PHOTO_KEY = "profile-photo";

export type GuestBasicInfo = {
  name: string;
  phone: string;
  gender: Gender;
  birthYear: string;
  birthDate: string;
  mbti: string;
};

export type GuestOnboardingDraft = {
  version: 5;
  questionnaireVersion: string;
  id: string;
  phase: "guide" | "questions" | "result" | "auth";
  answers: StoredAnswerRow[];
  profile: GuestBasicInfo;
  resultId?: string;
  returnMeetingDate?: string;
  updatedAt: string;
};

type StoredPhoto = {
  draftId: string;
  blob: Blob;
  name: string;
  type: string;
  lastModified: number;
};

export const emptyGuestBasicInfo: GuestBasicInfo = {
  name: "",
  phone: "",
  gender: "",
  birthYear: "",
  birthDate: "",
  mbti: "",
};

export function emptyGuestOnboardingDraft(): GuestOnboardingDraft {
  return {
    version: 5,
    questionnaireVersion: signupQuestionnaireVersion,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    phase: "guide",
    answers: [],
    profile: { ...emptyGuestBasicInfo },
    updatedAt: new Date().toISOString(),
  };
}

function isStoredAnswerRow(value: unknown): value is StoredAnswerRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<StoredAnswerRow>;
  return Number.isInteger(row.question_order);
}

function profileFromUnknown(value: unknown): GuestBasicInfo {
  if (!value || typeof value !== "object") return { ...emptyGuestBasicInfo };
  const profile = value as Partial<GuestBasicInfo>;
  return {
    name: typeof profile.name === "string" ? profile.name : "",
    phone: typeof profile.phone === "string" ? profile.phone : "",
    gender:
      profile.gender === "남성" || profile.gender === "여성"
        ? profile.gender
        : "",
    birthYear:
      typeof profile.birthYear === "string" ? profile.birthYear : "",
    birthDate:
      typeof profile.birthDate === "string" ? profile.birthDate : "",
    mbti: typeof profile.mbti === "string" ? profile.mbti : "",
  };
}

export function loadGuestOnboardingDraft(): GuestOnboardingDraft {
  if (typeof window === "undefined") return emptyGuestOnboardingDraft();

  try {
    const stored =
      window.localStorage.getItem(DRAFT_KEY) ??
      window.sessionStorage.getItem(DRAFT_KEY);
    const parsed = JSON.parse(stored ?? "null") as
      | Partial<GuestOnboardingDraft>
      | null;
    if (!parsed || parsed.version !== 5 || parsed.questionnaireVersion !== signupQuestionnaireVersion || typeof parsed.id !== "string") {
      return emptyGuestOnboardingDraft();
    }

    return {
      version: 5,
      questionnaireVersion: signupQuestionnaireVersion,
      id: parsed.id,
      phase:
        parsed.phase === "auth" || parsed.phase === "result"
          ? parsed.phase
          : parsed.phase === "questions"
              ? "questions"
              : "guide",
      answers: Array.isArray(parsed.answers)
        ? parsed.answers.filter(isStoredAnswerRow)
        : [],
      resultId: typeof parsed.resultId === "string" ? parsed.resultId : undefined,
      profile: profileFromUnknown(parsed.profile),
      returnMeetingDate:
        typeof parsed.returnMeetingDate === "string"
          ? parsed.returnMeetingDate
          : undefined,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return emptyGuestOnboardingDraft();
  }
}

export function saveGuestOnboardingDraft(draft: GuestOnboardingDraft) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
  );
}

function openPhotoDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(PHOTO_DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PHOTO_STORE)) {
        database.createObjectStore(PHOTO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withPhotoStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await openPhotoDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(PHOTO_STORE, mode);
      const request = operation(transaction.objectStore(PHOTO_STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      request.onerror = () => reject(request.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function saveGuestProfilePhoto(file: File, draftId: string) {
  const storedPhoto: StoredPhoto = {
    draftId,
    blob: file,
    name: file.name,
    type: file.type,
    lastModified: file.lastModified,
  };
  await withPhotoStore("readwrite", (store) =>
    store.put(storedPhoto, PHOTO_KEY),
  );
}

export async function loadGuestProfilePhoto(draftId: string) {
  if (typeof window === "undefined" || !window.indexedDB) return null;
  try {
    const stored = await withPhotoStore<StoredPhoto | undefined>(
      "readonly",
      (store) => store.get(PHOTO_KEY),
    );
    if (!stored?.blob || stored.draftId !== draftId) return null;
    return new File([stored.blob], stored.name || "profile-photo", {
      type: stored.type || stored.blob.type,
      lastModified: stored.lastModified || Date.now(),
    });
  } catch {
    return null;
  }
}

export async function clearGuestOnboardingDraft() {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(DRAFT_KEY);
    window.localStorage.removeItem(DRAFT_KEY);
  }
  if (typeof window === "undefined" || !window.indexedDB) return;
  try {
    await withPhotoStore("readwrite", (store) => store.delete(PHOTO_KEY));
  } catch {
    // The text draft is already cleared; a missing IndexedDB is harmless.
  }
}
