"use client";

import { Song } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { CACHED_QUERIES } from "@/constants";
import getTrendSongs from "@/actions/getTrendSongs";

/**
 * 指定された期間に基づいてトレンド曲を取得するカスタムフック
 *
 * @param {"all" | "month" | "week" | "day"} period - 取得する期間
 * @param {Song[]} initialData - サーバーから取得した初期データ
 * @returns {Object} トレンド曲の取得状態と結果
 * @property {Song[]} trends - 取得したトレンド曲のリスト
 * @property {boolean} isLoading - データ取得中かどうか
 * @property {string|null} error - エラーメッセージ
 */
const useGetTrendSongs = (
  period: "all" | "month" | "week" | "day" = "all",
  initialData: Song[] = []
) => {
  const {
    data: trends = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: [CACHED_QUERIES.trendSongs, period],
    queryFn: () => getTrendSongs(period),
    initialData:
      period === "all" && initialData.length > 0 ? initialData : undefined,
    // キャッシュ設定を直接宣言（initialData + staleTime で初回マウント時の再取得を防ぎつつ、invalidateQueries 時は再取得可能にする）
    staleTime: 1000 * 60 * 60 * 24, // 1日間
    gcTime: 1000 * 60 * 60 * 24, // 1日間
  });


  return { trends, isLoading, error };
};

export default useGetTrendSongs;
