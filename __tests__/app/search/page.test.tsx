import React from "react";
import { render } from "@testing-library/react";
import Search from "@/app/search/page";
import getSongsByTitle from "@/actions/getSongsByTitle";
import getPlaylistsByTitle from "@/actions/getPlaylistsByTitle";

jest.mock("@/actions/getSongsByTitle", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/actions/getPlaylistsByTitle", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/components/common/GridBackground", () => ({
  __esModule: true,
  default: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div");
  },
}));
jest.mock("@/components/Header/Header", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div", null, children);
  },
}));
jest.mock("@/components/common/SearchInput", () => ({
  __esModule: true,
  default: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div");
  },
}));
jest.mock("@/components/Header/HeaderNav", () => ({
  __esModule: true,
  default: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement("div");
  },
}));
jest.mock("@/app/search/components/SearchContent", () => ({
  __esModule: true,
  default: ({ songs, playlists }: { songs: unknown[]; playlists: unknown[] }) => {
    const React = jest.requireActual<typeof import("react")>("react");
    return React.createElement(
      "div",
      { "data-testid": "search-content" },
      `${songs.length}:${playlists.length}`
    );
  },
}));

describe("app/search/page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getSongsByTitle と getPlaylistsByTitle を並列に呼び出す", async () => {
    let resolveSongs!: (value: unknown) => void;
    let resolvePlaylists!: (value: unknown) => void;

    (getSongsByTitle as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveSongs = resolve;
      })
    );
    (getPlaylistsByTitle as jest.Mock).mockReturnValue(
      new Promise((resolve) => {
        resolvePlaylists = resolve;
      })
    );

    const pagePromise = Search({
      searchParams: Promise.resolve({ title: "wave" }),
    });

    await Promise.resolve();
    expect(getSongsByTitle).toHaveBeenCalledWith("wave");
    expect(getPlaylistsByTitle).toHaveBeenCalledWith("wave");

    resolveSongs({ songs: [{ id: "1" }] });
    resolvePlaylists({ playlists: [{ id: "p1" }, { id: "p2" }] });

    const element = await pagePromise;
    const { getByTestId } = render(element as React.ReactElement);
    expect(getByTestId("search-content")).toHaveTextContent("1:2");
  });
});
