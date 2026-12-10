import { randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSameOriginRequest, requestClientIp } from "@/lib/requestGuards";
import { draftHash, maxDraftBytes, photoDraftCookie, photoDraftKey, photoDraftLifetime, recentDraftCutoff } from "@/lib/server/guestPhotoDraft";
import { validateProfilePhoto } from "@/lib/profilePhotoValidation";

export async function POST(request: NextRequest) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  if (!isSameOriginRequest(request)) return fail("요청 출처를 확인해 주세요.", 403);
  const size = Number(request.headers.get("content-length"));
  const type = request.headers.get("content-type") || "";
  if (size > maxDraftBytes) return fail("사진 용량이 너무 커요. 다른 사진을 선택해 주세요.", 413);
  if (validateProfilePhoto({ size, type })) return fail("지원하지 않는 사진 형식이에요.", 415);
  const reader = request.body?.getReader();
  if (!reader) return fail("사진을 다시 선택해 주세요.", 400);
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      received += value.length;
      if (received > maxDraftBytes) {
        await reader.cancel();
        return fail("사진 용량이 너무 커요. 다른 사진을 선택해 주세요.", 413);
      }
      chunks.push(value);
    }
  } catch {
    return fail("연결을 확인하고 사진을 다시 선택해 주세요.", 400);
  } finally {
    reader.releaseLock();
  }
  if (!received || (size && received !== size)) return fail("사진을 다시 선택해 주세요.", 400);
  const bytes = Buffer.concat(chunks, received);
  // Inspect the actual image before storing it, independently of its extension or HTTP type.
  try {
    const { format } = await sharp(bytes, { limitInputPixels: 100_000_000 }).metadata();
    if (!(format === type.split("/")[1] || (format === "heif" && type === "image/heic"))) throw Error();
  } catch {
    return fail("사진을 읽을 수 없어요. 다른 사진을 선택해 주세요.", 415);
  }
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const { data, error } = await createAdminClient().rpc("stage_signup_photo", {
    p_id: id, p_secret_hash: draftHash(token), p_actor_hash: draftHash(request.headers.get("x-nf-client-connection-ip") || requestClientIp(request)),
    p_mime: type, p_image: "\\x" + bytes.toString("hex"),
  });
  if (error) return fail("사진을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.", 503);
  if (!data) return fail("사진 업로드가 많아요. 잠시 후 다시 시도해 주세요.", 429);
  const response = NextResponse.json({ id });
  response.cookies.set(photoDraftCookie(id), token, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/profile/onboarding", maxAge: photoDraftLifetime });
  return response;
}

export async function GET(request: NextRequest) {
  const key = photoDraftKey(request, request.nextUrl.searchParams.get("id"));
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!key) return new Response(null, { status: 404, headers });
  const { data, error } = await createAdminClient().from("signup_photo_drafts").select("image,mime")
    .eq("id", key.id).eq("secret_hash", key.secret).gt("created_at", recentDraftCutoff()).maybeSingle();
  if (!data || error) return new Response(null, { status: error ? 503 : 404, headers });
  return new Response(new Uint8Array(Buffer.from(data.image.slice(2), "hex")), { headers: { ...headers, "Content-Type": data.mime } });
}
