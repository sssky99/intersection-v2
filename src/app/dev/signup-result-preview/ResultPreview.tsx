"use client";

import { useState } from "react";
import { FiftyQLandingClient } from "@/app/FiftyQLandingClient";
import { profileArchetypeIds, profileArchetypes, type ProfileArchetypeId } from "@/data/profileArchetypes";
import { MobileFrame } from "@/components/MobileFrame";
import { ProfileArchetypeResult } from "@/features/onboarding/ProfileArchetypeResult";

export function ResultPreview() {
  const [started, setStarted] = useState(false);
  const [type, setType] = useState<ProfileArchetypeId>("visionary");
  const [auth, setAuth] = useState(false);
  if (auth) return <MobileFrame><FiftyQLandingClient initialHasSeenIntro trackLandingView={false} previewPhoneOnly signupArchetype={type} authSource="guest_onboarding_complete" /></MobileFrame>;
  return <MobileFrame>{started
    ? <ProfileArchetypeResult cycle archetypeId={type} onReveal={() => {}} continueLabel="continue..."
        onContinue={() => setAuth(true)} />
    : <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-black text-white">
        <select aria-label="미리 볼 유형" value={type} onChange={event => setType(event.target.value as ProfileArchetypeId)} className="rounded-md bg-neutral-900 px-4 py-2">
          {profileArchetypeIds.map(id => <option key={id} value={id}>{profileArchetypes[id].koreanName}</option>)}
        </select>
        <button className="rounded-full border border-white/50 px-6 py-3" onClick={() => setStarted(true)}>유형 공개 연출 보기</button>
      </main>}
  </MobileFrame>;
}
