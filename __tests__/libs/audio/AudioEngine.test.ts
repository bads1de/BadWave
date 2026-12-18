/**
 * @jest-environment jsdom
 */
import { AudioEngine } from "@/libs/audio/AudioEngine";

interface MockAudioNode {
  connect: jest.Mock;
  disconnect: jest.Mock;
  gain: {
    value: number;
    linearRampToValueAtTime: jest.Mock;
    exponentialRampToValueAtTime: jest.Mock;
    setTargetAtTime: jest.Mock;
    cancelScheduledValues: jest.Mock;
    setValueAtTime: jest.Mock;
  };
  frequency: {
    value: number;
    linearRampToValueAtTime: jest.Mock;
    exponentialRampToValueAtTime: jest.Mock;
    setTargetAtTime: jest.Mock;
    cancelScheduledValues: jest.Mock;
    setValueAtTime: jest.Mock;
  };
  pan: {
    value: number;
  };
  Q: {
    value: number;
  };
  buffer: unknown;
  start: jest.Mock;
  stop: jest.Mock;
  curve: Float32Array | null;
  oversample: string;
  type: string;
}

let mockLinearRampToValueAtTime: jest.Mock;
let mockExponentialRampToValueAtTime: jest.Mock;
let mockCancelScheduledValues: jest.Mock;
let mockSetValueAtTime: jest.Mock;

const createMockAudioNode = (): MockAudioNode => ({
  connect: jest.fn(),
  disconnect: jest.fn(),
  gain: {
    value: 0,
    linearRampToValueAtTime: mockLinearRampToValueAtTime,
    exponentialRampToValueAtTime: mockExponentialRampToValueAtTime,
    setTargetAtTime: jest.fn(),
    cancelScheduledValues: mockCancelScheduledValues,
    setValueAtTime: mockSetValueAtTime,
  },
  frequency: {
    value: 0,
    linearRampToValueAtTime: mockLinearRampToValueAtTime,
    exponentialRampToValueAtTime: mockExponentialRampToValueAtTime,
    setTargetAtTime: jest.fn(),
    cancelScheduledValues: mockCancelScheduledValues,
    setValueAtTime: mockSetValueAtTime,
  },
  pan: {
    value: 0,
  },
  Q: {
    value: 0,
  },
  buffer: null,
  start: jest.fn(),
  stop: jest.fn(),
  curve: null,
  oversample: "none",
  type: "sine",
});

interface MockAudioContext {
  createMediaElementSource: jest.Mock;
  createBiquadFilter: jest.Mock;
  createGain: jest.Mock;
  createConvolver: jest.Mock;
  createStereoPanner: jest.Mock;
  createWaveShaper: jest.Mock;
  createOscillator: jest.Mock;
  createBuffer: jest.Mock;
  currentTime: number;
  sampleRate: number;
  state: string;
  resume: jest.Mock;
  suspend: jest.Mock;
  close: jest.Mock;
  destination: Record<string, unknown>;
}

let mockAudioContext: MockAudioContext;
let mockAudioElement: {
  crossOrigin: string;
  preservesPitch: boolean;
  paused: boolean;
};

function resetMocks() {
  mockLinearRampToValueAtTime = jest.fn();
  mockExponentialRampToValueAtTime = jest.fn();
  mockCancelScheduledValues = jest.fn();
  mockSetValueAtTime = jest.fn();

  mockAudioContext = {
    createMediaElementSource: jest.fn(() => createMockAudioNode()),
    createBiquadFilter: jest.fn(() => createMockAudioNode()),
    createGain: jest.fn(() => createMockAudioNode()),
    createConvolver: jest.fn(() => createMockAudioNode()),
    createStereoPanner: jest.fn(() => createMockAudioNode()),
    createWaveShaper: jest.fn(() => createMockAudioNode()),
    createOscillator: jest.fn(() => createMockAudioNode()),
    createBuffer: jest.fn(() => ({
      getChannelData: jest.fn(() => new Float32Array(100)),
    })),
    currentTime: 0,
    sampleRate: 44100,
    state: "suspended",
    resume: jest.fn().mockResolvedValue(undefined),
    suspend: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    destination: {},
  };

  mockAudioElement = {
    crossOrigin: "",
    preservesPitch: true,
    paused: true,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  resetMocks();
  (global.AudioContext as jest.Mock) = jest.fn(() => mockAudioContext);
  (global.Audio as jest.Mock) = jest.fn(() => mockAudioElement);
  (AudioEngine as unknown as { instance: AudioEngine | null }).instance = null;
});

afterEach(() => {
  jest.useRealTimers();
});

describe("AudioEngine", () => {
  let engine: AudioEngine;

  beforeEach(() => {
    engine = AudioEngine.getInstance();
  });

  describe("Singleton", () => {
    it("should be a singleton", () => {
      const engine2 = AudioEngine.getInstance();
      expect(engine).toBe(engine2);
    });
  });

  describe("initialize (minimal graph & bypass)", () => {
    it("should create only sourceNode and gainNode and connect directly to destination", () => {
      engine.initialize();

      expect(mockAudioContext.createMediaElementSource).toHaveBeenCalledTimes(1);
      expect(mockAudioContext.createGain).toHaveBeenCalledTimes(1);
      expect(mockAudioContext.createBiquadFilter).not.toHaveBeenCalled();
      expect(mockAudioContext.createConvolver).not.toHaveBeenCalled();
      expect(mockAudioContext.createStereoPanner).not.toHaveBeenCalled();
      expect(mockAudioContext.createWaveShaper).not.toHaveBeenCalled();
      expect(mockAudioContext.createOscillator).not.toHaveBeenCalled();
      expect(mockAudioContext.createBuffer).not.toHaveBeenCalled();

      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);
      expect(engine.gainNode?.connect).toHaveBeenCalledWith(
        mockAudioContext.destination
      );
      expect(engine.isInitialized).toBe(true);
    });

    it("should not re-initialize if already initialized", () => {
      engine.initialize();
      jest.clearAllMocks();

      engine.initialize();

      expect(mockAudioContext.createMediaElementSource).not.toHaveBeenCalled();
    });

    it("should not initialize when audio element is null", () => {
      engine.audio = null;
      engine.initialize();

      expect(engine.isInitialized).toBe(false);
    });

    it("should not fail when webkitAudioContext is used", () => {
      (global as { AudioContext?: typeof AudioContext }).AudioContext = undefined;
      (global as { webkitAudioContext?: unknown }).webkitAudioContext = jest.fn(
        () => mockAudioContext
      );

      const engine2 = AudioEngine.getInstance();
      engine2.initialize();

      expect(engine2.isInitialized).toBe(true);
    });

    it("should catch initialization error when AudioContext is unavailable", () => {
      (global as { AudioContext?: typeof AudioContext }).AudioContext = undefined;
      (global as { webkitAudioContext?: unknown }).webkitAudioContext = undefined;

      const engine2 = AudioEngine.getInstance();
      engine2.initialize();

      expect(engine2.isInitialized).toBe(false);
    });
  });

  describe("Equalizer dynamic bypass (setEqualizer)", () => {
    beforeEach(() => {
      engine.initialize();
      jest.clearAllMocks();
    });

    it("should not create EQ nodes when disabled or all gains are 0", () => {
      engine.setEqualizer(false, [5, 3, 0, 0, 0, 0]);
      engine.setEqualizer(true, [0, 0, 0, 0, 0, 0]);

      expect(mockAudioContext.createBiquadFilter).not.toHaveBeenCalled();
      expect(engine.filters).toHaveLength(0);
    });

    it("should lazily create 6 EQ filters and insert them when enabled with non-zero gain", () => {
      engine.setEqualizer(true, [3, 0, -2, 0, 4, 0]);

      expect(mockAudioContext.createBiquadFilter).toHaveBeenCalledTimes(6);
      expect(engine.filters).toHaveLength(6);
      expect(engine.filters[0].gain.value).toBe(3);
      expect(engine.filters[2].gain.value).toBe(-2);
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.filters[0]);
      expect(engine.filters[5].connect).toHaveBeenCalledWith(engine.gainNode);
    });

    it("should bypass EQ back to sourceNode -> gainNode when disabled or flattened", () => {
      engine.setEqualizer(true, [5, 0, 0, 0, 0, 0]);
      jest.clearAllMocks();

      engine.setEqualizer(false, [5, 0, 0, 0, 0, 0]);

      expect(engine.filters[0].gain.value).toBe(0);
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);
    });
  });

  describe("resumeContext / suspendContext / scheduleSuspend / cancelScheduledSuspend", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should resume suspended context", async () => {
      await engine.resumeContext();
      expect(mockAudioContext.resume).toHaveBeenCalledTimes(1);
    });

    it("should not resume context when not suspended", async () => {
      mockAudioContext.state = "running";
      await engine.resumeContext();
      expect(mockAudioContext.resume).not.toHaveBeenCalled();
    });

    it("should suspend running context", async () => {
      mockAudioContext.state = "running";
      await engine.suspendContext();
      expect(mockAudioContext.suspend).toHaveBeenCalledTimes(1);
    });

    it("should not suspend context when already suspended", async () => {
      mockAudioContext.state = "suspended";
      await engine.suspendContext();
      expect(mockAudioContext.suspend).not.toHaveBeenCalled();
    });

    it("should suspend after delay when audio remains paused", () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";
      mockAudioElement.paused = true;

      engine.scheduleSuspend(5000);
      jest.advanceTimersByTime(4999);
      expect(mockAudioContext.suspend).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(mockAudioContext.suspend).toHaveBeenCalledTimes(1);
    });

    it("should cancel scheduled suspend on cancelScheduledSuspend", () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";
      mockAudioElement.paused = true;

      engine.scheduleSuspend(5000);
      jest.advanceTimersByTime(2000);
      engine.cancelScheduledSuspend();
      jest.advanceTimersByTime(5000);

      expect(mockAudioContext.suspend).not.toHaveBeenCalled();
    });

    it("should cancel scheduled suspend on resumeContext", async () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";
      mockAudioElement.paused = true;

      engine.scheduleSuspend(5000);
      await engine.resumeContext();
      jest.advanceTimersByTime(6000);

      expect(mockAudioContext.suspend).not.toHaveBeenCalled();
    });

    it("should not suspend when audio is playing at timer expiration", () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";
      mockAudioElement.paused = false;

      engine.scheduleSuspend(5000);
      jest.advanceTimersByTime(5000);

      expect(mockAudioContext.suspend).not.toHaveBeenCalled();
    });
    it("should swallow suspend rejection without throwing or causing unhandled rejection", async () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";
      mockAudioElement.paused = true;
      mockAudioContext.suspend.mockRejectedValueOnce(
        new Error("InvalidStateError")
      );

      await expect(engine.suspendContext()).resolves.toBeUndefined();

      mockAudioContext.suspend.mockRejectedValueOnce(
        new Error("InvalidStateError")
      );
      engine.scheduleSuspend(5000);
      jest.advanceTimersByTime(5000);
      await Promise.resolve();
      expect(mockAudioContext.suspend).toHaveBeenCalledTimes(2);
    });
  });

  describe("setReverbGain & lazy convolver", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should lazily create convolver and 3s impulse buffer only when gain > 0", () => {
      engine.setReverbGain(0);
      expect(mockAudioContext.createConvolver).not.toHaveBeenCalled();
      expect(mockAudioContext.createBuffer).not.toHaveBeenCalled();

      engine.setReverbGain(0.5);
      expect(mockAudioContext.createConvolver).toHaveBeenCalledTimes(1);
      expect(mockAudioContext.createBuffer).toHaveBeenCalledTimes(1);
      expect(engine.reverbGainNode?.gain.value).toBe(0.5);
      expect(engine.convolver?.connect).toHaveBeenCalledWith(engine.gainNode);
    });

    it("should clamp reverb gain to min 0 and max 2.0", () => {
      engine.setReverbGain(5);
      expect(engine.reverbGainNode?.gain.value).toBe(2.0);

      engine.setReverbGain(-1);
      expect(engine.reverbGainNode?.gain.value).toBe(0);
    });

    it("should wait for reverb tail (3200ms) before disconnecting convolver and reuse buffer on re-enable", () => {
      jest.useFakeTimers();
      engine.setReverbGain(0.6);
      const convolver = engine.convolver!;
      const reverbGain = engine.reverbGainNode!;
      expect(mockAudioContext.createBuffer).toHaveBeenCalledTimes(1);

      engine.setReverbGain(0);
      jest.advanceTimersByTime(350);
      expect(reverbGain.disconnect).not.toHaveBeenCalled();
      expect(convolver.disconnect).not.toHaveBeenCalled();

      jest.advanceTimersByTime(2849);
      expect(reverbGain.disconnect).not.toHaveBeenCalled();
      expect(convolver.disconnect).not.toHaveBeenCalled();

      jest.advanceTimersByTime(1);
      expect(reverbGain.disconnect).toHaveBeenCalled();
      expect(convolver.disconnect).toHaveBeenCalled();

      engine.setReverbGain(0.8);
      expect(mockAudioContext.createBuffer).toHaveBeenCalledTimes(1);
      expect(mockAudioContext.createConvolver).toHaveBeenCalledTimes(1);
    });
  });

  describe("Spatial Mode & Slowed Reverb Mode", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should be a no-op when disabling spatial while not connected", () => {
      jest.clearAllMocks();
      engine.setSpatialMode(false);
      expect(mockAudioContext.createBiquadFilter).not.toHaveBeenCalled();
      expect(mockAudioContext.createConvolver).not.toHaveBeenCalled();
    });

    it("should lazily create spatialFilter & convolver on enable and bypass after delay", () => {
      jest.useFakeTimers();
      engine.setSpatialMode(true);

      expect(engine.spatialFilter).not.toBeNull();
      expect(mockExponentialRampToValueAtTime).toHaveBeenCalledWith(
        800,
        expect.any(Number)
      );
      expect(engine.reverbGainNode?.gain.value).toBe(0.8);

      jest.clearAllMocks();
      engine.setSpatialMode(false);
      expect(mockExponentialRampToValueAtTime).toHaveBeenCalledWith(
        22050,
        expect.any(Number)
      );
      expect(engine.reverbGainNode?.gain.value).toBe(0);

      jest.advanceTimersByTime(350);
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);
    });

    it("should respect priority Spatial > SlowedReverb > Off", () => {
      engine.setSpatialMode(true);
      expect(engine.reverbGainNode?.gain.value).toBe(0.8);

      engine.setSlowedReverbMode(true);
      expect(engine.reverbGainNode?.gain.value).toBe(0.8);

      engine.setSpatialMode(false);
      expect(engine.reverbGainNode?.gain.value).toBe(0.6);

      engine.setSlowedReverbMode(false);
      expect(engine.reverbGainNode?.gain.value).toBe(0);
    });
  });

  describe("setPreservesPitch", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should set preservesPitch on audio element", () => {
      engine.setPreservesPitch(true);
      expect((engine.audio as { preservesPitch: boolean }).preservesPitch).toBe(
        true
      );
      expect(
        (engine.audio as unknown as { mozPreservesPitch: boolean })
          .mozPreservesPitch
      ).toBe(true);
      expect(
        (engine.audio as unknown as { webkitPreservesPitch: boolean })
          .webkitPreservesPitch
      ).toBe(true);
    });

    it("should return early when audio is null", () => {
      engine.audio = null;
      engine.setPreservesPitch(false);
    });
  });

  describe("8D Audio Mode (dynamic LFO start/stop)", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should be a no-op when disabling while not connected", () => {
      jest.clearAllMocks();
      engine.set8DAudioMode(false);
      expect(mockAudioContext.createOscillator).not.toHaveBeenCalled();
      expect(mockAudioContext.createStereoPanner).not.toHaveBeenCalled();
    });

    it("should lazily create & start LFO on enable, stop/disconnect after delay, and recreate on re-enable", () => {
      jest.useFakeTimers();

      engine.set8DAudioMode(true, 4);
      expect(mockAudioContext.createOscillator).toHaveBeenCalledTimes(1);
      const firstOsc = mockAudioContext.createOscillator.mock
        .results[0].value as MockAudioNode;
      expect(firstOsc.start).toHaveBeenCalledTimes(1);
      expect(mockLinearRampToValueAtTime).toHaveBeenCalledWith(
        1,
        expect.any(Number)
      );

      // OFF -> fade out -> stop after delay
      engine.set8DAudioMode(false);
      expect(firstOsc.stop).not.toHaveBeenCalled();
      jest.advanceTimersByTime(350);
      expect(firstOsc.stop).toHaveBeenCalledTimes(1);
      expect(firstOsc.disconnect).toHaveBeenCalled();
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);

      // Re-enable -> creates a brand new OscillatorNode
      engine.set8DAudioMode(true, 2);
      expect(mockAudioContext.createOscillator).toHaveBeenCalledTimes(2);
      const secondOsc = mockAudioContext.createOscillator.mock
        .results[1].value as MockAudioNode;
      expect(secondOsc.start).toHaveBeenCalledTimes(1);
      expect(secondOsc.frequency.value).toBe(0.5);
    });

    it("should cancel pending LFO stop if re-enabled during fade-out", () => {
      jest.useFakeTimers();

      engine.set8DAudioMode(true, 4);
      const osc = mockAudioContext.createOscillator.mock
        .results[0].value as MockAudioNode;

      engine.set8DAudioMode(false);
      jest.advanceTimersByTime(100);
      engine.set8DAudioMode(true, 4);
      jest.advanceTimersByTime(400);

      expect(osc.stop).not.toHaveBeenCalled();
      expect(mockAudioContext.createOscillator).toHaveBeenCalledTimes(1);
    });

    it("should update rotation speed only when 8D is active", () => {
      engine.set8DRotationSpeed(2);
      expect(mockLinearRampToValueAtTime).not.toHaveBeenCalled();

      engine.set8DAudioMode(true, 4);
      jest.clearAllMocks();

      engine.set8DRotationSpeed(2);
      expect(mockLinearRampToValueAtTime).toHaveBeenCalledWith(
        0.5,
        expect.any(Number)
      );
    });
  });

  describe("Retro Mode (lazy nodes, curve cache & bypass)", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should be a no-op when disabling while not connected", () => {
      jest.clearAllMocks();
      engine.setRetroMode(false);
      expect(mockAudioContext.createWaveShaper).not.toHaveBeenCalled();
    });

    it("should lazily create retro nodes with retroHighPass=10Hz, cache distortion curve, and bypass on disable", () => {
      jest.useFakeTimers();

      engine.setRetroMode(true);
      expect(engine.retroHighPass).not.toBeNull();
      expect(engine.retroLowPass).not.toBeNull();
      expect(engine.distortionNode).not.toBeNull();
      expect(engine.distortionNode?.oversample).toBe("4x");
      expect(mockCancelScheduledValues).toHaveBeenCalled();
      expect(mockSetValueAtTime).toHaveBeenCalled();
      expect(mockExponentialRampToValueAtTime).toHaveBeenCalledWith(
        400,
        expect.any(Number)
      );
      const firstCurve = engine.distortionNode!.curve;
      expect(firstCurve).toBeInstanceOf(Float32Array);

      engine.setRetroMode(false);
      expect(engine.distortionNode!.curve).toBeNull();
      jest.advanceTimersByTime(350);
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);

      // Re-enable reuses cached curve reference
      engine.setRetroMode(true);
      expect(engine.distortionNode!.curve).toBe(firstCurve);
    });

    it("should return early when context is null", () => {
      engine.context = null;
      engine.setRetroMode(true);
      expect(engine.distortionNode).toBeNull();
    });
  });

  describe("Bass Boost Mode (lazy node & bypass)", () => {
    beforeEach(() => {
      engine.initialize();
    });

    it("should be a no-op when disabling while not connected", () => {
      jest.clearAllMocks();
      engine.setBassBoostMode(false);
      expect(mockAudioContext.createBiquadFilter).not.toHaveBeenCalled();
    });

    it("should bypass Bass Boost node after delay", () => {
      jest.useFakeTimers();

      engine.setBassBoostMode(true);
      expect(engine.bassBoostFilter).not.toBeNull();
      expect(mockLinearRampToValueAtTime).toHaveBeenCalledWith(
        9,
        expect.any(Number)
      );

      jest.clearAllMocks();
      engine.setBassBoostMode(false);
      expect(mockLinearRampToValueAtTime).toHaveBeenCalledWith(
        0,
        expect.any(Number)
      );

      jest.advanceTimersByTime(350);
      expect(engine.sourceNode?.connect).toHaveBeenCalledWith(engine.gainNode);
    });

    it("should reset AudioParams to neutral values on bypass completion even when context is suspended", () => {
      jest.useFakeTimers();
      mockAudioContext.state = "running";

      engine.setSpatialMode(true);
      engine.set8DAudioMode(true, 4);
      const lfoGain = mockAudioContext.createGain.mock.results[2]
        ?.value as MockAudioNode;
      engine.setRetroMode(true);
      engine.setBassBoostMode(true);

      // Simulate suspended state where currentTime stops advancing
      mockAudioContext.state = "suspended";
      engine.spatialFilter!.frequency.value = 800;
      lfoGain.gain.value = 1;
      engine.stereoPanner!.pan.value = 0.7;
      engine.retroHighPass!.frequency.value = 400;
      engine.retroLowPass!.frequency.value = 2500;
      engine.bassBoostFilter!.gain.value = 9;

      jest.clearAllMocks();
      engine.setSpatialMode(false);
      engine.set8DAudioMode(false);
      engine.setRetroMode(false);
      engine.setBassBoostMode(false);

      jest.clearAllMocks();
      jest.advanceTimersByTime(350);

      expect(mockCancelScheduledValues).toHaveBeenCalled();
      expect(mockSetValueAtTime).toHaveBeenCalledWith(22050, 0);
      expect(mockSetValueAtTime).toHaveBeenCalledWith(10, 0);
      expect(mockSetValueAtTime).toHaveBeenCalledWith(0, 0);
      expect(engine.spatialFilter!.frequency.value).toBe(22050);
      expect(lfoGain.gain.value).toBe(0);
      expect(engine.stereoPanner!.pan.value).toBe(0);
      expect(engine.retroHighPass!.frequency.value).toBe(10);
      expect(engine.retroLowPass!.frequency.value).toBe(22050);
      expect(engine.bassBoostFilter!.gain.value).toBe(0);
    });
  });

  describe("Lifecycle & subscribeInitialized", () => {
    it("notifies subscribeInitialized listeners on initialize", () => {
      const listener = jest.fn();
      const unsubscribe = engine.subscribeInitialized(listener);

      engine.initialize();
      expect(listener).toHaveBeenCalledTimes(1);

      unsubscribe();
    });

    it("disposes AudioContext, clears scheduled timers, and resets state", async () => {
      jest.useFakeTimers();
      engine.initialize();
      mockAudioContext.state = "running";
      mockAudioElement.paused = true;

      engine.set8DAudioMode(true, 4);
      engine.set8DAudioMode(false);
      engine.scheduleSuspend(5000);

      await engine.dispose();
      jest.advanceTimersByTime(10000);

      expect(mockAudioContext.suspend).not.toHaveBeenCalled();
      expect(engine.isInitialized).toBe(false);
      expect(engine.context).toBeNull();
      expect(engine.filters).toHaveLength(0);
    });
  });
});
