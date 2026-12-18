"use client";

import React, { useState, useRef, memo } from "react";
import { Spotlight } from "@/types";
import useSpotlightModal from "@/hooks/modal/useSpotlightModal";
import ScrollableContainer from "./common/ScrollableContainer";
import useGetSpotlight from "@/hooks/data/useGetSpotlight";
import useHoverArrows from "@/hooks/utils/useHoverArrows";

interface SpotlightBoardProps {
  spotlightData: Spotlight[];
}

// コンポーネント関数を定義
const SpotlightBoardComponent: React.FC<SpotlightBoardProps> = ({
  spotlightData,
}) => {
  const { showArrows, onMouseEnter, onMouseLeave } = useHoverArrows();
  const [isMuted, setIsMuted] = useState(true);
  const videoRefs = useRef<HTMLVideoElement[]>([]);
  const openSpotlightModal = useSpotlightModal((state) => state.onOpen);

  // TanStack Queryを使用してスポットライトデータを取得
  // propsで渡されたデータをinitialDataとして使用し、キャッシュの無効化が機能するようにする
  const { spotlights, isLoading, error } = useGetSpotlight(spotlightData);

  const handleVideoHover = (index: number) => {
    if (videoRefs.current[index]) {
      videoRefs.current[index]
        .play()
        .catch((error) => console.log("Video play failed:", error));
    }
  };

  const handleVideoLeave = () => {
    videoRefs.current.forEach((video) => {
      if (video) video.pause();
    });
  };

  const handleMuteToggle = () => {
    setIsMuted(!isMuted);
  };

  return (
    <div
      className="w-full cursor-pointer relative"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-10">
          <p className="text-center text-theme-400 animate-pulse font-mono tracking-[0.5em] text-lg">
            [ SYSTEM LOADING... ]
          </p>
          <div className="w-48 h-1 bg-theme-900 mt-2 overflow-hidden relative">
             <div className="absolute top-0 left-0 h-full bg-theme-500 animate-slide-in w-1/2" />
          </div>
        </div>
      ) : error ? (
        <p className="text-red-500 text-center font-mono">[ ERROR: {error.message} ]</p>
      ) : (
        <ScrollableContainer showArrows={showArrows} className="p-4">
          <div className="flex gap-4">
            {spotlights.map((item, index) => {
              const posterUrl = item.thumbnail_path || undefined;

              return (
                <div
                  key={item.id}
                  className="flex-none w-40 relative aspect-[9/16] rounded-xl overflow-hidden shadow-lg border border-theme-500/20 hover:border-theme-400 hover:shadow-[0_0_15px_rgba(var(--theme-500),0.3)] transition-all duration-300 hover:scale-105 group cyber-glitch"
                  onMouseEnter={() => handleVideoHover(index)}
                  onMouseLeave={handleVideoLeave}
                  onClick={() => openSpotlightModal(item)}
                >
                  <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent via-transparent to-theme-900/60 z-10 pointer-events-none" />
                  <video
                    ref={(el) => {
                      if (el) videoRefs.current[index] = el;
                    }}
                    src={item.video_path}
                    poster={posterUrl}
                    preload={posterUrl ? "none" : "metadata"}
                    muted={isMuted}
                    playsInline
                    loop
                    className="w-full h-full object-cover transition-opacity duration-500 group-hover:opacity-90"
                  />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMuteToggle();
                  }}
                  className="absolute bottom-2 right-2 p-2 rounded-full bg-theme-900/50 hover:bg-theme-500/40 backdrop-blur-md transition-colors z-20 border border-theme-500/30"
                >
                  <svg
                    className="w-4 h-4 text-theme-300"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    {isMuted ? (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM16 12l4 4m0-4l-4 4"
                      />
                    ) : (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                      />
                    )}
                  </svg>
                </button>
              </div>
              );
            })}
          </div>
        </ScrollableContainer>
      )}
    </div>
  );
};

// displayName を設定
SpotlightBoardComponent.displayName = "SpotlightBoard";

// memo でラップしてエクスポート
const SpotlightBoard = memo(SpotlightBoardComponent);

export default SpotlightBoard;
