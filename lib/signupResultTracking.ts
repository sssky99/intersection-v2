import { analyticsSessionId } from "./analytics";
import { createClient } from "./supabase/client";

export function recordSignupResultStep(resultId: string | undefined, step: "view" | "save") {
  if (!resultId) return;
  const sessionId = analyticsSessionId();
  async function record() {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { error } = await createClient({ timeoutMs: 2500 }).rpc("record_signup_result_step", {
          p_result_id: resultId, p_session_id: sessionId, p_step: step,
        });
        if (!error) return;
      } catch { /* A transient tracking failure must not interrupt signup. */ }
    }
  }
  void record();
}
