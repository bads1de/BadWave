import { cache } from "react";
import { createClient } from "@/libs/supabase/server";

/**
 * 同一リクエスト内の Server Components / Server Actions 間で
 * supabase.auth.getUser() の結果をメモ化する。
 */
export const getServerUser = cache(async () => {
  const supabase = await createClient();
  return supabase.auth.getUser();
});
