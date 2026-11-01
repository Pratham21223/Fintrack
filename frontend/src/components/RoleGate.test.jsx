import { render, screen } from "@testing-library/react";
import RoleGate from "./RoleGate";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

describe("RoleGate", () => {
  it("renders children when the user has an allowed role", () => {
    useAuth.mockReturnValue({ user: { role: "admin" } });

    render(
      <RoleGate roles={["analyst", "admin"]}>
        <span>admin content</span>
      </RoleGate>,
    );

    expect(screen.getByText("admin content")).toBeInTheDocument();
  });

  it("renders nothing when the user has a different role", () => {
    useAuth.mockReturnValue({ user: { role: "viewer" } });

    const { container } = render(
      <RoleGate roles={["admin"]}>
        <span>admin content</span>
      </RoleGate>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when there is no signed-in user", () => {
    useAuth.mockReturnValue({ user: null });

    const { container } = render(
      <RoleGate roles={["viewer"]}>
        <span>content</span>
      </RoleGate>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
