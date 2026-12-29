import useUpdateUserProfileMutation from "@/hooks/data/useUpdateUserProfileMutation";
import { createClient } from "@/libs/supabase/client";
import { uploadAvatarToR2, deleteAvatarFromR2 } from "@/actions/r2";
import { renderHookWithQueryClient } from "../../test-utils";

jest.mock("@/libs/supabase/client", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/actions/r2");

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(() => ({ refresh: jest.fn() })),
}));

import toast from "react-hot-toast";

jest.mock("react-hot-toast", () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
  success: jest.fn(),
  error: jest.fn(),
}));

// Mock AWS SDK to prevent import errors via r2 action
jest.mock("@aws-sdk/client-s3", () => ({
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  S3Client: jest.fn(() => ({
    send: jest.fn(),
  })),
}));

describe("hooks/data/useUpdateUserProfileMutation", () => {
  let mockSupabase: { from: jest.Mock; auth: { updateUser: jest.Mock } };
  let mockUpdate: jest.Mock;
  let mockUpdateUser: jest.Mock;
  let mockOnClose: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnClose = jest.fn();

    mockUpdate = jest.fn(() => ({
      eq: jest.fn().mockResolvedValue({ error: null }),
    }));
    mockUpdateUser = jest.fn().mockResolvedValue({ error: null });

    mockSupabase = {
      from: jest.fn(() => ({
        update: mockUpdate,
      })),
      auth: {
        updateUser: mockUpdateUser,
      },
    };
    (createClient as jest.Mock).mockReturnValue(mockSupabase);

    (uploadAvatarToR2 as jest.Mock).mockResolvedValue({
      success: true,
      url: "https://img.example.com/avatar-user-1-new-avatar.png",
    });
    (deleteAvatarFromR2 as jest.Mock).mockResolvedValue({ success: true });
  });

  describe("updateProfile", () => {
    it("updates profile name successfully", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await result.current.updateProfile.mutateAsync({
        userId: "user-1",
        fullName: "New Name",
      });

      expect(mockSupabase.from).toHaveBeenCalledWith("users");
      expect(mockUpdate).toHaveBeenCalledWith({ full_name: "New Name" });
      expect(mockOnClose).toHaveBeenCalled();
    });

    it("throws error when userId is empty", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updateProfile.mutateAsync({
          userId: "",
          fullName: "New Name",
        })
      ).rejects.toThrow("ユーザーIDが必要です");

      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith("ユーザーIDが必要です");
    });

    it("throws error when supabase update fails", async () => {
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockResolvedValue({ error: new Error("DB error") }),
      });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updateProfile.mutateAsync({
          userId: "user-1",
          fullName: "New Name",
        })
      ).rejects.toThrow();

      expect(toast.error).toHaveBeenCalledWith("DB error");
    });
  });

  describe("updateAvatar", () => {
    it("updates avatar successfully with currentAvatarUrl", async () => {
      const mockEq = jest.fn().mockResolvedValue({ error: null });
      mockUpdate.mockReturnValue({ eq: mockEq });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await result.current.updateAvatar.mutateAsync({
        userId: "user-1",
        avatarFile: file,
        currentAvatarUrl: "https://img.example.com/avatar-user-1-old-avatar.png",
      });

      expect(uploadAvatarToR2).toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith({
        avatar_url: "https://img.example.com/avatar-user-1-new-avatar.png",
      });
      expect(deleteAvatarFromR2).toHaveBeenCalledWith(
        "avatar-user-1-old-avatar.png"
      );
      const uploadOrder = (uploadAvatarToR2 as jest.Mock).mock
        .invocationCallOrder[0];
      const updateOrder = mockUpdate.mock.invocationCallOrder[0];
      const deleteOrder = (deleteAvatarFromR2 as jest.Mock).mock
        .invocationCallOrder[0];
      expect(uploadOrder).toBeLessThan(updateOrder);
      expect(updateOrder).toBeLessThan(deleteOrder);
    });

    it("skips deleting external or non-owned currentAvatarUrl", async () => {
      const mockEq = jest.fn().mockResolvedValue({ error: null });
      mockUpdate.mockReturnValue({ eq: mockEq });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await result.current.updateAvatar.mutateAsync({
        userId: "user-1",
        avatarFile: file,
        currentAvatarUrl: "https://lh3.googleusercontent.com/a/external-avatar",
      });

      expect(uploadAvatarToR2).toHaveBeenCalled();
      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
    });

    it("updates avatar without currentAvatarUrl (skips delete)", async () => {
      const mockEq = jest.fn().mockResolvedValue({ error: null });
      mockUpdate.mockReturnValue({ eq: mockEq });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await result.current.updateAvatar.mutateAsync({
        userId: "user-1",
        avatarFile: file,
      });

      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
      expect(uploadAvatarToR2).toHaveBeenCalled();
    });

    it("continues when deleting old avatar fails", async () => {
      const mockEq = jest.fn().mockResolvedValue({ error: null });
      mockUpdate.mockReturnValue({ eq: mockEq });
      (deleteAvatarFromR2 as jest.Mock).mockRejectedValue(
        new Error("Delete failed")
      );

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      // Should not throw - deletion failure is non-fatal
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
          currentAvatarUrl: "https://img.example.com/avatar-user-1-old-avatar.png",
        })
      ).resolves.toBeDefined();
    });

    it("throws error when userId or avatarFile is missing", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "",
          avatarFile: null as unknown as File,
        })
      ).rejects.toThrow("ユーザーIDと画像が必要です");

      expect(toast.error).toHaveBeenCalledWith("ユーザーIDと画像が必要です");
    });

    it("propagates upload error message when upload fails (catch)", async () => {
      (uploadAvatarToR2 as jest.Mock).mockRejectedValue(
        new Error("ログインが必要です")
      );

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
        })
      ).rejects.toThrow("ログインが必要です");

      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith("ログインが必要です");
      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
    });

    it("propagates failure reason when uploadAvatarToR2 returns success: false", async () => {
      (uploadAvatarToR2 as jest.Mock).mockResolvedValue({
        success: false,
        error: "ファイルのサイズが50MBを超えています",
      });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
        })
      ).rejects.toThrow("ファイルのサイズが50MBを超えています");

      expect(toast.error).toHaveBeenCalledWith(
        "ファイルのサイズが50MBを超えています"
      );
      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
    });

    it("does not delete old avatar when upload fails with currentAvatarUrl", async () => {
      (uploadAvatarToR2 as jest.Mock).mockRejectedValue(
        new Error("Upload error")
      );

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
          currentAvatarUrl: "https://img.example.com/avatar-user-1-old-avatar.png",
        })
      ).rejects.toThrow("Upload error");

      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
    });

    it("throws error when upload returns null URL", async () => {
      (uploadAvatarToR2 as jest.Mock).mockResolvedValue({
        success: true,
        url: null,
      });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
        })
      ).rejects.toThrow("ファイルのアップロードに失敗しました");

      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith("ファイルのアップロードに失敗しました");
      expect(deleteAvatarFromR2).not.toHaveBeenCalled();
    });

    it("throws error when supabase avatar update fails", async () => {
      const mockEq = jest.fn().mockResolvedValue({
        error: new Error("DB avatar error"),
      });
      mockUpdate.mockReturnValue({ eq: mockEq });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      const file = new File([""], "avatar.png", { type: "image/png" });
      await expect(
        result.current.updateAvatar.mutateAsync({
          userId: "user-1",
          avatarFile: file,
          currentAvatarUrl: "https://img.example.com/avatar-user-1-old-avatar.png",
        })
      ).rejects.toThrow();

      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toast.error).toHaveBeenCalledWith("DB avatar error");
      // DB更新失敗時は新しいアバターをロールバック削除し、古いアバターは削除しない
      expect(deleteAvatarFromR2).toHaveBeenCalledTimes(1);
      expect(deleteAvatarFromR2).toHaveBeenCalledWith(
        "avatar-user-1-new-avatar.png"
      );
    });
  });

  describe("updatePassword", () => {
    it("updates password successfully", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await result.current.updatePassword.mutateAsync({
        newPassword: "new-password-123",
      });

      expect(mockUpdateUser).toHaveBeenCalledWith({
        password: "new-password-123",
      });
      expect(mockOnClose).toHaveBeenCalled();
    });

    it("throws error when password is too short", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updatePassword.mutateAsync({
          newPassword: "short",
        })
      ).rejects.toThrow("パスワードは8文字以上で入力してください");

      expect(toast.error).toHaveBeenCalledWith(
        "パスワードは8文字以上で入力してください"
      );
    });

    it("throws error when password is empty", async () => {
      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updatePassword.mutateAsync({
          newPassword: "",
        })
      ).rejects.toThrow("パスワードは8文字以上で入力してください");
    });

    it("throws error when supabase auth update fails", async () => {
      mockUpdateUser.mockResolvedValue({
        error: new Error("Auth error"),
      });

      const { result } = renderHookWithQueryClient(() =>
        useUpdateUserProfileMutation({ onClose: mockOnClose })
      );

      await expect(
        result.current.updatePassword.mutateAsync({
          newPassword: "new-password-123",
        })
      ).rejects.toThrow();

      expect(toast.error).toHaveBeenCalledWith("Auth error");
    });
  });
});
