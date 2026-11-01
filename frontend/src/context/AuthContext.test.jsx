import { act, renderHook, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import API from "../api/axios";

vi.mock("../api/axios", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

const renderAuth = () =>
  renderHook(() => useAuth(), { wrapper: AuthProvider });

describe("AuthContext", () => {
  it("finishes loading with no user when there is no saved token", async () => {
    const { result } = renderAuth();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(API.get).not.toHaveBeenCalled();
  });

  it("restores a session from a saved token", async () => {
    localStorage.setItem("token", "saved-token");
    API.get.mockResolvedValue({
      data: { data: { id: "u1", name: "Admin", role: "admin" } },
    });

    const { result } = renderAuth();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(API.get).toHaveBeenCalledWith("/auth/profile");
    expect(result.current.token).toBe("saved-token");
    expect(result.current.user).toEqual({
      id: "u1",
      name: "Admin",
      role: "admin",
    });
  });

  it("clears an invalid saved session", async () => {
    localStorage.setItem("token", "expired-token");
    localStorage.setItem("user", '{"name":"Admin"}');
    API.get.mockRejectedValue(new Error("401"));

    const { result } = renderAuth();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.token).toBeNull();
    expect(result.current.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("logs in, stores the session, and exposes role checks", async () => {
    API.post.mockResolvedValue({
      data: {
        data: {
          token: "new-token",
          user: { id: "u1", name: "Admin", role: "admin" },
        },
      },
    });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.loading).toBe(false));

    let loggedInUser;
    await act(async () => {
      loggedInUser = await result.current.login("admin@test.com", "secret1");
    });

    expect(API.post).toHaveBeenCalledWith("/auth/login", {
      email: "admin@test.com",
      password: "secret1",
    });
    expect(loggedInUser).toEqual({ id: "u1", name: "Admin", role: "admin" });
    expect(result.current.token).toBe("new-token");
    expect(localStorage.getItem("token")).toBe("new-token");
    expect(result.current.hasRole("admin", "analyst")).toBe(true);
    expect(result.current.hasRole("viewer")).toBe(false);
  });

  it("registers and then logs the new user in", async () => {
    API.post
      .mockResolvedValueOnce({ data: { success: true } })
      .mockResolvedValueOnce({
        data: {
          data: {
            token: "new-token",
            user: { id: "u2", name: "New", role: "viewer" },
          },
        },
      });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.register("New", "new@test.com", "secret1");
    });

    expect(API.post).toHaveBeenNthCalledWith(1, "/auth/register", {
      name: "New",
      email: "new@test.com",
      password: "secret1",
    });
    expect(API.post).toHaveBeenNthCalledWith(2, "/auth/login", {
      email: "new@test.com",
      password: "secret1",
    });
    expect(result.current.user).toEqual({
      id: "u2",
      name: "New",
      role: "viewer",
    });
  });

  it("logs out and clears the stored session", async () => {
    localStorage.setItem("token", "saved-token");
    API.get.mockResolvedValue({
      data: { data: { id: "u1", name: "Admin", role: "admin" } },
    });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });
});
