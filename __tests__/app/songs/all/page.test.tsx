import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import AllSongsPage from "@/app/songs/all/page";
import useGetAllSongsPaginated from "@/hooks/data/useGetAllSongsPaginated";
import useOnPlay from "@/hooks/player/useOnPlay";
import usePlayer from "@/hooks/player/usePlayer";
import type { Song } from "@/types";

jest.mock("@/hooks/data/useGetAllSongsPaginated");
jest.mock("@/hooks/player/useOnPlay");
jest.mock("@/hooks/player/usePlayer");
jest.mock("@/components/common/GridBackground", () => ({
  __esModule: true,
  default: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div", { "data-testid": "grid-bg" });
  },
}));
jest.mock("@/components/Song/SongItem", () => ({
  __esModule: true,
  default: ({ onClick, data }: { onClick: (id: string) => void; data: Song }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement(
      "button",
      { "data-testid": `song-${data.id}`, onClick: () => onClick(data.id) },
      data.title
    );
  },
}));
jest.mock("@/components/Song/SongItemSkeleton", () => ({
  __esModule: true,
  default: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div", { "data-testid": "skeleton" });
  },
}));
jest.mock("@/components/common/Pagination", () => ({
  __esModule: true,
  default: ({
    onPageChange,
  }: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
  }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement(
      "button",
      { "data-testid": "next-page", onClick: () => onPageChange(1) },
      "Next Page"
    );
  },
}));
jest.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
      const React = jest.requireActual<typeof import("react")>("react");
      return React.createElement("div", props, children);
    },
  },
}));

describe("app/songs/all/page", () => {
  const mockOnPlay = jest.fn();
  const mockSetId = jest.fn();
  const mockSongs: Song[] = [
    {
      id: "song-1",
      user_id: "user-1",
      title: "Song 1",
      author: "Artist 1",
      song_path: "song1.mp3",
      image_path: "img1.png",
      created_at: "2026-01-01",
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    (useGetAllSongsPaginated as jest.Mock).mockReturnValue({
      songs: mockSongs,
      totalPages: 3,
      isLoading: false,
    });
    (useOnPlay as jest.Mock).mockReturnValue(mockOnPlay);
    (usePlayer as unknown as jest.Mock).mockImplementation(
      (selector: (state: { setId: jest.Mock }) => unknown) =>
        selector({ setId: mockSetId })
    );
  });

  it("曲クリック時は onPlay のみを呼び、usePlayer.setId を直接バイパス呼び出ししない", () => {
    render(<AllSongsPage />);

    fireEvent.click(screen.getByTestId("song-song-1"));

    expect(mockOnPlay).toHaveBeenCalledWith("song-1");
    expect(mockSetId).not.toHaveBeenCalled();
  });

  it("ページ切替時は window ではなく内部スクロールコンテナをトップへ戻す", () => {
    const windowScrollSpy = jest
      .spyOn(window, "scrollTo")
      .mockImplementation(() => {});

    const { container } = render(<AllSongsPage />);
    const scrollContainer = container.querySelector(
      ".overflow-y-auto"
    ) as HTMLDivElement;
    expect(scrollContainer).not.toBeNull();
    const containerScrollSpy = jest.fn();
    scrollContainer.scrollTo = containerScrollSpy;

    fireEvent.click(screen.getByTestId("next-page"));

    expect(containerScrollSpy).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });
    expect(windowScrollSpy).not.toHaveBeenCalled();

    windowScrollSpy.mockRestore();
  });
});
