import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import { getSessionToken, setSessionToken } from "@/lib/api";
import Profile from "./Profile";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { POST: vi.fn(), GET: vi.fn() },
}));

const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;
const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;

function renderProfile() {
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/auth" element={<div>Sign in or create account screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // Default: the session is valid, so tests that are not about AC-012/AC-013 see the
  // profile the way a signed-in user would.
  getMock.mockReset().mockResolvedValue({ data: { id: "u-1" }, response: { status: 200 } });
});

afterEach(() => {
  window.localStorage.clear();
});

describe("Profile - session validity on load (AC-012, AC-013)", () => {
  it("[AC-012] shows the profile once the session check on load comes back good", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledWith("/auth/me");
  });

  it("[AC-012] an expired session redirects to sign in instead of showing the profile", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 401 } });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(screen.queryByText("Your photo grid")).not.toBeInTheDocument();
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-013] a session logged out elsewhere or belonging to a banned account redirects to sign in", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 401 } });

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-012] a failed session check (e.g. network error) redirects to sign in rather than showing protected content", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    getMock.mockReset().mockRejectedValue(new Error("network down"));

    renderProfile();

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });
});

describe("Profile - logout", () => {
  it("[AC-008] ends the session and routes to sign in when the user logs out", async () => {
    const token = `tok_${crypto.randomUUID()}`;
    setSessionToken(token);
    postMock.mockReset().mockResolvedValue({ response: { status: 200 } });

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/logout");
    expect(getSessionToken()).toBeNull();
  });

  it("[AC-008] still ends the local session and routes to sign in when the logout call fails", async () => {
    setSessionToken(`tok_${crypto.randomUUID()}`);
    postMock.mockReset().mockRejectedValue(new Error("network down"));

    renderProfile();
    await waitFor(() => {
      expect(screen.getByText("Your photo grid")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });
});
