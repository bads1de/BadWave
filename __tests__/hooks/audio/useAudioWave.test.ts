import { renderHook, act } from "@testing-library/react";
import useAudioWaveStore from "@/hooks/audio/useAudioWave";

// Mock Web Audio API classes
class MockAudioContext {
  state = "suspended";
  createAnalyser = jest.fn(() => ({
    connect: jest.fn(),
    fftSize: 2048,
  }));
  createMediaElementSource = jest.fn(() => ({
    connect: jest.fn(),
  }));
  destination = {};
  resume = jest.fn().mockResolvedValue(undefined);
  close = jest.fn().mockResolvedValue(undefined);
}

class MockAudio {
  crossOrigin = "";
  volume = 1;
  src = "";
  currentTime = 0;
  duration = 0;
  readyState = 0; // HAVE_NOTHING
  
  addEventListener = jest.fn();
  removeEventListener = jest.fn();
  play = jest.fn().mockResolvedValue(undefined);
  pause = jest.fn();
  load = jest.fn();

  constructor(url?: string) {
    if (url) {
      this.src = url;
    }
  }
}

global.AudioContext = MockAudioContext as unknown as typeof AudioContext;
global.window.AudioContext = MockAudioContext as unknown as typeof AudioContext;
global.Audio = MockAudio as unknown as typeof Audio;

describe("hooks/audio/useAudioWave", () => {
  beforeEach(() => {
    const { result } = renderHook(() => useAudioWaveStore());
    act(() => {
      result.current.cleanup();
    });
  });

  it("initializes audio correctly", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
    });

    expect(result.current.audioContext).toBeInstanceOf(MockAudioContext);
    expect(result.current.audioElement).toBeInstanceOf(MockAudio);
    expect(result.current.currentSongId).toBe("song-1");
    expect(result.current.audioUrl).toBe("test.mp3");
  });

  it("plays audio", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
    });

    // Mock readyState to allow play
    if (result.current.audioElement) {
      (result.current.audioElement as { readyState: number }).readyState = 4; // HAVE_ENOUGH_DATA
    }

    await act(async () => {
      await result.current.play();
    });

    expect(result.current.isPlaying).toBe(true);
    expect(result.current.audioElement?.play).toHaveBeenCalled();
  });

  it("pauses audio", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
      // Set playing state manually or via play
      result.current.setIsPlaying(true);
    });

    act(() => {
      result.current.pause();
    });

    expect(result.current.isPlaying).toBe(false);
    expect(result.current.audioElement?.pause).toHaveBeenCalled();
  });

  it("seeks audio", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
    });

    act(() => {
      result.current.seek(30);
    });

    expect(result.current.currentTime).toBe(30);
    expect(result.current.audioElement?.currentTime).toBe(30);
  });

  it("removes all registered event listeners and closes AudioContext on cleanup", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
    });

    const audio = result.current.audioElement!;
    const ctx = result.current.audioContext!;
    expect(audio.crossOrigin).toBe("anonymous");

    const addCalls = (audio.addEventListener as jest.Mock).mock.calls;
    const registeredEvents = addCalls.map(([event]: [string]) => event);
    expect(registeredEvents).toEqual(
      expect.arrayContaining(["timeupdate", "loadedmetadata", "ended", "play", "pause"])
    );

    act(() => {
      result.current.cleanup();
    });

    const removeCalls = (audio.removeEventListener as jest.Mock).mock.calls;
    addCalls.forEach(([event, handler]: [string, unknown]) => {
      expect(removeCalls).toContainEqual([event, handler]);
    });
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });

  it("syncs isPlaying when native play and pause events fire", async () => {
    const { result } = renderHook(() => useAudioWaveStore());

    await act(async () => {
      await result.current.initializeAudio("test.mp3", "song-1");
    });

    const audio = result.current.audioElement!;
    const addCalls = (audio.addEventListener as jest.Mock).mock.calls;
    const playHandler = addCalls.find(([event]: [string]) => event === "play")?.[1] as () => void;
    const pauseHandler = addCalls.find(([event]: [string]) => event === "pause")?.[1] as () => void;

    act(() => {
      playHandler();
    });
    expect(result.current.isPlaying).toBe(true);

    act(() => {
      pauseHandler();
    });
    expect(result.current.isPlaying).toBe(false);
  });
});
