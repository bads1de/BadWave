import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import SpotlightModal from "@/components/Modals/SpotlightModal";

// Mock HTMLVideoElement.play to return a Promise (needed for the .catch() call in the component)
beforeEach(() => {
  mockVolume = 0.8;
  mockSelectedItem = {
    id: "spotlight-1",
    title: "Test Spotlight",
    author: "Test Author",
    description: "This is a test description",
    genre: "Electronic",
    href: "/spotlight/test",
    image: "/images/test.jpg",
    video_path: "/videos/test.mp4",
  };
  jest.spyOn(HTMLVideoElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

jest.mock("next/image", () => "img");

jest.mock("framer-motion", () => ({
  motion: { div: "div" },
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));

jest.mock("@/hooks/stores/useColorSchemeStore", () => ({
  __esModule: true,
  default: () => ({
    colorSchemeId: "neon",
    getColorScheme: () => ({
      id: "neon",
      name: "Neon",
      accent: "#ff00ff",
      accentFrom: "#ff00ff",
      accentTo: "#00ffff",
      text: "#ffffff",
      bg: "#0a0a0f",
      colors: { theme500: "6, 182, 212", glow: "0, 255, 255" },
    }),
    hasHydrated: true,
  }),
}));

let mockSelectedItem: {
  id: string;
  title: string;
  author: string;
  description: string;
  genre: string;
  href: string;
  image: string;
  video_path: string;
  thumbnail_path?: string;
} = {
  id: "spotlight-1",
  title: "Test Spotlight",
  author: "Test Author",
  description: "This is a test description",
  genre: "Electronic",
  href: "/spotlight/test",
  image: "/images/test.jpg",
  video_path: "/videos/test.mp4",
};

let mockVolume = 0.8;

jest.mock("@/hooks/modal/useSpotlightModal", () => {
  const store = (selector?: (data: unknown) => unknown) => {
    const data = {
      isOpen: true,
      onClose: jest.fn(),
      selectedItem: mockSelectedItem,
    };
    return selector ? selector(data) : data;
  };
  store.getState = () => ({ selectedItem: mockSelectedItem });
  store.setState = jest.fn();
  store.subscribe = jest.fn();
  store.destroy = jest.fn();
  return {
    __esModule: true,
    default: store,
  };
});

jest.mock("@/hooks/stores/useVolumeStore", () => ({
  __esModule: true,
  default: (selector?: (s: { volume: number }) => unknown) => {
    const state = { volume: mockVolume };
    return selector ? selector(state) : state;
  },
}));

jest.mock("@/components/ui/avatar", () => ({
  Avatar: "div",
  AvatarImage: "img",
  AvatarFallback: "div",
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// Mock Dialog component from shadcn/ui
jest.mock("@/components/ui/dialog", () => ({
  Dialog: "div",
  DialogContent: "div",
  DialogHeader: "div",
  DialogTitle: "div",
  DialogDescription: "div",
}));

describe("components/Modals/SpotlightModal", () => {
  it("スポットライトのタイトルが表示される", () => {
    render(<SpotlightModal />);
    expect(screen.getByText("Test Spotlight")).toBeInTheDocument();
  });

  it("作者名が表示される", () => {
    render(<SpotlightModal />);
    expect(screen.getByText("Test Author")).toBeInTheDocument();
  });

  it("説明文が表示される", () => {
    render(<SpotlightModal />);
    expect(screen.getByText("This is a test description")).toBeInTheDocument();
  });

  it("video 要素を1本のみ描画すること（2重デコード廃止）", () => {
    const { container } = render(<SpotlightModal />);
    expect(container.querySelectorAll("video")).toHaveLength(1);
  });

  it("音量変更時に video.volume のみ更新し play を再実行しないこと", () => {
    const { container, rerender } = render(<SpotlightModal />);
    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video.volume).toBeCloseTo(0.4);
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1);

    mockVolume = 0.4;
    rerender(<SpotlightModal />);

    expect(video.volume).toBeCloseTo(0.2);
    expect(HTMLVideoElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it("thumbnail_path の有無に応じて背景を切り替えること", () => {
    const { container, rerender } = render(<SpotlightModal />);
    expect(
      container.querySelector('[data-testid="spotlight-ambient-gradient"]')
    ).toBeInTheDocument();
    expect(
      container.querySelector('[data-testid="spotlight-ambient-image"]')
    ).not.toBeInTheDocument();

    mockSelectedItem = {
      ...mockSelectedItem,
      thumbnail_path: "/thumbs/bg.jpg",
    };
    rerender(<SpotlightModal />);

    const bgImage = container.querySelector(
      '[data-testid="spotlight-ambient-image"]'
    ) as HTMLElement;
    expect(bgImage).toBeInTheDocument();
    expect(bgImage.style.backgroundImage).toContain("/thumbs/bg.jpg");
  });
});
