/**
 * @fileoverview ユーザー認証状態を管理するためのカスタムフック
 *
 * このモジュールはSupabaseを使用した認証状態の管理と、
 * ユーザー情報の取得を行うためのコンテキストとフックを提供します。
 * TanStack Queryを使用してユーザーデータのキャッシュと再取得を最適化しています。
 */

import { UserDetails } from "@/types";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  createContext,
  useContext,
} from "react";
import { User, Session } from "@supabase/supabase-js";
import { createClient } from "@/libs/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CACHE_CONFIG, CACHED_QUERIES, TABLES } from "@/constants";
import { getErrorMessage } from "@/libs/utils/error";

const USER_QUERY_KEYS = [
  CACHED_QUERIES.userDetails,
  CACHED_QUERIES.likedSongs,
  CACHED_QUERIES.likeStatus,
  CACHED_QUERIES.playlists,
  CACHED_QUERIES.playlistSongStatus,
  CACHED_QUERIES.getTopSongs,
  CACHED_QUERIES.userStats,
] as const;

/**
 * ユーザーコンテキストの型定義
 * @typedef {Object} UserContextType
 * @property {string|null} accessToken - ユーザーの認証トークン
 * @property {User|null} user - Supabaseのユーザーオブジェクト
 * @property {UserDetails|null} userDetails - データベースから取得したユーザー詳細情報
 * @property {boolean} isLoading - ユーザー情報の読み込み状態
 */
type UserContextType = {
  accessToken: string | null;
  user: User | null;
  userDetails: UserDetails | null;
  isLoading: boolean;
};

/**
 * ユーザー情報を保持するReactコンテキスト
 * アプリケーション全体でユーザー状態を共有するために使用
 */
export const UserContext = createContext<UserContextType | undefined>(
  undefined
);

/**
 * コンテキストプロバイダーのプロパティ型
 * @interface Props
 */
export interface Props {
  children: React.ReactNode;
}

/**
 * ユーザーコンテキストプロバイダーコンポーネント
 * アプリケーション内でユーザー認証状態を管理し、子コンポーネントに提供する
 * @param {Props} props - コンポーネントのプロパティ
 */
export const MyUserContextProvider = (props: Props) => {
  // useStateの遅延初期化でクライアントを固定し、毎レンダリングで新インスタンスが生成されないようにする
  const [supabase] = useState(() => createClient());
  const queryClient = useQueryClient();
  const lastUserIdRef = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isSessionLoaded, setIsSessionLoaded] = useState(false);

  /**
   * セッション状態を監視するエフェクト
   * 初期セッションの取得と認証状態の変更を監視する
   */
  useEffect(() => {
    let cancelled = false;

    const getSession = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (error) {
          console.error("Failed to get session:", error);
          return;
        }
        lastUserIdRef.current = data.session?.user?.id ?? null;
        setSession(data.session);
        setUser(data.session?.user ?? null);
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to get session:", error);
      } finally {
        if (!cancelled) {
          setIsSessionLoaded(true);
        }
      }
    };

    getSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      const nextUserId = session?.user?.id ?? null;
      const isAccountSwitch =
        lastUserIdRef.current !== null &&
        nextUserId !== null &&
        lastUserIdRef.current !== nextUserId;

      if (event === "SIGNED_OUT" || isAccountSwitch) {
        for (const key of USER_QUERY_KEYS) {
          void queryClient.cancelQueries({ queryKey: [key] });
          queryClient.removeQueries({ queryKey: [key] });
        }
      }

      lastUserIdRef.current = nextUserId;
      setSession(session);
      setUser(session?.user ?? null);
      setIsSessionLoaded(true);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabase, queryClient]);

  /**
   * ユーザー詳細情報をデータベースから取得するクエリ
   * TanStack Queryを使用してキャッシュと再取得を最適化
   */
  const { data: userDetails, isLoading: isLoadingUserDetails } = useQuery({
    queryKey: [CACHED_QUERIES.userDetails, user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data, error } = await supabase
        .from(TABLES.USERS)
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        throw new Error(`ユーザー情報の取得に失敗しました: ${getErrorMessage(error)}`);
      }

      return data as UserDetails | null;
    },
    enabled: !!user, // ユーザーが存在する場合のみクエリを実行
    staleTime: CACHE_CONFIG.staleTime,
    gcTime: CACHE_CONFIG.gcTime,
  });

  const accessToken = session?.access_token ?? null;
  const resolvedUserDetails = userDetails ?? null;
  const isLoading = !isSessionLoaded || (Boolean(user) && isLoadingUserDetails);

  /**
   * コンテキストに提供する値の構築
   * セッション、ユーザー、詳細情報、ローディング状態を含む
   */
  const value = useMemo(
    () => ({
      accessToken,
      user,
      userDetails: resolvedUserDetails,
      isLoading,
    }),
    [accessToken, user, resolvedUserDetails, isLoading]
  );

  return <UserContext.Provider value={value} {...props} />;
};

/**
 * ユーザー情報にアクセスするためのカスタムフック
 *
 * このフックを使用することで、コンポーネントからユーザーの認証状態や
 * 詳細情報に簡単にアクセスできます。
 *
 * @returns {UserContextType} ユーザーコンテキスト情報
 * @throws {Error} MyUserContextProviderの外部で使用された場合にエラーをスロー
 */
export const useUser = () => {
  const context = useContext(UserContext);

  if (context === undefined) {
    throw new Error("useUser must be used within a MyUserContextProvider");
  }

  return context;
};
