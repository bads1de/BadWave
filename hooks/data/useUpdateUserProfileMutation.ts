"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { createClient } from "@/libs/supabase/client";
import { uploadAvatarToR2, deleteAvatarFromR2 } from "@/actions/r2";
import { CACHED_QUERIES, TABLES } from "@/constants";
import { ERROR_MESSAGES } from "@/constants/errorMessages";
import { getErrorMessage } from "@/libs/utils/error";
import type { ModalHook } from "@/types";

interface UpdateProfileParams {
  userId: string;
  fullName: string;
}

interface UpdateAvatarParams {
  userId: string;
  avatarFile: File;
  currentAvatarUrl?: string;
}

interface UpdatePasswordParams {
  newPassword: string;
}

/**
 * ユーザープロフィールの更新処理を行うカスタムフック
 *
 * @param accountModal アカウントモーダルのフック
 * @returns 更新ミューテーション
 */
const useUpdateUserProfileMutation = (accountModal: ModalHook) => {
  const supabaseClient = createClient();
  const queryClient = useQueryClient();
  const router = useRouter();

  /**
   * プロフィール情報を更新するミューテーション
   */
  const updateProfile = useMutation({
    mutationFn: async ({ userId, fullName }: UpdateProfileParams) => {
      if (!userId) {
        throw new Error(ERROR_MESSAGES.USER_ID_REQUIRED);
      }

      // プロフィール名を更新
      const { error } = await supabaseClient
        .from(TABLES.USERS)
        .update({ full_name: fullName })
        .eq("id", userId);

      if (error) {
        throw error;
      }

      return { userId, fullName };
    },
    onSuccess: () => {
      // キャッシュを無効化
      queryClient.invalidateQueries({ queryKey: [CACHED_QUERIES.userDetails] });

      // UIを更新
      router.refresh();
      toast.success("プロフィールを更新しました");

      // モーダルを閉じる
      accountModal.onClose();
    },
    onError: (error: Error) => {
      console.error("Update profile error:", error);
      toast.error(getErrorMessage(error, ERROR_MESSAGES.UPDATE_PROFILE_FAILED));
    },
  });

  /**
   * アバター画像を更新するミューテーション
   */
  const updateAvatar = useMutation({
    mutationFn: async ({
      userId,
      avatarFile,
      currentAvatarUrl,
    }: UpdateAvatarParams) => {
      if (!userId || !avatarFile) {
        throw new Error(ERROR_MESSAGES.USER_ID_AND_IMAGE_REQUIRED);
      }

      // 1. 新しいアバター画像を先にアップロードする（失敗時に旧アバターが消えないようにする）
      let avatarUrl: string | null = null;
      try {
        const formData = new FormData();
        formData.append("file", avatarFile);
        const uploadResult = await uploadAvatarToR2(formData);
        if (!uploadResult.success) {
          throw new Error(uploadResult.error || ERROR_MESSAGES.UPLOAD_FAILED);
        }
        avatarUrl = uploadResult.url || null;
      } catch (uploadError) {
        throw new Error(
          getErrorMessage(uploadError, ERROR_MESSAGES.UPLOAD_FAILED)
        );
      }

      if (!avatarUrl) {
        throw new Error(ERROR_MESSAGES.UPLOAD_FAILED);
      }

      // 2. データベースのユーザー情報を更新する
      const { error } = await supabaseClient
        .from(TABLES.USERS)
        .update({ avatar_url: avatarUrl })
        .eq("id", userId);

      if (error) {
        // DB更新失敗時は新しく上げたアバターをベストエフォートで削除
        const uploadedKey = avatarUrl.split("/").pop();
        if (uploadedKey) {
          await deleteAvatarFromR2(uploadedKey).catch((cleanupError) => {
            console.error("ロールバック削除に失敗しました", cleanupError);
          });
        }
        throw error;
      }

      // 3. DB更新成功後にのみ既存のアバター画像を削除する（削除失敗は非致命的）
      if (currentAvatarUrl) {
        try {
          const oldFilePath = currentAvatarUrl.split("/").pop();
          if (oldFilePath && oldFilePath.startsWith(`avatar-${userId}-`)) {
            const deleteResult = await deleteAvatarFromR2(oldFilePath);
            if (!deleteResult.success) {
              console.error("画像の削除に失敗しました", deleteResult.error);
            }
          }
        } catch (deleteError) {
          console.error("画像の削除に失敗しました", deleteError);
        }
      }

      return { userId, avatarUrl };
    },
    onSuccess: () => {
      // キャッシュを無効化
      queryClient.invalidateQueries({ queryKey: [CACHED_QUERIES.userDetails] });

      // UIを更新
      router.refresh();
      toast.success("アバターを更新しました");
    },
    onError: (error: Error) => {
      console.error("Update avatar error:", error);
      toast.error(getErrorMessage(error, ERROR_MESSAGES.UPDATE_AVATAR_FAILED));
    },
  });

  /**
   * パスワードを更新するミューテーション
   */
  const updatePassword = useMutation({
    mutationFn: async ({ newPassword }: UpdatePasswordParams) => {
      if (!newPassword || newPassword.length < 8) {
        throw new Error(ERROR_MESSAGES.PASSWORD_MIN_LENGTH);
      }

      // Supabaseの認証APIでパスワードを更新
      const { error } = await supabaseClient.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw error;
      }

      return { success: true };
    },
    onSuccess: () => {
      // 成功メッセージを表示
      toast.success("パスワードを更新しました");

      // モーダルを閉じる
      accountModal.onClose();
    },
    onError: (error: Error) => {
      console.error("Update password error:", error);
      toast.error(getErrorMessage(error, ERROR_MESSAGES.UPDATE_PASSWORD_FAILED));
    },
  });

  return {
    updateProfile,
    updateAvatar,
    updatePassword,
  };
};

export default useUpdateUserProfileMutation;
