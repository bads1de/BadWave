import { useCallback } from "react";
import { globalAudioPlayerRef } from "@/hooks/audio/useAudioWave";
import { AudioEngine } from "@/libs/audio/AudioEngine";

/**
 * オーディオのグローバルな制御を行うためのカスタムフック
 * 
 * メインプレイヤーと波形プレイヤー（Pulseページなど）の間の
 * 相互作用を管理するために使用します。
 */
export const useAudioControl = () => {
  /**
   * メインプレイヤーを停止（一時停止）する関数
   */
  const stopMainPlayer = useCallback(() => {
    // 再生状態を更新
    if (globalAudioPlayerRef.pauseMainPlayer) {
      globalAudioPlayerRef.pauseMainPlayer();
    }

    // 実際のオーディオ要素を停止（子コンポーネントのアンマウントでrefがクリア済みの場合もAudioEngine経由で停止）
    const engine = AudioEngine.getInstance();
    const audioElement =
      globalAudioPlayerRef.mainPlayerAudioRef ?? engine.audio;
    if (audioElement) {
      audioElement.pause();
    }
    engine.scheduleSuspend?.();
  }, []);

  /**
   * 現在のアクティブなプレイヤーを取得
   */
  const getActivePlayer = useCallback(() => {
    return globalAudioPlayerRef.activePlayer;
  }, []);

  /**
   * アクティブなプレイヤーを設定
   */
  const setActivePlayer = useCallback((player: "main" | "wave" | null) => {
    globalAudioPlayerRef.activePlayer = player;
  }, []);

  return {
    stopMainPlayer,
    getActivePlayer,
    setActivePlayer,
  };
};

export default useAudioControl;
