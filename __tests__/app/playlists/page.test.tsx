import React from "react";
import { render } from "@testing-library/react";
import PlaylistPage from "@/app/playlists/[id]/page";
import getPlaylist from "@/actions/getPlaylist";
import getPlaylistSongs from "@/actions/getPlaylistSongs";
import { notFound } from "next/navigation";

jest.mock("@/actions/getPlaylist", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/actions/getPlaylistSongs", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => "NOT_FOUND"),
}));
jest.mock("@/app/playlists/[id]/components/PlaylistPageContent", () => ({
  __esModule: true,
  default: ({ playlist }: { playlist: { title: string } }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement(
      "div",
      { "data-testid": "playlist-content" },
      playlist.title
    );
  },
}));

describe("app/playlists/[id]/page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getPlaylist と getPlaylistSongs を並列に呼び出す", async () => {
    let resolvePlaylist!: (value: unknown) => void;
    let resolveSongs!: (value: unknown) => void;

    (getPlaylist as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolvePlaylist = resolve;
      })
    );
    (getPlaylistSongs as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveSongs = resolve;
      })
    );

    const pagePromise = PlaylistPage({
      params: Promise.resolve({ id: "pl-1" }),
      searchParams: Promise.resolve({}),
    });

    await Promise.resolve();
    expect(getPlaylist).toHaveBeenCalledWith("pl-1");
    expect(getPlaylistSongs).toHaveBeenCalledWith("pl-1");

    resolvePlaylist({ id: "pl-1", title: "My Playlist" });
    resolveSongs([]);
    const element = await pagePromise;
    const { getByTestId } = render(element as React.ReactElement);
    expect(getByTestId("playlist-content")).toHaveTextContent("My Playlist");
  });

  it("playlist が存在しない場合は notFound() を返す", async () => {
    (getPlaylist as jest.Mock).mockResolvedValue(null);
    (getPlaylistSongs as jest.Mock).mockResolvedValue([]);

    const result = await PlaylistPage({
      params: Promise.resolve({ id: "missing" }),
      searchParams: Promise.resolve({}),
    });

    expect(notFound).toHaveBeenCalled();
    expect(result).toBe("NOT_FOUND");
  });
});
