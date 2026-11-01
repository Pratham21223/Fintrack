import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import TransactionsPage from "./TransactionsPage";
import API from "../api/axios";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../api/axios", () => ({
  default: { get: vi.fn(), delete: vi.fn() },
}));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const transaction = {
  _id: "tx-1",
  date: "2026-01-15T00:00:00.000Z",
  type: "income",
  category: "salary",
  amount: 5000,
  description: "Monthly pay",
  createdBy: { name: "Admin User" },
};

const pagination = { total: 1, page: 1, limit: 10, totalPages: 1 };

const mockTransactions = (data = [transaction], meta = pagination) => {
  API.get.mockResolvedValue({ data: { data, pagination: meta } });
};

const renderTransactionsPage = () =>
  render(
    <MemoryRouter initialEntries={["/transactions"]}>
      <Routes>
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route
          path="/transactions/new"
          element={<div>new transaction page</div>}
        />
        <Route
          path="/transactions/:id/edit"
          element={<div>edit transaction page</div>}
        />
      </Routes>
    </MemoryRouter>,
  );

describe("TransactionsPage", () => {
  it("loads and displays transactions", async () => {
    useAuth.mockReturnValue({ user: { role: "viewer" } });
    mockTransactions();

    renderTransactionsPage();

    expect(await screen.findByText("salary")).toBeInTheDocument();
    expect(screen.getByText("Monthly pay")).toBeInTheDocument();
    expect(screen.getByText("Admin User")).toBeInTheDocument();
  });

  it("shows admin-only actions for admins", async () => {
    useAuth.mockReturnValue({ user: { role: "admin" } });
    mockTransactions();

    renderTransactionsPage();

    expect(
      await screen.findByRole("link", { name: /add transaction/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /edit transaction/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /delete transaction/i }),
    ).toBeInTheDocument();
  });

  it("hides admin-only actions from viewers", async () => {
    useAuth.mockReturnValue({ user: { role: "viewer" } });
    mockTransactions();

    renderTransactionsPage();

    expect(await screen.findByText("salary")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /add transaction/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /edit transaction/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /delete transaction/i }),
    ).not.toBeInTheDocument();
  });

  it("soft-deletes a transaction after confirmation", async () => {
    useAuth.mockReturnValue({ user: { role: "admin" } });
    mockTransactions();
    API.delete.mockResolvedValue({});
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();

    renderTransactionsPage();
    await screen.findByText("salary");
    await user.click(screen.getByRole("button", { name: /delete transaction/i }));

    await waitFor(() => {
      expect(API.delete).toHaveBeenCalledWith("/transactions/tx-1");
    });
    expect(toast.success).toHaveBeenCalledWith("Transaction deleted");
  });

  it("does not delete when the confirmation is cancelled", async () => {
    useAuth.mockReturnValue({ user: { role: "admin" } });
    mockTransactions();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();

    renderTransactionsPage();
    await screen.findByText("salary");
    await user.click(screen.getByRole("button", { name: /delete transaction/i }));

    expect(API.delete).not.toHaveBeenCalled();
  });

  it("sends the search filter to the API", async () => {
    useAuth.mockReturnValue({ user: { role: "viewer" } });
    mockTransactions([], { total: 0, page: 1, limit: 10, totalPages: 0 });
    const user = userEvent.setup();

    renderTransactionsPage();
    await user.type(screen.getByPlaceholderText("Search..."), "rent");

    await waitFor(() => {
      const calls = API.get.mock.calls.filter(
        ([url]) => url === "/transactions",
      );
      expect(calls.at(-1)[1].params).toEqual(
        expect.objectContaining({ search: "rent", page: 1, limit: 10 }),
      );
    });
  });

  it("shows the empty state when no transactions match", async () => {
    useAuth.mockReturnValue({ user: { role: "viewer" } });
    mockTransactions([], { total: 0, page: 1, limit: 10, totalPages: 0 });

    renderTransactionsPage();

    expect(
      await screen.findByText(/no transactions found/i),
    ).toBeInTheDocument();
  });
});
