import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

const renderProtectedRoute = (roles) =>
  render(
    <MemoryRouter initialEntries={["/private"]}>
      <Routes>
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/private" element={<div>private content</div>} />
        </Route>
        <Route path="/login" element={<div>login page</div>} />
        <Route path="/transactions" element={<div>transactions page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("ProtectedRoute", () => {
  it("shows a spinner while auth is loading", () => {
    useAuth.mockReturnValue({ user: null, loading: true });

    renderProtectedRoute();

    expect(screen.getByRole("status", { name: /loading/i })).toBeInTheDocument();
  });

  it("redirects unauthenticated users to login", () => {
    useAuth.mockReturnValue({ user: null, loading: false });

    renderProtectedRoute();

    expect(screen.getByText("login page")).toBeInTheDocument();
  });

  it("redirects users without the required role to transactions", () => {
    useAuth.mockReturnValue({
      user: { role: "viewer" },
      loading: false,
    });

    renderProtectedRoute(["admin"]);

    expect(screen.getByText("transactions page")).toBeInTheDocument();
  });

  it("renders the protected content for an allowed role", () => {
    useAuth.mockReturnValue({
      user: { role: "admin" },
      loading: false,
    });

    renderProtectedRoute(["analyst", "admin"]);

    expect(screen.getByText("private content")).toBeInTheDocument();
  });

  it("renders the protected content when no roles are required", () => {
    useAuth.mockReturnValue({
      user: { role: "viewer" },
      loading: false,
    });

    renderProtectedRoute();

    expect(screen.getByText("private content")).toBeInTheDocument();
  });
});
