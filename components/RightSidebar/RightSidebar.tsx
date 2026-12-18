"use client";

import React from "react";
import GridBackground from "@/components/common/GridBackground";
import usePlayer from "@/hooks/player/usePlayer";
import useGetSongById from "@/hooks/data/useGetSongById";
import FullScreenLayout from "./FullScreenLayout";
import { twMerge } from "tailwind-merge";
import { usePathname } from "next/navigation";
import { ROUTES } from "@/constants";

interface RightSidebarProps {
  children: React.ReactNode;
}

const RightSidebar: React.FC<RightSidebarProps> = ({ children }) => {
  const activeId = usePlayer((state) => state.activeId);
  const nextSongId = usePlayer((state) => state.getNextSongId());
  const { song } = useGetSongById(activeId);
  const { song: nextSong } = useGetSongById(nextSongId);
  const pathname = usePathname();
  const isPulsePage = pathname === ROUTES.PULSE;

  const currentSong = song;
  const nextTrack = nextSong;

  // pulseページではRightSidebarを非表示
  const showRightSidebar = !!currentSong && !isPulsePage;

  return (
    <div className={twMerge(`flex h-full`, activeId && "h-full")}>
      <main className="h-full flex-1 overflow-y-auto ">{children}</main>
      {showRightSidebar && (
        <div
          className={twMerge(
            "hidden xl:flex w-96 flex-col h-full",
            "bg-[#0a0a0f] border-l border-theme-500/20 shadow-[-10px_0_30px_rgba(0,0,0,0.8)]",
            "p-2 transition-all duration-700 z-40 relative"
          )}
        >
          {/* 背景装飾 */}
          <GridBackground lineOpacity={0.5} opacity={0.03} />
          
          <FullScreenLayout
            song={currentSong!}
            videoPath={song?.video_path}
            imagePath={song?.image_path}
            nextSong={nextTrack}
            nextImagePath={nextTrack?.image_path}
          />
        </div>
      )}
    </div>
  );
};

export default RightSidebar;
