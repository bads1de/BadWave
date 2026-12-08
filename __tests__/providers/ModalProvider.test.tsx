import { act, render, screen } from "@testing-library/react";
import ModalProvider from "@/providers/ModalProvider";
import useAuthModal from "@/hooks/auth/useAuthModal";
import useUploadModal from "@/hooks/modal/useUploadModal";
import usePlaylistModal from "@/hooks/modal/usePlaylistModal";
import useSpotlightModal from "@/hooks/modal/useSpotlightModal";
import useSpotLightUploadModal from "@/hooks/modal/useSpotLightUpload";
import usePulseUploadModal from "@/hooks/modal/usePulseUploadModal";
import type { Spotlight } from "@/types";

jest.mock("@/components/Modals/AuthModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () => React.createElement("div", { "data-testid": "auth-modal" }),
  };
});

jest.mock("@/components/Modals/UploadModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () => React.createElement("div", { "data-testid": "upload-modal" }),
  };
});

jest.mock("@/components/Modals/PlaylistModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () => React.createElement("div", { "data-testid": "playlist-modal" }),
  };
});

jest.mock("@/components/Modals/SpotlightModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () => React.createElement("div", { "data-testid": "spotlight-modal" }),
  };
});

jest.mock("@/components/Modals/SpotlightUploadModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () =>
      React.createElement("div", { "data-testid": "spotlight-upload-modal" }),
  };
});

jest.mock("@/components/Modals/PulseUploadModal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () =>
      React.createElement("div", { "data-testid": "pulse-upload-modal" }),
  };
});

const ALL_TEST_IDS = [
  "auth-modal",
  "upload-modal",
  "playlist-modal",
  "spotlight-modal",
  "spotlight-upload-modal",
  "pulse-upload-modal",
] as const;

const mockSpotlight: Spotlight = {
  id: "spotlight-1",
  title: "Test Spotlight",
  author: "Test Author",
  genre: "Test Genre",
  description: "Test Description",
  video_path: "/videos/test.mp4",
  created_at: "2024-01-01T00:00:00.000Z",
};

const closeAllModals = () => {
  useAuthModal.getState().onClose();
  useUploadModal.getState().onClose();
  usePlaylistModal.getState().onClose();
  useSpotlightModal.getState().onClose();
  useSpotLightUploadModal.getState().onClose();
  usePulseUploadModal.getState().onClose();
};

describe("providers/ModalProvider", () => {
  beforeEach(() => {
    act(() => {
      closeAllModals();
    });
  });

  afterEach(() => {
    act(() => {
      closeAllModals();
    });
  });

  it("全モーダルが閉じている初期状態ではどのモーダルもレンダリングされない", () => {
    render(<ModalProvider />);

    for (const testId of ALL_TEST_IDS) {
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    }
  });

  it.each([
    {
      name: "AuthModal",
      testId: "auth-modal",
      open: () => useAuthModal.getState().onOpen(),
      close: () => useAuthModal.getState().onClose(),
    },
    {
      name: "UploadModal",
      testId: "upload-modal",
      open: () => useUploadModal.getState().onOpen(),
      close: () => useUploadModal.getState().onClose(),
    },
    {
      name: "PlaylistModal",
      testId: "playlist-modal",
      open: () => usePlaylistModal.getState().onOpen(),
      close: () => usePlaylistModal.getState().onClose(),
    },
    {
      name: "SpotlightModal",
      testId: "spotlight-modal",
      open: () => useSpotlightModal.getState().onOpen(mockSpotlight),
      close: () => useSpotlightModal.getState().onClose(),
    },
    {
      name: "SpotlightUploadModal",
      testId: "spotlight-upload-modal",
      open: () => useSpotLightUploadModal.getState().onOpen(),
      close: () => useSpotLightUploadModal.getState().onClose(),
    },
    {
      name: "PulseUploadModal",
      testId: "pulse-upload-modal",
      open: () => usePulseUploadModal.getState().onOpen(),
      close: () => usePulseUploadModal.getState().onClose(),
    },
  ])(
    "$name を開いたときだけ該当モーダルがマウントされ、閉じるとアンマウントされる",
    async ({ testId, open, close }) => {
      render(<ModalProvider />);

      act(() => {
        open();
      });

      expect(await screen.findByTestId(testId)).toBeInTheDocument();
      for (const otherId of ALL_TEST_IDS) {
        if (otherId !== testId) {
          expect(screen.queryByTestId(otherId)).not.toBeInTheDocument();
        }
      }

      act(() => {
        close();
      });

      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    }
  );
});
