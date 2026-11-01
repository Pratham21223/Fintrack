import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import toast from "react-hot-toast";
import UsersPage from "./UsersPage";
import API from "../api/axios";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("../api/axios", () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const users = [
  {
    _id: "u1",
    name: "Admin User",
    email: "admin@test.com",
    role: "admin",
    isActive: true,
  },
  {
    _id: "u2",
    name: "Analyst User",
    email: "analyst@test.com",
    role: "analyst",
    isActive: true,
  },
];

const mockUsers = () => API.get.mockResolvedValue({ data: { data: users } });

describe("UsersPage", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: { id: "u1", role: "admin" } });
    mockUsers();
  });

  it("lists users and disables editing the current user", async () => {
    render(<UsersPage />);

    expect(await screen.findByText("Admin User")).toBeInTheDocument();
    expect(screen.getByText("Analyst User")).toBeInTheDocument();
    expect(screen.getByText("(You)")).toBeInTheDocument();

    const roleSelects = screen.getAllByRole("combobox");
    expect(roleSelects[0]).toBeDisabled();
    expect(roleSelects[1]).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: /deactivate/i }),
    ).toHaveTextContent("Deactivate");
  });

  it("updates another user's role", async () => {
    API.patch.mockResolvedValue({ data: {} });
    const user = userEvent.setup();

    render(<UsersPage />);
    await screen.findByText("Analyst User");

    await user.selectOptions(screen.getAllByRole("combobox")[1], "admin");

    expect(API.patch).toHaveBeenCalledWith("/users/u2/role", { role: "admin" });
    expect(toast.success).toHaveBeenCalledWith("Role updated to admin");
    await waitFor(() => expect(API.get).toHaveBeenCalledTimes(2));
  });

  it("toggles another user's active status", async () => {
    API.patch.mockResolvedValue({ data: {} });
    const user = userEvent.setup();

    render(<UsersPage />);
    await screen.findByText("Analyst User");

    await user.click(screen.getByRole("button", { name: /deactivate/i }));

    expect(API.patch).toHaveBeenCalledWith("/users/u2/status");
    expect(toast.success).toHaveBeenCalledWith("User deactivated");
  });

  it("shows the API error when a role update fails", async () => {
    API.patch.mockRejectedValue({
      response: { data: { message: "Cannot change your own role" } },
    });
    const user = userEvent.setup();

    render(<UsersPage />);
    await screen.findByText("Analyst User");

    await user.selectOptions(screen.getAllByRole("combobox")[1], "viewer");

    expect(toast.error).toHaveBeenCalledWith("Cannot change your own role");
  });

  it("shows the empty state when there are no users", async () => {
    API.get.mockResolvedValue({ data: { data: [] } });

    render(<UsersPage />);

    expect(await screen.findByText("No users found")).toBeInTheDocument();
  });
});
