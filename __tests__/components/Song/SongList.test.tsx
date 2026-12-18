import { render, screen, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import SongList from "@/components/Song/SongList";
import usePlayer from "@/hooks/player/usePlayer";
import { Song } from "@/types";

// Mock hooks
jest.mock("@/hooks/player/usePlayer");

// Mock dependencies
jest.mock("framer-motion", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    motion: {
      div: (props: { children?: ReactNode; className?: string; onClick?: () => void }) => {
        const { children } = props;
        // Avoid passing motion props to div
        const divProps = { 
          className: props.className, 
          onClick: props.onClick,
          "data-testid": "motion-div"
        };
        return React.createElement("div", divProps, children);
      },
    },
  };
});

describe("components/Song/SongList", () => {
  const mockSetId = jest.fn();
  const mockSong: Song = {
    id: "song-1",
    user_id: "user-1",
    title: "Test Song",
    author: "Test Author",
    genre: "Pop",
    image_path: "img.jpg",
    count: "100",
    like_count: "50",
    song_path: "song.mp3",
    created_at: "2024-01-01",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (usePlayer as unknown as jest.Mock).mockImplementation(
      (selector?: (s: { setId: jest.Mock }) => unknown) => {
        const state = { setId: mockSetId };
        return selector ? selector(state) : state;
      }
    );
  });

  it("renders song information", () => {
    render(<SongList data={mockSong} />);

    expect(screen.getByText("Test Song")).toBeInTheDocument();
    expect(screen.getByText(/AUTH:\s*Test Author/)).toBeInTheDocument();
    expect(screen.getByText(/\/\/\s*Pop/)).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("plays song on click", () => {
    render(<SongList data={mockSong} />);
    
    // The clickable area is the image container (first child div)
    // We can find it by finding the image and clicking its parent
    const image = screen.getByAltText("Test Song");
    fireEvent.click(image.parentElement!);

    expect(mockSetId).toHaveBeenCalledWith("song-1");
  });

  it("calls custom onClick if provided", () => {
    const customClick = jest.fn();
    render(<SongList data={mockSong} onClick={customClick} />);
    
    const image = screen.getByAltText("Test Song");
    fireEvent.click(image.parentElement!);

    expect(customClick).toHaveBeenCalledWith("song-1");
    expect(mockSetId).not.toHaveBeenCalled();
  });

  it("不透明な曲行から不要な backdrop-blur-md を削除していること", () => {
    render(<SongList data={mockSong} />);
    const card = screen.getByTestId("motion-div");
    expect(card.className).not.toContain("backdrop-blur-md");
  });
});
