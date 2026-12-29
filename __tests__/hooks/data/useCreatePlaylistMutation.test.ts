import useCreatePlaylistMutation from "@/hooks/data/useCreatePlaylistMutation";
import { createClient } from "@/libs/supabase/client";
import { renderHookWithQueryClient } from "../../test-utils"; // Correct path

import { CACHED_QUERIES } from "@/constants";
import { ERROR_MESSAGES } from "@/constants/errorMessages";
import { useUser } from "@/hooks/auth/useUser";
import toast from "react-hot-toast";

// Mock dependencies
jest.mock("@/libs/supabase/client", () => ({
  createClient: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(() => ({ refresh: jest.fn() })),
}));

jest.mock("@/hooks/auth/useUser", () => ({
  useUser: jest.fn(),
}));

jest.mock("react-hot-toast", () => ({
  success: jest.fn(),
  error: jest.fn(),
}));

describe("hooks/data/useCreatePlaylistMutation", () => {
  let mockSupabase: { from: jest.Mock };
  let mockInsert: jest.Mock;
  let mockOnClose: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockOnClose = jest.fn();
    mockInsert = jest.fn();
    mockSupabase = {
      from: jest.fn(() => ({
        insert: mockInsert,
      })),
    };
    (createClient as jest.Mock).mockReturnValue(mockSupabase);
    (useUser as jest.Mock).mockReturnValue({
      userDetails: { id: "user-1", full_name: "Test User" },
    });
  });

  it("should create playlist successfully", async () => {
    mockInsert.mockResolvedValue({ error: null });

    const { result } = renderHookWithQueryClient(() => 
      useCreatePlaylistMutation({ onClose: mockOnClose })
    );

    await result.current.mutateAsync({ title: "New Playlist" });

    expect(mockSupabase.from).toHaveBeenCalledWith("playlists");
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      title: "New Playlist",
      user_id: "user-1",
      user_name: "Test User",
      is_public: false,
    }));
    expect(mockOnClose).toHaveBeenCalled();
  });

  it("should handle error", async () => {
    mockInsert.mockResolvedValue({ error: { message: "DB Error" } });

    const { result } = renderHookWithQueryClient(() => 
      useCreatePlaylistMutation({ onClose: mockOnClose })
    );

    await expect(result.current.mutateAsync({ title: "Fail" }))
      .rejects.toThrow("DB Error");
    
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("userDetails が未取得の場合は LOGIN_REQUIRED を投げ、insert や楽観更新を行わない", async () => {
    (useUser as jest.Mock).mockReturnValue({ userDetails: null });

    const { result, queryClient } = renderHookWithQueryClient(() =>
      useCreatePlaylistMutation({ onClose: mockOnClose })
    );
    const setQueryDataSpy = jest.spyOn(queryClient, "setQueryData");

    await expect(
      result.current.mutateAsync({ title: "New Playlist" })
    ).rejects.toThrow(ERROR_MESSAGES.LOGIN_REQUIRED);

    expect(toast.error).toHaveBeenCalledWith(ERROR_MESSAGES.LOGIN_REQUIRED);
    expect(mockInsert).not.toHaveBeenCalled();
    expect(setQueryDataSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryData([CACHED_QUERIES.playlists])).toBeUndefined();
  });

  it("title が空または空白のみの場合は TITLE_REQUIRED を投げ、insert や楽観更新を行わない", async () => {
    const { result, queryClient } = renderHookWithQueryClient(() =>
      useCreatePlaylistMutation({ onClose: mockOnClose })
    );
    const setQueryDataSpy = jest.spyOn(queryClient, "setQueryData");

    await expect(
      result.current.mutateAsync({ title: "   " })
    ).rejects.toThrow(ERROR_MESSAGES.TITLE_REQUIRED);

    expect(toast.error).toHaveBeenCalledWith(ERROR_MESSAGES.TITLE_REQUIRED);
    expect(mockInsert).not.toHaveBeenCalled();
    expect(setQueryDataSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryData([CACHED_QUERIES.playlists])).toBeUndefined();
  });
});
