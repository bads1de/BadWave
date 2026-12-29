"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import { deleteFileFromR2 } from "@/actions/r2";
import { sanitizeTitle } from "@/libs/utils/utils";
import { uploadFile } from "@/libs/storage/upload";
import { serializeGenres } from "@/libs/song/songUtils";
import { CACHED_QUERIES, TABLES } from "@/constants";
import { ERROR_MESSAGES } from "@/constants/errorMessages";
import { getErrorMessage } from "@/libs/utils/error";
import type { Song, ModalHook } from "@/types";

interface EditSongParams {
  id: string;
  title: string;
  author: string;
  lyrics?: string;
  genre: string[];
  videoFile?: File | null;
  songFile?: File | null;
  imageFile?: File | null;
  currentSong: Song;
}

/**
 * 曲の編集処理を行うカスタムフック
 *
 * @param editModal 編集モーダルのフック
 * @returns 編集ミューテーション
 */
const useEditSongMutation = (editModal: ModalHook) => {
  const supabaseClient = createClient();
  const queryClient = useQueryClient();
  const router = useRouter();

  /**
   * ファイルのアップロード専用ヘルパー（失敗時は例外をスローし旧ファイルは削除しない）
   */
  const uploadAssetOrThrow = async (
    file: File,
    bucketName: "video" | "song" | "image",
    fileNamePrefix: string
  ): Promise<string> => {
    const fileTypeLabel =
      bucketName === "video" ? "動画" : bucketName === "song" ? "曲" : "画像";

    try {
      const uploadedUrl = await uploadFile(file, bucketName, fileNamePrefix);
      if (!uploadedUrl) {
        throw new Error(`${fileTypeLabel}のアップロードに失敗しました`);
      }
      return uploadedUrl;
    } catch (error) {
      console.error(`${bucketName} upload error:`, error);
      throw new Error(`${fileTypeLabel}のアップロードに失敗しました`);
    }
  };

  return useMutation({
    mutationFn: async ({
      id,
      title,
      author,
      lyrics,
      genre,
      videoFile,
      songFile,
      imageFile,
      currentSong,
    }: EditSongParams) => {
      if (!id) {
        throw new Error(ERROR_MESSAGES.SONG_ID_REQUIRED);
      }

      let updatedVideoPath = currentSong.video_path;
      let updatedSongPath = currentSong.song_path;
      let updatedImagePath = currentSong.image_path;

      const newlyUploaded: Array<{ bucket: "video" | "song" | "image"; key: string }> = [];
      const oldFilesToDelete: Array<{ bucket: "video" | "song" | "image"; key: string }> = [];

      const rollbackUploaded = async () => {
        await Promise.allSettled(
          newlyUploaded.map(({ bucket, key }) => deleteFileFromR2(bucket, key))
        );
      };

      const recordOldFile = (bucket: "video" | "song" | "image", currentPath?: string) => {
        const key = currentPath?.split("/").pop();
        if (key) {
          oldFilesToDelete.push({ bucket, key });
        }
      };

      try {
        if (videoFile) {
          const videoPath = await uploadAssetOrThrow(
            videoFile,
            "video",
            `video-${sanitizeTitle(title)}`
          );
          updatedVideoPath = videoPath;
          const key = videoPath.split("/").pop();
          if (key) newlyUploaded.push({ bucket: "video", key });
          recordOldFile("video", currentSong.video_path);
        }

        if (songFile) {
          const songPath = await uploadAssetOrThrow(
            songFile,
            "song",
            `song-${sanitizeTitle(title)}`
          );
          updatedSongPath = songPath;
          const key = songPath.split("/").pop();
          if (key) newlyUploaded.push({ bucket: "song", key });
          recordOldFile("song", currentSong.song_path);
        }

        if (imageFile) {
          const imagePath = await uploadAssetOrThrow(
            imageFile,
            "image",
            `image-${sanitizeTitle(title)}`
          );
          updatedImagePath = imagePath;
          const key = imagePath.split("/").pop();
          if (key) newlyUploaded.push({ bucket: "image", key });
          recordOldFile("image", currentSong.image_path);
        }

        // データベースを更新
        const { error } = await supabaseClient
          .from(TABLES.SONGS)
          .update({
            title,
            author,
            lyrics,
            genre: serializeGenres(genre),
            video_path: updatedVideoPath,
            song_path: updatedSongPath,
            image_path: updatedImagePath,
          })
          .eq("id", id);

        if (error) throw error;
      } catch (error) {
        await rollbackUploaded();
        throw error;
      }

      // DB更新成功後にのみ古いファイルを削除する（削除失敗は非致命的）
      if (oldFilesToDelete.length > 0) {
        await Promise.allSettled(
          oldFilesToDelete.map(({ bucket, key }) => deleteFileFromR2(bucket, key))
        );
      }

      return { id, title };
    },
    onSuccess: ({ id }) => {
      // 関連するキャッシュを無効化
      queryClient.invalidateQueries({ queryKey: [CACHED_QUERIES.media] });
      queryClient.invalidateQueries({
        queryKey: [CACHED_QUERIES.songById, id],
      });
      queryClient.invalidateQueries({ queryKey: [CACHED_QUERIES.trendSongs] });
      queryClient.invalidateQueries({
        queryKey: [CACHED_QUERIES.songsByGenres],
      });

      // UIを更新
      router.refresh();
      toast.success("曲を編集しました");

      // モーダルを閉じる
      editModal.onClose();
    },
    onError: (error: Error) => {
      console.error("Edit song error:", error);
      toast.error(getErrorMessage(error, ERROR_MESSAGES.EDIT_FAILED));
    },
  });
};

export default useEditSongMutation;
