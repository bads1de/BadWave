"use client";

import { Pulse } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { CACHE_CONFIG, CACHED_QUERIES } from "@/constants";
import getPulses from "@/actions/getPulses";

/**
 * Pulseデータを取得するカスタムフック
 *
 * Server Action を単一の情報源として利用する。
 *
 * @param initialData - サーバーから取得した初期データ（オプション）
 * @returns Pulseのリストとローディング状態
 */
const useGetPulses = (initialData: Pulse[] = []) => {
  const {
    data: pulses = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: [CACHED_QUERIES.pulse],
    queryFn: () => getPulses(),
    initialData: initialData.length > 0 ? initialData : undefined,
    staleTime: CACHE_CONFIG.staleTime,
    gcTime: CACHE_CONFIG.gcTime,
    // initialData + staleTime で初回マウント時の再取得を防ぎつつ、invalidateQueries 時は再取得可能にする
  });

  return {
    pulses,
    isLoading,
    error,
  };
};

export default useGetPulses;
