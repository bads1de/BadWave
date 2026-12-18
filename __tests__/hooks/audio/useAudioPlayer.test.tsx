import { renderHook, act } from "@testing-library/react";
import useAudioPlayer from "@/hooks/audio/useAudioPlayer";
import usePlayer from "@/hooks/player/usePlayer";
import usePlaybackStateStore from "@/hooks/stores/usePlaybackStateStore";
import useAudioTimeStore from "@/hooks/stores/useAudioTimeStore";

// Mock AudioEngine
const mockAudio = {
  currentTime: 0,
  duration: 0,
  play: jest.fn().mockResolvedValue(undefined),
  pause: jest.fn(),
  load: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  src: "",
  volume: 1,
  crossOrigin: null as string | null,
} as unknown as HTMLAudioElement;

const mockEngine = {
  isInitialized: false,
  initialize: jest.fn(),
  audio: mockAudio,
  resumeContext: jest.fn(),
  scheduleSuspend: jest.fn(),
  cancelScheduledSuspend: jest.fn(),
};

jest.mock("@/libs/audio/AudioEngine", () => ({
  AudioEngine: {
    getInstance: jest.fn(() => mockEngine),
  },
}));

// Mock hooks
jest.mock("@/hooks/player/usePlayer", () => {
  const mockState = {
    ids: ["song-1", "song-2"] as string[],
    activeId: "song-1" as string | undefined,
    isRepeating: false,
    isShuffling: false,
    toggleRepeat: jest.fn(),
    toggleShuffle: jest.fn(),
    getNextSongId: jest.fn(),
    getPreviousSongId: jest.fn(),
    setId: jest.fn(),
  };
  const fn = (selector?: (state: unknown) => unknown) =>
    selector ? selector(fn) : fn;
  Object.assign(fn, mockState);
  return {
    __esModule: true,
    default: fn,
  };
});

jest.mock("@/hooks/audio/useAudioWave", () => {
  const mockState = {
    pause: jest.fn(),
  };
  const fn = (selector: (state: unknown) => unknown) => (selector ? selector(mockState) : mockState);
  return {
    __esModule: true,
    default: fn,
    globalAudioPlayerRef: {
      mainPlayerAudioRef: null,
      pauseMainPlayer: null,
      activePlayer: null,
    },
  };
});

// Mock icons
jest.mock("react-icons/bs", () => ({
  BsPauseFill: () => null,
  BsPlayFill: () => null,
}));
jest.mock("react-icons/hi2", () => ({
  HiSpeakerWave: () => null,
  HiSpeakerXMark: () => null,
}));

describe("useAudioPlayer", () => {
  const songUrl = "test-song.mp3";

  beforeEach(() => {
    jest.clearAllMocks();
    useAudioTimeStore.getState().reset();
    mockAudio.currentTime = 0;
    mockEngine.isInitialized = false;
  });

  it("should initialize with default values", () => {
    const { result } = renderHook(() => useAudioPlayer(songUrl));

    expect(result.current.isPlaying).toBe(false);
    expect(useAudioTimeStore.getState().currentTime).toBe(0);
    expect(mockEngine.initialize).toHaveBeenCalled();
  });

  it("should toggle play state", () => {
    const { result } = renderHook(() => useAudioPlayer(songUrl));

    act(() => {
      result.current.handlePlay();
    });

    expect(result.current.isPlaying).toBe(true);
  });

  it("should seek to a specific time", () => {
    const { result } = renderHook(() => useAudioPlayer(songUrl));

    act(() => {
      result.current.handleSeek(30);
    });

    expect(mockAudio.currentTime).toBe(30);
    expect(useAudioTimeStore.getState().currentTime).toBe(30);
  });

  it("should handle next song logic", () => {
    const player = usePlayer as unknown as { getNextSongId: jest.Mock; setId: jest.Mock };
    player.getNextSongId.mockReturnValue("next-id");

    const { result } = renderHook(() => useAudioPlayer(songUrl));

    act(() => {
      result.current.onPlayNext();
    });

    expect(player.setId).toHaveBeenCalledWith("next-id");
  });

  it("should update time store on seek without returning currentTime state", () => {
    const { result } = renderHook(() => useAudioPlayer(songUrl));

    act(() => {
      result.current.handleSeek(65);
    });

    expect(useAudioTimeStore.getState().currentTime).toBe(65);
    expect("currentTime" in result.current).toBe(false);
    expect("formattedCurrentTime" in result.current).toBe(false);
  });

  it("should register error event listener", () => {
    renderHook(() => useAudioPlayer(songUrl));

    const addEventListenerCalls = (mockAudio.addEventListener as jest.Mock).mock.calls;
    const errorListener = addEventListenerCalls.find(([event]) => event === "error");
    expect(errorListener).toBeDefined();
  });

  it("should remove error event listener on cleanup", () => {
    const { unmount } = renderHook(() => useAudioPlayer(songUrl));
    unmount();

    const removeEventListenerCalls = (mockAudio.removeEventListener as jest.Mock).mock.calls;
    const errorListener = removeEventListenerCalls.find(([event]) => event === "error");
    expect(errorListener).toBeDefined();
  });

  it("should set crossOrigin to anonymous for remote URLs", () => {
    renderHook(() => useAudioPlayer("https://example.com/song.mp3"));

    expect(mockAudio.crossOrigin).toBe("anonymous");
  });

  it("should set crossOrigin to null for blob URLs", () => {
    renderHook(() => useAudioPlayer("blob:http://localhost/some-id"));

    expect(mockAudio.crossOrigin).toBeNull();
  });

  it("should set crossOrigin to null for file URLs", () => {
    renderHook(() => useAudioPlayer("file:///path/to/song.mp3"));

    expect(mockAudio.crossOrigin).toBeNull();
  });

  it("should reset error count on canplaythrough", () => {
    renderHook(() => useAudioPlayer(songUrl));

    const addEventListenerCalls = (mockAudio.addEventListener as jest.Mock).mock.calls;
    const canplaythroughCall = addEventListenerCalls.find(([event]) => event === "canplaythrough");
    expect(canplaythroughCall).toBeDefined();
  });

  it("should save latest activeId and ids on pause without stale closure", () => {
    const player = usePlayer as unknown as {
      activeId: string | undefined;
      ids: string[];
    };
    player.activeId = "song-1";
    player.ids = ["song-1", "song-2"];

    const { rerender } = renderHook(({ url }) => useAudioPlayer(url), {
      initialProps: { url: songUrl },
    });

    // キューと再生曲を同URLのまま変更した状態を模擬
    player.activeId = "song-99";
    player.ids = ["song-99", "song-100"];
    rerender({ url: songUrl });

    const pauseCall = (mockAudio.addEventListener as jest.Mock).mock.calls.find(
      ([event]) => event === "pause"
    );
    expect(pauseCall).toBeDefined();

    mockAudio.currentTime = 12;
    act(() => {
      pauseCall![1]();
    });

    expect(usePlaybackStateStore.getState().songId).toBe("song-99");
    expect(usePlaybackStateStore.getState().playlist).toEqual(["song-99", "song-100"]);
  });

  it("timeupdate 発火時に useAudioPlayer を再レンダリングせず useAudioTimeStore のみ更新すること", () => {
    let renderCount = 0;
    renderHook(() => {
      renderCount++;
      return useAudioPlayer(songUrl);
    });

    const initialRenderCount = renderCount;
    const timeUpdateCalls = (mockAudio.addEventListener as jest.Mock).mock.calls.filter(
      ([event]) => event === "timeupdate"
    );
    const timeUpdateHandler = timeUpdateCalls[timeUpdateCalls.length - 1]?.[1];
    expect(timeUpdateHandler).toBeDefined();

    act(() => {
      mockAudio.currentTime = 12.5;
      timeUpdateHandler();
      mockAudio.currentTime = 13.0;
      timeUpdateHandler();
    });

    expect(renderCount).toBe(initialRenderCount);
    expect(useAudioTimeStore.getState().currentTime).toBe(13.0);
  });

  it("usePlaybackStateStore の position 更新で useAudioPlayer が再レンダリングされないこと", () => {
    let renderCount = 0;
    renderHook(() => {
      renderCount++;
      return useAudioPlayer(songUrl);
    });

    const initialRenderCount = renderCount;

    act(() => {
      usePlaybackStateStore.getState().updatePosition(45);
    });

    expect(renderCount).toBe(initialRenderCount);
  });

  it("songUrl 変更時に useAudioTimeStore の currentTime が 0 にリセットされること", () => {
    const { rerender } = renderHook(({ url }) => useAudioPlayer(url), {
      initialProps: { url: songUrl },
    });

    act(() => {
      useAudioTimeStore.getState().setCurrentTime(42);
    });
    expect(useAudioTimeStore.getState().currentTime).toBe(42);

    rerender({ url: "another-song.mp3" });
    expect(useAudioTimeStore.getState().currentTime).toBe(0);
  });

  it("一時停止イベントで scheduleSuspend、再生イベントで resumeContext、曲切替で cancelScheduledSuspend を呼ぶこと", () => {
    const { rerender } = renderHook(({ url }) => useAudioPlayer(url), {
      initialProps: { url: songUrl },
    });

    mockEngine.cancelScheduledSuspend.mockClear();
    mockEngine.scheduleSuspend.mockClear();
    mockEngine.resumeContext.mockClear();

    const pauseCall = (mockAudio.addEventListener as jest.Mock).mock.calls.find(
      ([event]) => event === "pause"
    );
    const playCall = (mockAudio.addEventListener as jest.Mock).mock.calls.find(
      ([event]) => event === "play"
    );

    act(() => {
      pauseCall![1]();
    });
    expect(mockEngine.scheduleSuspend).toHaveBeenCalledTimes(1);

    act(() => {
      playCall![1]();
    });
    expect(mockEngine.resumeContext).toHaveBeenCalledTimes(1);

    rerender({ url: "next-song.mp3" });
    expect(mockEngine.cancelScheduledSuspend).toHaveBeenCalledTimes(1);
  });
});