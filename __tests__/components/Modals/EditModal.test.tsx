import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import EditModal from "@/components/Modals/EditModal";
import useEditSongMutation from "@/hooks/data/useEditSongMutation";
import { Song } from "@/types";

// Mock AWS SDK to avoid runtime issues
jest.mock("@aws-sdk/client-s3", () => ({
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  S3Client: jest.fn(() => ({
    send: jest.fn(),
  })),
}));

jest.mock("@/hooks/data/useEditSongMutation");
jest.mock("@/components/Modals/Modal", () => {
  return {
    __esModule: true,
    default: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) => {
      if (!isOpen) return null;
      const React = jest.requireActual<typeof import("react")>("react");
      return React.createElement("div", { "data-testid": "edit-modal" }, children);
    },
  };
});

// Mock simple components
jest.mock("@/components/Genre/GenreSelect", () => {
  return {
    __esModule: true,
    default: ({
      onGenreChange,
      value,
    }: {
      onGenreChange: (genre: string) => void;
      value?: string;
    }) => {
      const React = jest.requireActual<typeof import("react")>("react");
      return React.createElement(
        "button",
        {
          onClick: () => onGenreChange("Rock"),
          "data-testid": "genre-select",
          "data-value": value ?? "",
        },
        "Select Genre"
      );
    },
  };
});

describe("components/Modals/EditModal", () => {
  const mockSong: Song = {
    id: "song-1",
    user_id: "user-1",
    title: "Old Title",
    author: "Old Author",
    lyrics: "Old Lyrics",
    genre: "Pop",
    image_path: "img.jpg",
    song_path: "audio.mp3",
    created_at: "2024-01-01",
  };

  const mockMutateAsync = jest.fn();
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useEditSongMutation as jest.Mock).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    });
    // URL.createObjectURL mock is needed for file preview logic if we test file selection
    global.URL.createObjectURL = jest.fn(() => "blob:test");
  });

  it("renders with initial values", () => {
    render(<EditModal song={mockSong} isOpen={true} onClose={mockOnClose} />);
    
    expect(screen.getByPlaceholderText("TRACK_NAME")).toHaveValue("Old Title");
    expect(screen.getByPlaceholderText("OPERATOR_ID")).toHaveValue("Old Author");
    expect(screen.getByPlaceholderText("LYRICS_DATA_STREAM")).toHaveValue("Old Lyrics");
  });

  it("submits updated values", async () => {
    render(<EditModal song={mockSong} isOpen={true} onClose={mockOnClose} />);

    const titleInput = screen.getByPlaceholderText("TRACK_NAME");
    fireEvent.change(titleInput, { target: { value: "New Title" } });

    // Select new genre
    fireEvent.click(screen.getByTestId("genre-select"));

    const submitBtn = screen.getByRole("button", { name: /\/\/ COMMIT_MODIFICATIONS/ });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
        id: "song-1",
        title: "New Title",
        genre: ["Rock"],
        currentSong: mockSong,
      }));
    });
  });

  it("passes current song genre to GenreSelect and resets form when song changes", async () => {
    const { rerender } = render(
      <EditModal song={mockSong} isOpen={true} onClose={mockOnClose} />
    );

    await waitFor(() => {
      expect(screen.getByTestId("genre-select")).toHaveAttribute(
        "data-value",
        "Pop"
      );
    });

    const nextSong: Song = {
      ...mockSong,
      id: "song-2",
      title: "Second Title",
      genre: "Jazz",
    };

    rerender(<EditModal song={nextSong} isOpen={true} onClose={mockOnClose} />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("TRACK_NAME")).toHaveValue(
        "Second Title"
      );
      expect(screen.getByTestId("genre-select")).toHaveAttribute(
        "data-value",
        "Jazz"
      );
    });
  });
});