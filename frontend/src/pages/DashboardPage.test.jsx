import { render, screen, waitFor } from "@testing-library/react";
import toast from "react-hot-toast";
import DashboardPage from "./DashboardPage";
import API from "../api/axios";

vi.mock("../api/axios", () => ({ default: { get: vi.fn() } }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  BarChart: ({ children }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
  PieChart: ({ children }) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
}));

const summary = {
  totalIncome: 1000,
  totalExpenses: 400,
  netBalance: 600,
};

const mockDashboard = (overrides = {}) => {
  const responses = {
    "/dashboard/summary": summary,
    "/dashboard/category-breakdown": [
      { _id: { category: "food", type: "expense" }, total: 400, count: 1 },
    ],
    "/dashboard/monthly-trend": [
      { _id: { year: 2026, month: 1, type: "income" }, total: 1000 },
    ],
    "/dashboard/recent": [
      {
        _id: "tx-1",
        date: "2026-01-15T00:00:00.000Z",
        category: "food",
        type: "expense",
        amount: 400,
      },
    ],
    ...overrides,
  };

  API.get.mockImplementation((url) =>
    Promise.resolve({ data: { data: responses[url] } }),
  );
};

describe("DashboardPage", () => {
  it("renders the summary and recent transactions", async () => {
    mockDashboard();

    render(<DashboardPage />);

    expect(await screen.findByText("₹1,000")).toBeInTheDocument();
    expect(screen.getAllByText("₹400")).toHaveLength(2);
    expect(screen.getByText("₹600")).toBeInTheDocument();
    expect(screen.getByText("Monthly Trend")).toBeInTheDocument();
    expect(screen.getByText("Category Breakdown")).toBeInTheDocument();
    expect(screen.getByText("Recent Transactions")).toBeInTheDocument();
  });

  it("shows the empty state when there is no financial data", async () => {
    mockDashboard({
      "/dashboard/summary": {
        totalIncome: 0,
        totalExpenses: 0,
        netBalance: 0,
      },
      "/dashboard/category-breakdown": [],
      "/dashboard/monthly-trend": [],
      "/dashboard/recent": [],
    });

    render(<DashboardPage />);

    expect(
      await screen.findByText(/no data yet/i),
    ).toBeInTheDocument();
  });

  it("shows an error toast when loading fails", async () => {
    API.get.mockRejectedValue(new Error("network down"));

    render(<DashboardPage />);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Failed to fetch dashboard data",
      );
    });
  });
});
