import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import RegisterPage from "./RegisterPage";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const renderRegisterPage = () =>
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/transactions" element={<div>transactions page</div>} />
      </Routes>
    </MemoryRouter>,
  );

const fillAndSubmit = async (user) => {
  await user.type(screen.getByPlaceholderText("John Doe"), "New User");
  await user.type(screen.getByPlaceholderText("you@example.com"), "new@test.com");
  await user.type(screen.getByPlaceholderText("••••••••"), "secret1");
  await user.click(screen.getByRole("button", { name: /^register$/i }));
};

describe("RegisterPage", () => {
  it("registers a user and navigates to transactions", async () => {
    const register = vi.fn().mockResolvedValue({ role: "viewer" });
    useAuth.mockReturnValue({ user: null, register });
    const user = userEvent.setup();

    renderRegisterPage();
    await fillAndSubmit(user);

    expect(register).toHaveBeenCalledWith("New User", "new@test.com", "secret1");
    expect(await screen.findByText("transactions page")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Registration successful!");
  });

  it("shows the API error message when registration fails", async () => {
    const register = vi
      .fn()
      .mockRejectedValue({ response: { data: { message: "Email already registered" } } });
    useAuth.mockReturnValue({ user: null, register });
    const user = userEvent.setup();

    renderRegisterPage();
    await fillAndSubmit(user);

    expect(toast.error).toHaveBeenCalledWith("Email already registered");
  });

  it("redirects already signed-in users away from the register page", () => {
    useAuth.mockReturnValue({ user: { role: "admin" }, register: vi.fn() });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>home page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("home page")).toBeInTheDocument();
  });
});
