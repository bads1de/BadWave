import { renderHook, act } from "@testing-library/react";
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import useEditSongMutation from "@/hooks/data/useEditSongMutation";
import { uploadFileToR2 } from "@/actions/r2";
import { deleteFileFromR2 } from "@/actions/r2";
import { createClient } from "@/libs/supabase/client";
import { Song } from "@/types";

// モックの設定
jest.mock("react-hot-toast", () => ({
  __esModule: true,
  default: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/actions/r2", () => ({
  __esModule: true,
  uploadFileToR2: jest.fn(),
  deleteFileFromR2: jest.fn(),
}));

jest.mock("@/libs/supabase/client", () => ({
  createClient: jest.fn(),
}));

describe("useEditSongMutation", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  // テストのためにモックを使用する
  const mockRouter = {
    refresh: jest.fn(),
  };

  const mockSupabaseClient = {
    from: jest.fn().mockReturnValue({
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          error: null,
        }),
      }),
    }),
  };

  const mockEditModalHook = {
    onClose: jest.fn(),
  };

  // テスト用のサンプル曲データ
  const mockSong: Song = {
    id: "test-song-id",
    user_id: "test-user-id",
    title: "Original Title",
    author: "Original Author",
    lyrics: "Original Lyrics",
    image_path: "https://example.com/original-image.jpg",
    song_path: "https://example.com/original-song.mp3",
    video_path: "https://example.com/original-video.mp4",
    genre: "Rock",
    created_at: new Date().toISOString(),
    count: "0",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (createClient as jest.Mock).mockReturnValue(mockSupabaseClient);
    (uploadFileToR2 as jest.Mock).mockImplementation(
      async (formData: FormData) => {
        const bucketName = formData.get("bucketName");
        if (bucketName === "song")
          return { success: true, url: "https://example.com/updated-song.mp3" };
        if (bucketName === "image")
          return {
            success: true,
            url: "https://example.com/updated-image.jpg",
          };
        if (bucketName === "video")
          return {
            success: true,
            url: "https://example.com/updated-video.mp4",
          };
        return { success: false, error: "Unknown bucket" };
      }
    );
    (deleteFileFromR2 as jest.Mock).mockResolvedValue({ success: true });
  });

  it("曲の編集が成功した場合、正しく処理されること", async () => {
    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync({
        id: mockSong.id,
        title: "Updated Title",
        author: "Updated Author",
        lyrics: "Updated Lyrics",
        genre: ["Pop"],
        currentSong: mockSong,
      });
    });

    // Supabaseのupdateが呼ばれたことを確認
    expect(mockSupabaseClient.from).toHaveBeenCalledWith("songs");
    expect(mockSupabaseClient.from().update).toHaveBeenCalledWith({
      title: "Updated Title",
      author: "Updated Author",
      lyrics: "Updated Lyrics",
      genre: "Pop",
      video_path: mockSong.video_path,
      song_path: mockSong.song_path,
      image_path: mockSong.image_path,
    });
    expect(mockSupabaseClient.from().update().eq).toHaveBeenCalledWith(
      "id",
      mockSong.id
    );

    // 成功メッセージが表示されたことを確認
    expect(toast.success).toHaveBeenCalledWith("曲を編集しました");

    // モーダルが閉じられたことを確認
    expect(mockEditModalHook.onClose).toHaveBeenCalled();

    // ルーターのリフレッシュが呼ばれたことを確認
    expect(mockRouter.refresh).toHaveBeenCalled();
  });

  it("ファイルアップロードを含む編集が成功した場合、正しく処理されること", async () => {
    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    const songFile = new File(["song content"], "song.mp3", {
      type: "audio/mpeg",
    });
    const imageFile = new File(["image content"], "image.jpg", {
      type: "image/jpeg",
    });
    const videoFile = new File(["video content"], "video.mp4", {
      type: "video/mp4",
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: mockSong.id,
        title: "Updated Title",
        author: "Updated Author",
        lyrics: "Updated Lyrics",
        genre: ["Pop"],
        songFile,
        imageFile,
        videoFile,
        currentSong: mockSong,
      });
    });

    // ファイルアップロードが呼ばれたことを確認
    expect(uploadFileToR2).toHaveBeenCalledTimes(3);

    // 古いファイルの削除がDB更新後に呼ばれたことを確認
    expect(deleteFileFromR2).toHaveBeenCalledTimes(3);
    const updateOrder = mockSupabaseClient.from().update.mock.invocationCallOrder[0];
    const deleteOrders = (deleteFileFromR2 as jest.Mock).mock.invocationCallOrder;
    deleteOrders.forEach((order: number) => {
      expect(updateOrder).toBeLessThan(order);
    });

    // Supabaseのupdateが呼ばれたことを確認
    expect(mockSupabaseClient.from().update).toHaveBeenCalledWith({
      title: "Updated Title",
      author: "Updated Author",
      lyrics: "Updated Lyrics",
      genre: "Pop",
      video_path: "https://example.com/updated-video.mp4",
      song_path: "https://example.com/updated-song.mp3",
      image_path: "https://example.com/updated-image.jpg",
    });
  });

  it("IDが不足している場合、エラーが発生すること", async () => {
    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: "", // 空のID
          title: "Updated Title",
          author: "Updated Author",
          lyrics: "Updated Lyrics",
          genre: ["Pop"],
          currentSong: mockSong,
        });
      } catch {
        // エラーが発生することを期待
      }
    });

    // エラーメッセージが1回だけ表示されたことを確認
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("曲のIDが必要です");

    // Supabaseのupdateが呼ばれていないことを確認
    expect(mockSupabaseClient.from().update).not.toHaveBeenCalled();
  });

  it("ファイルアップロードに失敗した場合、中断しDB更新も旧ファイル削除も行わないこと", async () => {
    // ファイルアップロードの失敗をモック
    (uploadFileToR2 as jest.Mock).mockResolvedValue({
      success: false,
      error: "アップロードに失敗しました",
    });

    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    const songFile = new File(["song content"], "song.mp3", {
      type: "audio/mpeg",
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: mockSong.id,
          title: "Updated Title",
          author: "Updated Author",
          lyrics: "Updated Lyrics",
          genre: ["Pop"],
          songFile,
          currentSong: mockSong,
        });
      } catch {
        // エラーが発生することを期待
      }
    });

    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("曲のアップロードに失敗しました");
    expect(mockSupabaseClient.from().update).not.toHaveBeenCalled();
    expect(deleteFileFromR2).not.toHaveBeenCalled();
  });

  it("Supabaseのupdateに失敗した場合、新規アップロード済みファイルをロールバック削除し旧ファイルは残すこと", async () => {
    mockSupabaseClient.from.mockReturnValue({
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          error: { message: "Database error" },
        }),
      }),
    });

    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    const songFile = new File(["song content"], "song.mp3", {
      type: "audio/mpeg",
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: mockSong.id,
          title: "Updated Title",
          author: "Updated Author",
          lyrics: "Updated Lyrics",
          genre: ["Pop"],
          songFile,
          currentSong: mockSong,
        });
      } catch {
        // エラーが発生することを期待
      }
    });

    expect(deleteFileFromR2).toHaveBeenCalledTimes(1);
    expect(deleteFileFromR2).toHaveBeenCalledWith("song", "updated-song.mp3");
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith("Database error");
  });

  it("Supabaseのupdateに失敗した場合、エラーが発生すること", async () => {
    // Supabaseのupdate失敗をモック
    mockSupabaseClient.from.mockReturnValue({
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          error: { message: "Database error" },
        }),
      }),
    });

    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: mockSong.id,
          title: "Updated Title",
          author: "Updated Author",
          lyrics: "Updated Lyrics",
          genre: ["Pop"],
          currentSong: mockSong,
        });
      } catch {
        // エラーが発生することを期待
      }
    });

    // エラーメッセージが表示されたことを確認
    expect(toast.error).toHaveBeenCalledWith("Database error");
  });

  it("編集成功時にCACHED_QUERIES.mediaを無効化すること", async () => {
    mockSupabaseClient.from.mockReturnValue({
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          error: null,
        }),
      }),
    });
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(
      () => useEditSongMutation(mockEditModalHook),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync({
        id: mockSong.id,
        title: "Updated Title",
        author: "Updated Author",
        lyrics: "Updated Lyrics",
        genre: ["Pop"],
        currentSong: mockSong,
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["media"],
    });
    invalidateSpy.mockRestore();
  });
});
