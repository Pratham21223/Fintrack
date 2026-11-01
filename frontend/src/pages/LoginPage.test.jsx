import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import LoginPage from "./LoginPage";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const renderLoginPage = () =>
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>dashboard page</div>} />
        <Route path="/transactions" element={<div>transactions page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const fillAndSubmit = async (user) => {
  await user.type(screen.getByPlaceholderText("you@example.com"), "admin@test.com");
  await user.type(screen.getByPlaceholderText("••••••••"), "secret1");
  await user.click(screen.getByRole("button", { name: /^login$/i }));
};

describe("LoginPage", () => {
  it("logs in an admin and navigates to the dashboard", async () => {
    const login = vi.fn().mockResolvedValue({ role: "admin" });
    useAuth.mockReturnValue({ user: null, login });
    const user = userEvent.setup();

    renderLoginPage();
    await fillAndSubmit(user);

    expect(login).toHaveBeenCalledWith("admin@test.com", "secret1");
    expect(await screen.findByText("dashboard page")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Login successful!");
  });

  it("navigates viewers to transactions", async () => {
    const login = vi.fn().mockResolvedValue({ role: "viewer" });
    useAuth.mockReturnValue({ user: null, login });
    const user = userEvent.setup();

    renderLoginPage();
    await fillAndSubmit(user);

    expect(await screen.findByText("transactions page")).toBeInTheDocument();
  });

  it("shows the API error message when login fails", async () => {
    const login = vi
      .fn()
      .mockRejectedValue({ response: { data: { message: "Invalid credentials" } } });
    useAuth.mockReturnValue({ user: null, login });
    const user = userEvent.setup();

    renderLoginPage();
    await fillAndSubmit(user);

    expect(toast.error).toHaveBeenCalledWith("Invalid credentials");
    expect(screen.queryByText("dashboard page")).not.toBeInTheDocument();
  });

  it("redirects already signed-in users away from the login page", () => {
    useAuth.mockReturnValue({ user: { role: "admin" }, login: vi.fn() });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>home page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("home page")).toBeInTheDocument();
  });
});
