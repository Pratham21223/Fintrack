import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import TransactionForm from "./TransactionForm";
import API from "../api/axios";

vi.mock("../api/axios", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const renderForm = (path = "/transactions/new") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/transactions/new" element={<TransactionForm />} />
        <Route path="/transactions/:id/edit" element={<TransactionForm />} />
        <Route path="/transactions" element={<div>transactions page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const fillRequiredFields = async (user, amount = "100") => {
  await user.type(screen.getByPlaceholderText("0.00"), amount);
  await user.type(
    screen.getByPlaceholderText("e.g. salary, food, rent"),
    "salary",
  );
};

describe("TransactionForm", () => {
  it("creates a transaction and navigates back to the list", async () => {
    API.post.mockResolvedValue({ data: {} });
    const user = userEvent.setup();

    renderForm();
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: /create transaction/i }));

    expect(API.post).toHaveBeenCalledWith(
      "/transactions",
      expect.objectContaining({
        amount: "100",
        type: "income",
        category: "salary",
      }),
    );
    expect(await screen.findByText("transactions page")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Transaction created");
  });

  it("rejects an amount that is not greater than zero", async () => {
    const user = userEvent.setup();

    renderForm();
    await fillRequiredFields(user, "0");

    // Native min validation blocks a real click, so submit the form directly
    // to exercise the component's own guard.
    fireEvent.submit(
      screen.getByRole("button", { name: /create transaction/i }).closest("form"),
    );

    expect(toast.error).toHaveBeenCalledWith("Amount must be greater than 0");
    expect(API.post).not.toHaveBeenCalled();
  });

  it("loads an existing transaction and updates it", async () => {
    API.get.mockResolvedValue({
      data: {
        data: {
          amount: 250,
          type: "expense",
          category: "rent",
          description: "Monthly rent",
          date: "2026-01-15T00:00:00.000Z",
        },
      },
    });
    API.put.mockResolvedValue({ data: {} });
    const user = userEvent.setup();

    renderForm("/transactions/tx-1/edit");

    expect(await screen.findByDisplayValue("250")).toBeInTheDocument();
    expect(screen.getByDisplayValue("rent")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Monthly rent")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /update transaction/i }),
    );

    expect(API.put).toHaveBeenCalledWith(
      "/transactions/tx-1",
      expect.objectContaining({
        amount: 250,
        type: "expense",
        category: "rent",
      }),
    );
    expect(await screen.findByText("transactions page")).toBeInTheDocument();
  });

  it("shows the API error when saving fails", async () => {
    API.post.mockRejectedValue({
      response: { data: { message: "Validation failed" } },
    });
    const user = userEvent.setup();

    renderForm();
    await fillRequiredFields(user);
    await user.click(screen.getByRole("button", { name: /create transaction/i }));

    expect(toast.error).toHaveBeenCalledWith("Validation failed");
  });
});
