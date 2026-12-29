import React from "react";
import { render } from "@testing-library/react";
import StatsOverview from "@/app/account/components/StatsOverview";
import useStats from "@/hooks/data/useStats";

// Mock dependencies
jest.mock("recharts", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
    BarChart: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
    Bar: () => React.createElement("div", null, "Bar"),
    XAxis: () => React.createElement("div", null, "XAxis"),
    YAxis: () => React.createElement("div", null, "YAxis"),
    CartesianGrid: () => React.createElement("div", null, "CartesianGrid"),
    Tooltip: () => React.createElement("div", null, "Tooltip"),
    PieChart: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
    Pie: ({ children }: { children: React.ReactNode }) => React.createElement("div", null, children),
    Cell: () => React.createElement("div", null, "Cell"),
  };
});

jest.mock("lucide-react", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    Flame: () => React.createElement("div", { "data-testid": "flame-icon" }),
    Clock: () => React.createElement("div", { "data-testid": "clock-icon" }),
    Music: () => React.createElement("div", { "data-testid": "music-icon" }),
    TrendingUp: () => React.createElement("div", { "data-testid": "trending-up-icon" }),
    Calendar: () => React.createElement("div", { "data-testid": "calendar-icon" }),
  };
});

jest.mock("@/hooks/data/useStats", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("@/hooks/stores/useColorSchemeStore", () => ({
  __esModule: true,
  default: () => ({
    getColorScheme: () => ({
      primary: "rgb(139, 92, 246)",
      secondary: "rgb(6, 182, 212)",
    }),
    hasHydrated: true,
  }),
}));

jest.mock("@/app/account/components/ContributionHeatmap", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: () => React.createElement("div", { "data-testid": "contribution-heatmap" }),
  };
});

describe("StatsOverview", () => {
  beforeEach(() => {
    (useStats as jest.Mock).mockReturnValue({
      stats: {
        hourly_activity: [],
        streak: 0,
        genre_stats: [],
        weekly_activity: [],
        top_songs: [],
        daily_activity: [],
      },
      isLoading: false,
    });
  });

  it("should render without crashing", () => {
    const { getByText } = render(<StatsOverview />);
    expect(getByText(/TOTAL_PLAYS/i)).toBeInTheDocument();
  });

  it("範囲外や非整数の hour / day_of_week が含まれていてもクラッシュしない", () => {
    (useStats as jest.Mock).mockReturnValue({
      stats: {
        hourly_activity: [
          { hour: -1, count: 2 },
          { hour: 24, count: 3 },
          { hour: 1.5, count: 1 },
          { hour: 10, count: 5 },
        ],
        streak: 1,
        genre_stats: [],
        weekly_activity: [
          { day_of_week: -1, count: 2 },
          { day_of_week: 7, count: 4 },
          { day_of_week: 2.5, count: 1 },
          { day_of_week: 3, count: 6 },
        ],
        top_songs: [],
        daily_activity: [],
      },
      isLoading: false,
    });

    const { getByText } = render(<StatsOverview />);
    expect(getByText(/TOTAL_PLAYS/i)).toBeInTheDocument();
  });
});
