import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import { getSessionToken, setSessionToken } from "@/lib/api";
import Profile from "./Profile";

// The screen calls the API only through the generated client (src/api/client.ts).
vi.mock("@/api/client", () => ({
  api: { POST: vi.fn(), GET: vi.fn() },
}));

const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;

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

afterEach(() => {
  window.localStorage.clear();
});

describe("Profile - logout", () => {
  it("[AC-008] ends the session and routes to sign in when the user logs out", async () => {
    const token = `tok_${crypto.randomUUID()}`;
    setSessionToken(token);
    postMock.mockReset().mockResolvedValue({ response: { status: 200 } });

    renderProfile();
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
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(screen.getByText("Sign in or create account screen")).toBeInTheDocument();
    });
    expect(getSessionToken()).toBeNull();
  });
});
