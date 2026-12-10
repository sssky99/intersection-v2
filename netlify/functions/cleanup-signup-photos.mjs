import { createClient } from "@supabase/supabase-js";

export const config = { schedule: "*/10 * * * *" };

export default async () => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const queue = db.from("unlinked_signup_photo_cleanup");
  const { data, error } = await queue.select("storage_path").order("queued_at").limit(40);
  if (error) throw error;
  const paths = data.map(row => row.storage_path);
  if (!paths.length) return;
  const removed = await db.storage.from("profile-photos").remove(paths);
  if (removed.error) throw removed.error;
  const acknowledged = await queue.delete().in("storage_path", paths);
  if (acknowledged.error) throw acknowledged.error;
};
