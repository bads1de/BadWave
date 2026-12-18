import { createClient } from "@/libs/supabase/client";
import { useCallback, useMemo } from "react";
import { useUser } from "../auth/useUser";

/**
 * 再生履歴を管理するカスタムフック
 * @returns {{recordPlay: (songId: string) => Promise<void>}} 再生を記録する関数を含むオブジェクト
 */
const usePlayHistory = () => {
  const supabase = useMemo(() => createClient(), []);
  const { userDetails } = useUser();
  const userId = userDetails?.id;

  /**
   * 曲の再生を記録する関数
   * @param {string} songId - 再生された曲のID
   */
  const recordPlay = useCallback(
    async (songId: string) => {
      if (!userId || !songId) return;

      const { error } = await supabase
        .from("play_history")
        .insert({ user_id: userId, song_id: songId });

      if (error) {
        console.error("再生の記録中にエラーが発生しました:", error);
      }
    },
    [supabase, userId]
  );

  return useMemo(() => ({ recordPlay }), [recordPlay]);
};

export default usePlayHistory;
