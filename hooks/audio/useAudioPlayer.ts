import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import usePlayer from "@/hooks/player/usePlayer";
import { isMobile } from "react-device-detect";
import useAudioWaveStore, {
  globalAudioPlayerRef,
} from "@/hooks/audio/useAudioWave";
import useVolumeStore from "@/hooks/stores/useVolumeStore";
import usePlaybackStateStore, {
  POSITION_SAVE_INTERVAL_MS,
} from "@/hooks/stores/usePlaybackStateStore";
import useAudioTimeStore from "@/hooks/stores/useAudioTimeStore";
import useLatestRef from "@/hooks/utils/useLatestRef";
import { AudioEngine } from "@/libs/audio/AudioEngine";
import { createAudioErrorHandler } from "@/hooks/audio/audioErrorHandler";
import { formatTime } from "@/libs/utils/utils";

/**
 * オーディオプレイヤーの状態と操作を管理するカスタムフック
 *
 * @param {string} songUrl - 再生する曲のURL
 * @returns {Object} プレイヤーの状態と操作関数を含むオブジェクト
 */
const useAudioPlayer = (songUrl: string) => {
  const activeId = usePlayer((state) => state.activeId);
  const ids = usePlayer((state) => state.ids);
  const setId = usePlayer((state) => state.setId);
  const getNextSongId = usePlayer((state) => state.getNextSongId);
  const getPreviousSongId = usePlayer((state) => state.getPreviousSongId);
  const storeToggleRepeat = usePlayer((state) => state.toggleRepeat);
  const storeToggleShuffle = usePlayer((state) => state.toggleShuffle);
  const isRepeating = usePlayer((state) => state.isRepeating);
  const isShuffling = usePlayer((state) => state.isShuffling);

  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [prevSongUrl, setPrevSongUrl] = useState(songUrl);

  if (prevSongUrl !== songUrl) {
    setPrevSongUrl(songUrl);
    setDuration(0);
  }

  // モバイルは固定値1を使用、デスクトップはストアから取得
  const [mobileVolume] = useState(1);
  const storedVolume = useVolumeStore((state) => state.volume);

  // モバイルかデスクトップかで使用するボリュームを切り替え
  const volume = isMobile ? mobileVolume : storedVolume;

  // 波形プレイヤーの停止関数を取得
  const pauseWavePlayer = useAudioWaveStore((state) => state.pause);

  // 再生状態の保存用（個別セレクタ購読）
  const savePlaybackState = usePlaybackStateStore((state) => state.savePlaybackState);
  const updatePosition = usePlaybackStateStore((state) => state.updatePosition);
  const savedSongId = usePlaybackStateStore((state) => state.songId);
  const playbackStateHydrated = usePlaybackStateStore((state) => state.hasHydrated);
  const isRestoring = usePlaybackStateStore((state) => state.isRestoring);
  const setIsRestoring = usePlaybackStateStore((state) => state.setIsRestoring);
  const lastSaveTimeRef = useRef<number>(0);
  const hasRestoredRef = useRef<boolean>(false);

  // エラーハンドラ
  const errorHandlerRef = useRef(
    createAudioErrorHandler({
      maxConsecutiveErrors: 3,
      skipDelayMs: 500,
      setIsPlaying,
      onPlayNext: () => onPlayNextRef.current(),
    }),
  );

  useEffect(() => {
    const handler = errorHandlerRef.current;
    return () => {
      handler.cleanup();
    };
  }, []);

  // --- useLatestRef: イベントリスナー内から最新の状態を参照するため ---
  const isRestoringRef = useLatestRef(isRestoring);
  const activeIdRef = useLatestRef(activeId);
  const idsRef = useLatestRef(ids);
  const savePlaybackStateRef = useLatestRef(savePlaybackState);

  // AudioEngineインスタンスを初期化
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    if (!engine.isInitialized) {
      engine.initialize();
    }
  }, []);

  // グローバル参照にメインプレイヤーの情報を登録
  useEffect(() => {
    globalAudioPlayerRef.mainPlayerAudioRef = AudioEngine.getInstance().audio;
    globalAudioPlayerRef.pauseMainPlayer = () => setIsPlaying(false);

    return () => {
      globalAudioPlayerRef.mainPlayerAudioRef = null;
      globalAudioPlayerRef.pauseMainPlayer = null;
    };
  }, []);

  const handlePlay = useCallback(() => {
    // 再生を開始する場合、波形プレイヤーを停止する
    if (!isPlaying) {
      pauseWavePlayer();
      globalAudioPlayerRef.activePlayer = "main";
      void Promise.resolve(
        AudioEngine.getInstance().resumeContext?.()
      ).catch(() => {});
      // 復元中フラグをクリア（以降は通常の自動再生を許可）
      if (isRestoring) {
        setIsRestoring(false);
      }
    }
    setIsPlaying((prev) => !prev);
  }, [isPlaying, pauseWavePlayer, isRestoring, setIsRestoring]);

  const handleSeek = useCallback(
    (time: number) => {
      const audioEl = AudioEngine.getInstance().audio;
      if (audioEl) {
        audioEl.currentTime = time;
        useAudioTimeStore.getState().setCurrentTime(time);
        // シーク時に再生位置を保存
        const currentActiveId = activeIdRef.current;
        if (currentActiveId) {
          savePlaybackState(currentActiveId, time, idsRef.current);
        }
      }
    },
    [activeIdRef, idsRef, savePlaybackState],
  );

  // 次の曲を再生する関数
  const onPlayNext = useCallback(() => {
    const nextSongId = getNextSongId();
    if (nextSongId) {
      setId(nextSongId);
    }
  }, [getNextSongId, setId]);

  // onPlayNextをRef経由で参照
  const onPlayNextRef = useLatestRef(onPlayNext);

  // 前の曲を再生する関数
  const onPlayPrevious = useCallback(() => {
    if (isRepeating) {
      const audioEl = AudioEngine.getInstance().audio;
      if (audioEl) {
        audioEl.currentTime = 0;
        useAudioTimeStore.getState().setCurrentTime(0);
      }
    } else {
      const prevSongId = getPreviousSongId();
      if (prevSongId) {
        setId(prevSongId);
      }
    }
  }, [isRepeating, getPreviousSongId, setId]);

  // リピート切り替え関数
  const toggleRepeat = useCallback(() => {
    storeToggleRepeat();
  }, [storeToggleRepeat]);

  // シャッフル切り替え関数
  const toggleShuffle = useCallback(() => {
    storeToggleShuffle();
  }, [storeToggleShuffle]);

  // audio.loopをisRepeatingと同期（リピート時はブラウザネイティブで処理）
  useEffect(() => {
    const audioEl = AudioEngine.getInstance().audio;
    if (audioEl) {
      audioEl.loop = isRepeating;
    }
  }, [isRepeating]);

  // オーディオ要素のイベントリスナーを設定
  useEffect(() => {
    const engine = AudioEngine.getInstance();
    const audioEl = engine.audio;
    if (!audioEl) return;

    const handleTimeUpdate = () => {
      useAudioTimeStore.getState().setCurrentTime(audioEl.currentTime);
    };
    const handleLoadedMetadata = () => setDuration(audioEl.duration);

    // audio.loop=true の時は ended イベントが発火しないため、次曲処理のみ
    const handleEnded = () => {
      onPlayNextRef.current();
    };

    const handleCanPlayThrough = () => {
      errorHandlerRef.current.resetErrors();
      if (!isRestoringRef.current) {
        // AbortError（play()がpause()によって中断された場合）は無視する
        audioEl.play().catch((e) => {
          if (e.name !== "AbortError") {
            console.error("Auto-play failed:", e);
          }
        });
      }
    };

    const handleError = (e: Event) => {
      const mediaError = audioEl.error;
      console.error("Audio error:", {
        code: mediaError?.code,
        message: mediaError?.message,
        src: audioEl.src,
        event: e,
      });
      errorHandlerRef.current.handleError();
    };

    const handlePlayEvent = () => {
      setIsPlaying(true);
      void Promise.resolve(engine.resumeContext?.()).catch(() => {});
    };

    const handlePause = () => {
      setIsPlaying(false);
      engine.scheduleSuspend?.();
      const currentActiveId = activeIdRef.current;
      if (currentActiveId) {
        savePlaybackStateRef.current(currentActiveId, audioEl.currentTime, idsRef.current);
      }
    };

    audioEl.addEventListener("timeupdate", handleTimeUpdate);
    audioEl.addEventListener("loadedmetadata", handleLoadedMetadata);
    audioEl.addEventListener("ended", handleEnded);
    audioEl.addEventListener("canplaythrough", handleCanPlayThrough);
    audioEl.addEventListener("play", handlePlayEvent);
    audioEl.addEventListener("pause", handlePause);
    audioEl.addEventListener("error", handleError);

    return () => {
      audioEl.removeEventListener("timeupdate", handleTimeUpdate);
      audioEl.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audioEl.removeEventListener("ended", handleEnded);
      audioEl.removeEventListener("canplaythrough", handleCanPlayThrough);
      audioEl.removeEventListener("play", handlePlayEvent);
      audioEl.removeEventListener("pause", handlePause);
      audioEl.removeEventListener("error", handleError);
    };
  }, [songUrl, isRestoringRef, onPlayNextRef, activeIdRef, idsRef, savePlaybackStateRef]);

  useEffect(() => {
    const audioEl = AudioEngine.getInstance().audio;
    if (!audioEl) return;

    if (isPlaying) {
      // AbortError（play()がpause()によって中断された場合）は無視する
      audioEl.play().catch((e) => {
        if (e.name !== "AbortError") {
          console.error("Play failed:", e);
        }
      });
    } else {
      audioEl.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    const audioEl = AudioEngine.getInstance().audio;
    if (!audioEl) return;
    audioEl.volume = volume;
  }, [volume]);

  useEffect(() => {
    useAudioTimeStore.getState().reset();
    const engine = AudioEngine.getInstance();
    engine.cancelScheduledSuspend?.();
    const audioEl = engine.audio;
    if (!audioEl || !songUrl) return;

    // 前の曲を停止してリセット
    audioEl.pause();

    // crossOriginをURLに応じて動的に設定
    audioEl.crossOrigin =
      songUrl.startsWith("blob:") || songUrl.startsWith("file:")
        ? null
        : "anonymous";

    // 新しいソースを設定
    audioEl.src = songUrl;
    audioEl.currentTime = 0;

    // 明示的にロードして再生を開始
    audioEl.load();
  }, [songUrl]);

  // 定期的な再生位置の保存（5秒ごと、デバウンス）
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const audioEl = AudioEngine.getInstance().audio;
      const currentActiveId = activeIdRef.current;
      if (audioEl && currentActiveId) {
        const now = Date.now();
        if (now - lastSaveTimeRef.current >= POSITION_SAVE_INTERVAL_MS) {
          updatePosition(audioEl.currentTime);
          lastSaveTimeRef.current = now;
        }
      }
    }, POSITION_SAVE_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isPlaying, activeIdRef, updatePosition]);

  // ページ離脱時に再生位置を保存
  useEffect(() => {
    const handleBeforeUnload = () => {
      const audioEl = AudioEngine.getInstance().audio;
      const currentActiveId = activeIdRef.current;
      if (audioEl && currentActiveId) {
        savePlaybackState(currentActiveId, audioEl.currentTime, idsRef.current);
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [activeIdRef, idsRef, savePlaybackState]);

  // 保存された再生位置から復元
  useEffect(() => {
    const audioEl = AudioEngine.getInstance().audio;
    const savedPosition = usePlaybackStateStore.getState().position;
    if (
      !audioEl ||
      !playbackStateHydrated ||
      hasRestoredRef.current ||
      !savedSongId ||
      !activeId
    ) {
      return;
    }

    // 保存された曲と現在の曲が一致する場合のみ復元
    if (savedSongId === activeId && savedPosition > 0) {
      const handleCanPlay = () => {
        if (!hasRestoredRef.current && savedPosition > 0) {
          audioEl.currentTime = savedPosition;
          useAudioTimeStore.getState().setCurrentTime(savedPosition);
          hasRestoredRef.current = true;
        }
      };

      audioEl.addEventListener("canplay", handleCanPlay, { once: true });
      return () => audioEl.removeEventListener("canplay", handleCanPlay);
    }
  }, [playbackStateHydrated, savedSongId, activeId]);

  const formattedDuration = useMemo(() => formatTime(duration), [duration]);

  return {
    formattedDuration,
    duration,
    isPlaying,
    isRepeating,
    isShuffling,
    handlePlay,
    handleSeek,
    onPlayNext,
    onPlayPrevious,
    toggleRepeat,
    toggleShuffle,
  };
};

export default useAudioPlayer;
