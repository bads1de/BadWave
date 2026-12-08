"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import useAuthModal from "@/hooks/auth/useAuthModal";
import useUploadModal from "@/hooks/modal/useUploadModal";
import usePlaylistModal from "@/hooks/modal/usePlaylistModal";
import useSpotlightModal from "@/hooks/modal/useSpotlightModal";
import useSpotLightUploadModal from "@/hooks/modal/useSpotLightUpload";
import usePulseUploadModal from "@/hooks/modal/usePulseUploadModal";

const AuthModal = dynamic(() => import("@/components/Modals/AuthModal"), {
  ssr: false,
});
const UploadModal = dynamic(() => import("@/components/Modals/UploadModal"), {
  ssr: false,
});
const PlaylistModal = dynamic(
  () => import("@/components/Modals/PlaylistModal"),
  { ssr: false }
);
const SpotlightModal = dynamic(
  () => import("@/components/Modals/SpotlightModal"),
  { ssr: false }
);
const SpotlightUploadModal = dynamic(
  () => import("@/components/Modals/SpotlightUploadModal"),
  { ssr: false }
);
const PulseUploadModal = dynamic(
  () => import("@/components/Modals/PulseUploadModal"),
  { ssr: false }
);

const ModalProvider: React.FC = () => {
  // ハイドレーションエラーを防ぐため、クライアントでのマウント後にのみモーダルを描画する
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isAuthOpen = useAuthModal((s) => s.isOpen);
  const isUploadOpen = useUploadModal((s) => s.isOpen);
  const isPlaylistOpen = usePlaylistModal((s) => s.isOpen);
  const isSpotlightOpen = useSpotlightModal((s) => s.isOpen);
  const isSpotlightUploadOpen = useSpotLightUploadModal((s) => s.isOpen);
  const isPulseUploadOpen = usePulseUploadModal((s) => s.isOpen);

  if (!isMounted) {
    return null;
  }

  return (
    <>
      {isAuthOpen && <AuthModal />}
      {isUploadOpen && <UploadModal />}
      {isPlaylistOpen && <PlaylistModal />}
      {isSpotlightOpen && <SpotlightModal />}
      {isSpotlightUploadOpen && <SpotlightUploadModal />}
      {isPulseUploadOpen && <PulseUploadModal />}
    </>
  );
};

export default ModalProvider;
