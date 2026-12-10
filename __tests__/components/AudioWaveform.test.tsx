import { render, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import AudioWaveform from "@/components/AudioWaveform";
import useAudioWaveStore from "@/hooks/audio/useAudioWave";

jest.mock("@/libs/audio/AudioEngine", () => {
  const mockAnalyser = {
    frequencyBinCount: 1024,
    getByteFrequencyData: jest.fn(),
    getByteTimeDomainData: jest.fn(),
  };
  const mockAudioCtx = {
    createAnalyser: () => mockAnalyser,
    currentTime: 0,
    sampleRate: 44100,
  };
  return {
    AudioEngine: {
      getInstance: jest.fn(() => ({
        audioCtx: mockAudioCtx,
        analyser: mockAnalyser,
        audio: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          currentTime: 0,
        },
      })),
    },
  };
});

jest.mock("@/hooks/stores/useEqualizerStore", () => ({
  __esModule: true,
  default: () => ({
    bands: [
      { freq: 60, gain: 0 },
      { freq: 230, gain: 0 },
      { freq: 910, gain: 0 },
      { freq: 4000, gain: 0 },
      { freq: 14000, gain: 0 },
    ],
    isEnabled: false,
  }),
}));

jest.mock("framer-motion", () => ({
  motion: { div: "div", canvas: "canvas" },
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));

jest.mock("next/image", () => "img");

// Mock AudioContext for Jest environment (not available in jsdom)
class MockAudioContext {
  createAnalyser() {
    return {
      frequencyBinCount: 1024,
      getByteFrequencyData: jest.fn(),
      getByteTimeDomainData: jest.fn(),
      connect: jest.fn(),
      disconnect: jest.fn(),
    };
  }
  createMediaElementSource() {
    return { connect: jest.fn() };
  }
  get currentTime() { return 0; }
  get sampleRate() { return 44100; }
  close() { return Promise.resolve(); }
  resume() { return Promise.resolve(); }
}

const mockAudioContext = new MockAudioContext();
(window as { AudioContext?: unknown }).AudioContext = jest.fn(() => mockAudioContext);
(window as { webkitAudioContext?: unknown }).webkitAudioContext = undefined;

beforeEach(() => {
  const mockContext = {
    fillRect: jest.fn(),
    clearRect: jest.fn(),
    getImageData: jest.fn(() => ({ data: new Array(4) })),
    putImageData: jest.fn(),
    createImageData: jest.fn(() => []),
    setTransform: jest.fn(),
    drawImage: jest.fn(),
    save: jest.fn(),
    fillText: jest.fn(),
    restore: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    closePath: jest.fn(),
    stroke: jest.fn(),
    translate: jest.fn(),
    scale: jest.fn(),
    rotate: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    measureText: jest.fn(() => ({ width: 0 })),
    transform: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    createLinearGradient: jest.fn(() => ({
      addColorStop: jest.fn(),
    })),
    canvas: { width: 300, height: 100 },
  } as unknown as CanvasRenderingContext2D;

  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(mockContext);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("components/AudioWaveform", () => {
  const defaultProps = {
    audioUrl: "/songs/test.mp3",
    songId: "song-1",
    primaryColor: "#ff00ff",
    secondaryColor: "#00ffff",
    imageUrl: "/images/test.jpg",
    onPlayPause: jest.fn(),
    onEnded: jest.fn(),
  };

  it("AudioWaveformがレンダリングされる", () => {
    const { container } = render(<AudioWaveform {...defaultProps} />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it("canvas要素が存在する", () => {
    render(<AudioWaveform {...defaultProps} />);
    const canvas = document.querySelector("canvas");
    expect(canvas).toBeInTheDocument();
  });

  it("canvasクリック時にonPlayPauseのみを呼び出し二重トグルしない", () => {
    const onPlayPause = jest.fn();
    const playSpy = jest.fn().mockResolvedValue(undefined);
    const pauseSpy = jest.fn();
    useAudioWaveStore.setState({
      play: playSpy,
      pause: pauseSpy,
      isPlaying: false,
    });

    render(<AudioWaveform {...defaultProps} onPlayPause={onPlayPause} />);
    const canvas = document.querySelector("canvas")!;
    fireEvent.click(canvas);

    expect(onPlayPause).toHaveBeenCalledTimes(1);
    expect(playSpy).not.toHaveBeenCalled();
    expect(pauseSpy).not.toHaveBeenCalled();
  });

  it("アンマウント時にcancelAnimationFrameで描画ループを停止する", () => {
    const rafSpy = jest.spyOn(window, "requestAnimationFrame").mockReturnValue(123);
    const cafSpy = jest.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    useAudioWaveStore.setState({
      isPlaying: true,
      analyser: {
        frequencyBinCount: 32,
        getByteFrequencyData: jest.fn(),
      } as unknown as AnalyserNode,
    });
    const { unmount } = render(<AudioWaveform {...defaultProps} />);
    unmount();

    expect(cafSpy).toHaveBeenCalled();
    rafSpy.mockRestore();
    cafSpy.mockRestore();
  });
});
