import { beforeEach, describe, expect, it, vi } from "vitest";
import { localSignupQuestions, signupQuestionnaireVersion } from "@/data/localSignupQuestions";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ single: vi.fn(), rpc: vi.fn(), getUser: vi.fn(), attach: vi.fn() }));
vi.mock("@/lib/server/guestPhotoDraft", () => ({ attachDraftPhoto: mocks.attach, photoDraftCookie: (id: string) => "signup_photo_" + id }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: mocks.rpc, from: () => ({select: () => ({eq: () => ({single: mocks.single})})}) }) }));
vi.mock("@/lib/funnelAnalytics", () => ({ safelyRecordServerFunnelEvent: vi.fn() }));
const answers = localSignupQuestions.filter(q => !q.optional).map(q => ({
  question_order: q.id, answer_text: q.inputKind === "name" ? "김테스트" : q.inputKind === "birthday" ? "2000-02-29" : q.type === "text" ? "테스트 응답" : null,
  answer_value: q.type === "single_choice" ? q.options![0] : null,
  answer_values: q.type === "multi_choice" ? [q.inputKind === "searchable_choices" ? "직접 입력" : q.options![0]] : null,
}));
function request(rows = answers, version = signupQuestionnaireVersion as string, photoDraftId?: string) {
  return new Request("http://localhost/api/profile/onboarding/import", {method: "POST", body: JSON.stringify({ answers: rows, questionnaireVersion: version, photoDraftId })});
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "member", phone: "+821000000000", phone_confirmed_at: "2026-11-23" } } });
  mocks.single.mockResolvedValue({data:{profile_completed:false,photo_url:"photo.jpg"}});
  mocks.rpc.mockResolvedValue({data: true});
});
describe("signup after phone verification", () => {
  it("links a staged photo and the verified profile in one save", async () => {
    mocks.single.mockResolvedValue({data:{profile_completed:false,photo_url:null}});
    mocks.attach.mockResolvedValue("stored-photo");
    expect((await POST(request(undefined, undefined, "draft"))).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("complete_signup_v18_with_photo", expect.objectContaining({p_photo_url:"stored-photo", p_user_id:"member", p_photo_id:"draft"}));
  });
  it("lets a guest reselect an expired photo without saving an incomplete profile", async () => {
    mocks.attach.mockResolvedValue(false);
    expect((await POST(request(undefined, undefined, "draft"))).status).toBe(410);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("never attaches a staged photo to an already completed profile", async () => {
    mocks.single.mockResolvedValue({data:{profile_completed:true,photo_url:"original-photo"}});
    expect((await POST(request(undefined, undefined, "draft"))).status).toBe(409);
    expect(mocks.attach).not.toHaveBeenCalled();
  });
  it("stores custom choices, basic details and a type after photo registration", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("complete_signup_v18", expect.objectContaining({
      p_phone:"01000000000", p_name:"김테스트", p_gender:"남성", p_birth_date:"2000-02-29",
      p_type:(await response.json()).profileArchetypeId,
      p_answers:expect.arrayContaining([expect.objectContaining({question_order:2113, answer_text:"테스트 응답"})]),
    }));
  });
  it("rejects a signup without a saved photo", async () => {
    mocks.single.mockResolvedValue({data:{profile_completed:false,photo_url:null}});
    expect((await POST(request())).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires a verified phone before saving", async () => {
    mocks.getUser.mockResolvedValue({data:{user:{id:"member",phone:"+821000000000"}}});
    expect((await POST(request())).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects old drafts, missing required answers and invalid dates", async () => {
    for (const req of [request(answers,"preferences-v16"),request(answers.slice(1)),request(answers.map(r => r.question_order === 2029 ? {...r,answer_text:"2000-02-31"} : r))]) {
      expect((await POST(req)).status).toBe(400);
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserves an existing completed account", async () => {
    mocks.rpc.mockResolvedValue({data:false});
    expect((await POST(request())).status).toBe(409);
  });
});
