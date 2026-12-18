import React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import PlayerProgress from "@/components/Player/PlayerProgress";
import useAudioTimeStore from "@/hooks/stores/useAudioTimeStore";

describe("components/Player/PlayerProgress", () => {
  const mockOnSeek = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAudioTimeStore.getState().reset();
  });

  it("inline バリアントで useAudioTimeStore の更新に追従して時刻と SeekBar を描画すること", () => {
    render(
      <PlayerProgress
        duration={180}
        formattedDuration="3:00"
        onSeek={mockOnSeek}
      />
    );

    expect(screen.getByText("0:00")).toBeInTheDocument();
    expect(screen.getByText("3:00")).toBeInTheDocument();

    act(() => {
      useAudioTimeStore.getState().setCurrentTime(65);
    });

    expect(screen.getByText("1:05")).toBeInTheDocument();
  });

  it("mobile バリアントでモバイル用の時刻表記を描画しストア更新に追従すること", () => {
    render(
      <PlayerProgress
        variant="mobile"
        duration={180}
        formattedDuration="3:00"
        onSeek={mockOnSeek}
      />
    );

    expect(screen.getByText(/0:00\s*\/\/\s*\[START\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[END\]\s*\/\/\s*3:00/)).toBeInTheDocument();

    act(() => {
      useAudioTimeStore.getState().setCurrentTime(65);
    });

    expect(screen.getByText(/1:05\s*\/\/\s*\[START\]/)).toBeInTheDocument();
  });

  it("明示 props (currentTime / formattedCurrentTime) が指定された場合はストア値より優先すること", () => {
    act(() => {
      useAudioTimeStore.getState().setCurrentTime(90);
    });

    render(
      <PlayerProgress
        duration={180}
        formattedDuration="3:00"
        currentTime={30}
        formattedCurrentTime="0:30"
        onSeek={mockOnSeek}
      />
    );

    expect(screen.getByText("0:30")).toBeInTheDocument();
    const slider = screen.getByRole("slider") as HTMLInputElement;
    // 30 / 180 * 100
    expect(parseFloat(slider.value)).toBeCloseTo(16.666, 2);
  });

  it("シーク操作で onSeek が呼ばれること", () => {
    render(
      <PlayerProgress
        duration={200}
        formattedDuration="3:20"
        onSeek={mockOnSeek}
      />
    );

    fireEvent.change(screen.getByRole("slider"), { target: { value: "50" } });
    expect(mockOnSeek).toHaveBeenCalledWith(100);
  });
});
