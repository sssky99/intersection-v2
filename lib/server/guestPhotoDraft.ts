import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const photoDraftLifetime = 24 * 60 * 60;
export const maxDraftBytes = 4 * 1024 * 1024;
export const draftHash = (value: string) => createHash("sha256").update(value).digest("hex");
export const photoDraftCookie = (id: string) => "signup_photo_" + id;

export function photoDraftKey(request: Request, id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  const token = new NextRequest(request.url, { headers: request.headers }).cookies.get(photoDraftCookie(id))?.value;
  return token ? { id, secret: draftHash(token) } : null;
}

export function recentDraftCutoff() {
  return new Date(Date.now() - photoDraftLifetime * 1000).toISOString();
}

export async function attachDraftPhoto(request: Request, id: unknown, userId: string) {
  const key = photoDraftKey(request, id);
  if (!key) return false;
  const admin = createAdminClient();
  // Atomically reserve the draft for this account. Retrying with the same account is safe.
  const { data, error } = await admin.from("signup_photo_drafts").update({ claimed_by: userId })
    .eq("id", key.id).eq("secret_hash", key.secret).gt("created_at", recentDraftCutoff())
    .or(`claimed_by.is.null,claimed_by.eq.${userId}`).select("image,mime").maybeSingle();
  if (error) throw error;
  if (!data) return false;
  const path = `${userId}/signup-${key.id}.${data.mime.split("/")[1]}`;
  const photos = admin.storage.from("profile-photos");
  const upload = await photos.upload(path, Buffer.from(data.image.slice(2), "hex"), { contentType: data.mime, upsert: true });
  if (upload.error) throw upload.error;
  return photos.getPublicUrl(path).data.publicUrl;
}
