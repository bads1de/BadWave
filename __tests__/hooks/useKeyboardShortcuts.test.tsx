import { renderHook, act } from "@testing-library/react";
import useKeyboardShortcuts from "@/hooks/useKeyboardShortcuts";
import useVolumeStore from "@/hooks/stores/useVolumeStore";
import useAudioWaveStore, {
  globalAudioPlayerRef,
} from "@/hooks/audio/useAudioWave";
import { AudioEngine } from "@/libs/audio/AudioEngine";

describe("hooks/useKeyboardShortcuts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    globalAudioPlayerRef.activePlayer = null;
    globalAudioPlayerRef.mainPlayerAudioRef = null;
    useVolumeStore.setState({ volume: 0.5 });
  });

  it("toggles wave player via useAudioWaveStore when activePlayer is wave", () => {
    const playMock = jest.fn().mockResolvedValue(undefined);
    const pauseMock = jest.fn();

    globalAudioPlayerRef.activePlayer = "wave";
    useAudioWaveStore.setState({
      isPlaying: false,
      play: playMock,
      pause: pauseMock,
      audioElement: { paused: true } as unknown as HTMLAudioElement,
    });

    renderHook(() => useKeyboardShortcuts());

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    });
    expect(playMock).toHaveBeenCalledTimes(1);

    useAudioWaveStore.setState({ isPlaying: true });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k" }));
    });
    expect(pauseMock).toHaveBeenCalledTimes(1);
  });

  it("synchronizes mute toggle (M key) with useVolumeStore", () => {
    const mockAudio = { paused: true, muted: false } as unknown as HTMLAudioElement;
    const engine = AudioEngine.getInstance();
    engine.audio = mockAudio;

    renderHook(() => useKeyboardShortcuts());

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "m" }));
    });
    expect(useVolumeStore.getState().volume).toBe(0);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "M" }));
    });
    expect(useVolumeStore.getState().volume).toBe(0.5);
  });

  it("calls AudioEngine.resumeContext synchronously when resuming main player via Space or K", () => {
    const playMock = jest.fn().mockResolvedValue(undefined);
    const mockAudio = {
      paused: true,
      play: playMock,
      pause: jest.fn(),
    } as unknown as HTMLAudioElement;
    const engine = AudioEngine.getInstance();
    engine.audio = mockAudio;
    const resumeSpy = jest
      .spyOn(engine, "resumeContext")
      .mockResolvedValue(undefined);

    renderHook(() => useKeyboardShortcuts());

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    });
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(playMock).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k" }));
    });
    expect(resumeSpy).toHaveBeenCalledTimes(2);
    expect(playMock).toHaveBeenCalledTimes(2);

    resumeSpy.mockRestore();
  });
});
