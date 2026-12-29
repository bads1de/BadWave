import { Song } from "@/types";
import { createClient } from "@/libs/supabase/client";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CACHE_CONFIG, CACHED_QUERIES, TABLES } from "@/constants";
import { getErrorMessage } from "@/libs/utils/error";

/**
 * 指定されたIDに基づいて曲を取得するカスタムフック
 *
 * @param {string|undefined} id - 取得する曲のID
 * @returns {Object} 曲の取得状態と結果
 * @property {boolean} isLoading - データ取得中かどうか
 * @property {Song|undefined} song - 取得した曲データ
 */
const useGetSongById = (id?: string) => {
  const supabaseClient = createClient();

  const {
    isLoading,
    data: song,
    error,
  } = useQuery({
    queryKey: [CACHED_QUERIES.songById, id],
    queryFn: async (): Promise<Song | null> => {
      if (!id) {
        return null;
      }

      const { data, error } = await supabaseClient
        .from(TABLES.SONGS)
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) {
        throw new Error(`Failed to load song: ${getErrorMessage(error)}`);
      }

      // TanStack Query v5 は queryFn の undefined 返却をエラー扱いするため null を返す
      return (data as Song | null) ?? null;
    },
    staleTime: CACHE_CONFIG.staleTime,
    gcTime: CACHE_CONFIG.gcTime,
    enabled: !!id,
    //https://tanstack.com/query/v5/docs/framework/react/guides/paginated-queries
    //新しいデータが到達する前まで古いデータを表示する
    placeholderData: keepPreviousData,
  });


  return { isLoading, song: song ?? undefined, error };
};

export default useGetSongById;
