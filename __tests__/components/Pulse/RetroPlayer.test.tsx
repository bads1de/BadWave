import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import RetroPlayer from "@/app/pulse/components/RetroPlayer";
import "@testing-library/jest-dom";

// Mock lucide-react
jest.mock("lucide-react", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    Play: () => React.createElement("div", { "data-testid": "play-icon" }),
    Pause: () => React.createElement("div", { "data-testid": "pause-icon" }),
    Rewind: () => React.createElement("div", { "data-testid": "rewind-icon" }),
    FastForward: () =>
      React.createElement("div", { "data-testid": "fast-forward-icon" }),
    SkipBack: () =>
      React.createElement("div", { "data-testid": "skip-back-icon" }),
    SkipForward: () =>
      React.createElement("div", { "data-testid": "skip-forward-icon" }),
  };
});

describe("RetroPlayer", () => {
  const defaultProps = {
    audioRef: { current: null },
    isPlaying: false,
    togglePlay: jest.fn(),
    volume: 1,
    handleVolumeChange: jest.fn(),
    currentTime: 0,
    duration: 180, // 3 minutes
    onSeek: jest.fn(),
    onNext: jest.fn(),
    onPrev: jest.fn(),
    trackTitle: "Test Track",
    trackGenre: "Test Genre",
    nextTrackTitle: "Next Track",
    nextTrackGenre: "Next Genre",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders track info correctly", () => {
    render(<RetroPlayer {...defaultProps} />);

    expect(screen.getByText("Test Track")).toBeInTheDocument();
    expect(screen.getByText("Test Genre")).toBeInTheDocument();
    expect(screen.getByText("Next Track")).toBeInTheDocument();
    expect(screen.getByText("Next Genre")).toBeInTheDocument();
  });

  it("renders 'Unknown Track' when no props provided", () => {
    render(
      <RetroPlayer
        {...defaultProps}
        trackTitle={undefined}
        trackGenre={undefined}
        nextTrackTitle={undefined}
        nextTrackGenre={undefined}
      />
    );

    expect(screen.getByText("Unknown Track")).toBeInTheDocument();
    expect(screen.getByText("Unknown Genre")).toBeInTheDocument();
    expect(screen.getByText("Coming Soon")).toBeInTheDocument();
    expect(screen.getByText("...")).toBeInTheDocument();
  });

  it("toggles play state correctly", () => {
    const { rerender } = render(
      <RetroPlayer {...defaultProps} isPlaying={false} />
    );

    // Check initial state (Play icon should be present)
    expect(screen.getByTestId("play-icon")).toBeInTheDocument();
    expect(screen.queryByTestId("pause-icon")).not.toBeInTheDocument();

    // Click play button container
    const playButton = screen.getByTestId("play-icon").parentElement;

    fireEvent.click(playButton!.closest("button")!);
    expect(defaultProps.togglePlay).toHaveBeenCalledTimes(1);

    // Rerender with isPlaying=true
    rerender(<RetroPlayer {...defaultProps} isPlaying={true} />);
    expect(screen.getByTestId("pause-icon")).toBeInTheDocument();
    expect(screen.queryByTestId("play-icon")).not.toBeInTheDocument();
  });

  it("handles navigation buttons", () => {
    render(<RetroPlayer {...defaultProps} />);

    // Previous
    const prevIcon = screen.getByTestId("skip-back-icon");
    const prevButton = prevIcon.closest("button");
    fireEvent.click(prevButton!);
    expect(defaultProps.onPrev).toHaveBeenCalledTimes(1);

    // Next
    const nextIcon = screen.getByTestId("skip-forward-icon");
    const nextButton = nextIcon.closest("button");
    fireEvent.click(nextButton!);
    expect(defaultProps.onNext).toHaveBeenCalledTimes(1);
  });

  it("handles seek buttons", () => {
    render(<RetroPlayer {...defaultProps} />);

    // Seek Backward -15s
    const backIcon = screen.getByTestId("rewind-icon");
    const backButton = backIcon.closest("button");
    fireEvent.click(backButton!);
    expect(defaultProps.onSeek).toHaveBeenCalledWith(-15);

    // Seek Forward +15s
    const fwdIcon = screen.getByTestId("fast-forward-icon");
    const fwdButton = fwdIcon.closest("button");
    fireEvent.click(fwdButton!);
    expect(defaultProps.onSeek).toHaveBeenCalledWith(15);
  });

  it("displays formatted time correctly", () => {
    render(<RetroPlayer {...defaultProps} currentTime={65} duration={125} />);
    // 65s = 1:05 (formatTime from libs/utils: no leading zero for minutes)
    // 125s = 2:05
    expect(screen.getByText("1:05")).toBeInTheDocument();
    expect(screen.getByText("2:05")).toBeInTheDocument();
  });
});
