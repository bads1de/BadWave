import { useEffect, useRef, useCallback } from "react";
import useEffectStore, {
  ROTATION_SPEED_VALUES,
  RotationSpeed,
} from "@/hooks/stores/useEffectStore";
import useSpatialStore from "@/hooks/stores/useSpatialStore";
import usePlaybackRateStore from "@/hooks/stores/usePlaybackRateStore";
import useNightCoreStore from "@/hooks/stores/useNightCoreStore";
import { AudioEngine } from "@/libs/audio/AudioEngine";

/**
 * オーディオエフェクト全般を管理する統合フック
 * - Spatial Audio (空間オーディオ)
 * - Slowed + Reverb
 * - 8D Audio
 * - Retro Mode
 * - Bass Boost
 */
const useAudioEffects = () => {
  // Stores
  const {
    isSlowedReverb,
    toggleSlowedReverb,
    is8DAudioEnabled,
    rotationSpeed,
    toggle8DAudio,
    setRotationSpeed,
    isRetroEnabled,
    toggleRetro,
    isBassBoostEnabled,
    toggleBassBoost,
  } = useEffectStore();

  const { isSpatialEnabled, toggleSpatialEnabled } = useSpatialStore();
  const isNightCoreEnabled = useNightCoreStore((state) => state.isEnabled);
  const setRate = usePlaybackRateStore((state) => state.setRate);
  const shouldDisablePitchPreserve = isSlowedReverb || isNightCoreEnabled;

  // --- Slowed + Reverb Logic ---
  const previousRateRef = useRef<number | null>(null);

  useEffect(() => {
    const engine = AudioEngine.getInstance();

    if (isSlowedReverb) {
      const currentRate = usePlaybackRateStore.getState().rate;
      if (currentRate !== 0.85) {
        previousRateRef.current = currentRate;
      } else if (previousRateRef.current === null) {
        previousRateRef.current = 1.0;
      }

      setRate(0.85);
      engine.setPreservesPitch(false);
      engine.setSlowedReverbMode(true);
    } else {
      engine.setPreservesPitch(!isNightCoreEnabled);
      engine.setSlowedReverbMode(false);

      if (previousRateRef.current !== null) {
        setRate(previousRateRef.current);
      }
    }
  }, [isSlowedReverb, isNightCoreEnabled, setRate]);

  // --- NightCore Pitch Logic ---
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    engine.setPreservesPitch(!shouldDisablePitchPreserve);
  }, [shouldDisablePitchPreserve]);

  // --- Spatial Audio Logic ---
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    engine.setSpatialMode(isSpatialEnabled);
  }, [isSpatialEnabled]);

  // --- 8D Audio Logic ---
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.isInitialized) return;

    const rotationPeriod = ROTATION_SPEED_VALUES[rotationSpeed];
    engine.set8DAudioMode(is8DAudioEnabled, rotationPeriod);
  }, [is8DAudioEnabled, rotationSpeed]);

  const change8DRotationSpeed = useCallback(
    (speed: RotationSpeed) => {
      setRotationSpeed(speed);
    },
    [setRotationSpeed]
  );

  // --- Retro Logic ---
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.isInitialized) return;

    engine.setRetroMode(isRetroEnabled);
  }, [isRetroEnabled]);

  // --- Bass Boost Logic ---
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.isInitialized) return;

    engine.setBassBoostMode(isBassBoostEnabled);
  }, [isBassBoostEnabled]);

  // --- 再生開始時の再適用ロジック ---
  const applyEffects = useCallback(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.isInitialized) return;

    // Spatial
    engine.setSpatialMode(isSpatialEnabled);

    // 8D Audio
    const rotationPeriod = ROTATION_SPEED_VALUES[rotationSpeed];
    engine.set8DAudioMode(is8DAudioEnabled, rotationPeriod);

    // Retro
    engine.setRetroMode(isRetroEnabled);

    // Bass Boost
    engine.setBassBoostMode(isBassBoostEnabled);

    // Slowed + Reverb & NightCore (モード設定とピッチ補正)
    engine.setSlowedReverbMode(isSlowedReverb);
    engine.setPreservesPitch(!shouldDisablePitchPreserve);
  }, [
    isSpatialEnabled,
    is8DAudioEnabled,
    rotationSpeed,
    isRetroEnabled,
    isBassBoostEnabled,
    isSlowedReverb,
    shouldDisablePitchPreserve,
  ]);

  // オーディオイベントリスナー
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    const audio = engine.audio;
    if (!audio) return;

    const handleDurationChange = () => {
      engine.setPreservesPitch(!shouldDisablePitchPreserve);
    };

    const handlePlay = () => {
      if (!engine.isInitialized) {
        engine.initialize();
      }
      // 初期化直後や再生再開時にエフェクトを確実に適用
      applyEffects();
    };

    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("play", handlePlay);

    return () => {
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("play", handlePlay);
    };
  }, [shouldDisablePitchPreserve, applyEffects]);

  return {
    // Spatial
    isSpatialEnabled,
    toggleSpatialEnabled,

    // Slowed + Reverb
    isSlowedReverb,
    toggleSlowedReverb,

    // 8D Audio
    is8DAudioEnabled,
    rotationSpeed,
    toggle8DAudio,
    change8DRotationSpeed,

    // Retro
    isRetroEnabled,
    toggleRetro,

    // Bass Boost
    isBassBoostEnabled,
    toggleBassBoost,
  };
};

export default useAudioEffects;
