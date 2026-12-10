import React, { useEffect, useRef, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import useAudioWaveStore from "@/hooks/audio/useAudioWave";
import useLatestRef from "@/hooks/utils/useLatestRef";

/**
 * オーディオ波形コンポーネントのプロパティ型定義
 */
interface AudioWaveformProps {
  audioUrl: string; // 再生するオーディオファイルのURL
  onPlayPause: () => void; // 再生/一時停止ボタンが押されたときのコールバック
  onEnded: () => void; // 再生が終了したときのコールバック
  primaryColor: string; // 波形のメインカラー
  secondaryColor: string; // 波形のサブカラー
  imageUrl: string; // カバー画像のURL
  songId: string; // 曲のID
}

/**
 * オーディオ波形を表示するコンポーネント
 * オーディオの周波数データを取得し、キャンバスにリアルタイムな波形を描画します
 * 再生終了時にはカバー画像を表示します
 */
const AudioWaveform = ({
  primaryColor = "#00ff87", // デフォルトのメインカラー
  secondaryColor = "#60efff", // デフォルトのサブカラー
  imageUrl,
  audioUrl,
  songId,
  onPlayPause,
  onEnded,
}: AudioWaveformProps) => {
  // キャンバスとアニメーションの参照
  const canvasRef = useRef<HTMLCanvasElement>(null); // 波形描画用キャンバスの参照
  const animationRef = useRef<number | undefined>(undefined); // アニメーションフレームIDの参照
  const mousePositionRef = useRef({ x: 0, y: 0 }); // マウス位置（60fps描画ループから最新値を参照）

  const {
    analyser,
    currentTime,
    duration,
    isPlaying,
    isEnded,
    play,
    pause,
    initializeAudio,
    cleanup,
    setIsEnded,
  } = useAudioWaveStore();

  const analyserRef = useLatestRef(analyser);
  const currentTimeRef = useLatestRef(currentTime);
  const durationRef = useLatestRef(duration);
  const isPlayingRef = useLatestRef(isPlaying);
  const primaryColorRef = useLatestRef(primaryColor);
  const secondaryColorRef = useLatestRef(secondaryColor);

  // 再生終了時に親へ通知
  useEffect(() => {
    if (isEnded && onEnded) {
      onEnded();
    }
  }, [isEnded, onEnded]);

  /**
   * コンポーネントのマウント時と依存値変更時の処理
   * オーディオを初期化し、アンマウント時にクリーンアップ
   */
  useEffect(() => {
    initializeAudio(audioUrl, songId);
    return () => {
      cleanup();
    };
  }, [songId, initializeAudio, audioUrl, cleanup]);

  /**
   * マウス移動時のハンドラー
   * キャンバス上のマウス位置を計算してRefを更新（再レンダリングを起こさない）
   */
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    mousePositionRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  /**
   * アニメーション終了時のハンドラー
   * 再生終了時にオーディオをリセットし、次の再生の準備をする
   */
  const handleExitComplete = async () => {
    if (isEnded) {
      // オーディオをリセットして再初期化
      cleanup();
      await initializeAudio(audioUrl, songId);

      // 状態をリセット
      setIsEnded(false);

      // キャンバスのアニメーションをリセット
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
    }
  };

  /**
   * 再生状態またはアナライザーが変化したときの描画制御（最新値はRef経由で参照しstale closureを防ぐ）
   */
  useEffect(() => {
    if (!isPlaying || !analyser) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
      return;
    }

    const draw = () => {
      const canvas = canvasRef.current;
      const currentAnalyser = analyserRef.current;
      if (!canvas || !currentAnalyser) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const currentPrimaryColor = primaryColorRef.current;
      const currentSecondaryColor = secondaryColorRef.current;
      const currentDuration = durationRef.current;
      const playing = isPlayingRef.current;

      // 周波数データを取得
      const bufferLength = currentAnalyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      currentAnalyser.getByteFrequencyData(dataArray);

      // キャンバスをクリア
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // サイバーパンクな背景グリッドを描画
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(0, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      const gridSize = 30;
      for (let i = 0; i < canvas.width; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }
      for (let i = 0; i < canvas.height; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
      }

      // 背景グラデーションを設定
      const bgGradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
      bgGradient.addColorStop(0, "rgba(10, 10, 15, 0.9)");
      bgGradient.addColorStop(1, "rgba(10, 10, 15, 0.7)");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 共通バー用グラデーションを作成（ループ外で1回生成）
      const centerY = canvas.height / 2; // キャンバスの垂直中心
      const barWidth = (canvas.width / bufferLength) * 2; // 各バーの幅
      const barGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      barGradient.addColorStop(0, currentPrimaryColor);
      barGradient.addColorStop(0.5, currentSecondaryColor);
      barGradient.addColorStop(1, currentPrimaryColor);
      ctx.fillStyle = barGradient;
      ctx.shadowBlur = playing ? 15 : 0;
      ctx.shadowColor = currentPrimaryColor;

      let x = 0; // 描画開始位置
      const mouseX = mousePositionRef.current.x;

      // 各周波数バンドに対して波形バーを描画
      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * (canvas.height / 2);

        // マウス位置に基づいてインタラクティブな効果を追加
        const distanceFromMouse = Math.abs(x - mouseX);
        const heightMultiplier = Math.max(
          1,
          1.5 - distanceFromMouse / (canvas.width / 4)
        );
        const adjustedHeight = barHeight * heightMultiplier;

        // 上部・下部のバーを描画
        ctx.fillRect(x, centerY - adjustedHeight, barWidth, adjustedHeight);
        ctx.fillRect(x, centerY, barWidth, adjustedHeight);

        x += barWidth + 1;
      }

      // 再生進捗バーを描画
      if (currentDuration > 0) {
        const progress = Math.min(1, Math.max(0, currentTimeRef.current / currentDuration));

        ctx.shadowBlur = 20;
        ctx.shadowColor = currentSecondaryColor;

        ctx.beginPath();
        ctx.strokeStyle = currentSecondaryColor;
        ctx.lineWidth = 3;

        // グリッチ風の進捗バー
        const glitchOffset = playing ? (Math.random() > 0.95 ? (Math.random() - 0.5) * 4 : 0) : 0;
        ctx.moveTo(0, canvas.height - 5 + glitchOffset);
        ctx.lineTo(canvas.width * progress, canvas.height - 5 + glitchOffset);
        ctx.stroke();
      }

      // スキャンライン（走査線）のエフェクト
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
      for (let i = 0; i < canvas.height; i += 4) {
        ctx.fillRect(0, i, canvas.width, 1);
      }

      // アニメーションフレームを要求して連続的に描画
      animationRef.current = requestAnimationFrame(draw);
    };

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
    };
  }, [
    isPlaying,
    analyser,
    analyserRef,
    currentTimeRef,
    durationRef,
    isPlayingRef,
    primaryColorRef,
    secondaryColorRef,
  ]);

  /**
   * コンポーネントのレンダリング
   * 再生状態に応じて波形またはカバー画像を表示
   */
  return (
    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm overflow-hidden">
      {/* アニメーション付きのコンテンツ切り替え */}
      <AnimatePresence mode="wait" onExitComplete={handleExitComplete}>
        {/* 再生終了時はカバー画像を表示 */}
        {isEnded && !isPlaying ? (
          <motion.div
            key="image"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.5 }}
            className="relative h-full w-full"
          >
            <Image
              fill
              src={imageUrl}
              alt="Cover"
              className="object-cover opacity-40"
              sizes="100vw"
            />
          </motion.div>
        ) : (
          /* 再生中は波形を表示 */
          <motion.div
            key="waveform"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            transition={{ duration: 0.5 }}
            className="relative h-full"
          >
            {/* 波形描画用キャンバス */}
            <canvas
              ref={canvasRef}
              width={1000}
              height={200}
              className="w-full h-full cursor-pointer transition-all duration-500 opacity-100"
              onClick={() => {
                if (onPlayPause) {
                  onPlayPause();
                  return;
                }
                if (isPlaying) {
                  pause();
                } else {
                  play();
                }
              }} // クリックで再生/一時停止切り替え
              onMouseMove={handleMouseMove} // マウス移動でインタラクティブな効果
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// メモ化されたコンポーネントをエクスポート
export default memo(AudioWaveform);
