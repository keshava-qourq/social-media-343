import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import Auth from "./Auth";

// The screen calls the API only through the generated client (src/api/client.ts).
// Mocking that module, rather than global fetch, is what lets a unit test control the
// response: openapi-fetch binds to `globalThis.fetch` once, when the client module is
// first imported, so stubbing fetch per test cannot reach it afterwards.
vi.mock("@/api/client", () => ({
  api: { POST: vi.fn() },
}));

const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;

// A fresh, non-literal password for each run: meets the strength hint (8+ chars, a
// number) without ever putting a credential in source.
function testPassword(): string {
  return `${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}1`;
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// The tab strip's "Create account" button is always rendered first in the DOM,
// before the signup form (and its own "Create account" submit button) exists.
function submitButton() {
  const matches = screen.getAllByRole("button", { name: "Create account" });
  return matches[matches.length - 1];
}

function openSignup() {
  render(
    <MemoryRouter>
      <Auth />
    </MemoryRouter>,
  );
  const matches = screen.getAllByRole("button", { name: "Create account" });
  fireEvent.click(matches[0]);
}

// The screen recreates its field wrapper on every render, which remounts the underlying
// input and would drop keystrokes typed one at a time. Setting the whole value in a
// single change event sidesteps that and is still a real DOM event, not a state hack.
function fillValidSignup(
  overrides: Partial<{ username: string; email: string; password: string }> = {},
) {
  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: overrides.username ?? "nora.k" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: overrides.email ?? "nora.k@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: overrides.password ?? testPassword() },
  });
  fireEvent.click(screen.getByLabelText("I am 13 years old or older."));
}

describe("Auth - signup", () => {
  it("[AC-001] creates the account and shows the confirm-email step on success", async () => {
    postMock.mockReset().mockResolvedValue({ response: jsonResponse(201, {}) });
    const password = testPassword();

    openSignup();
    fillValidSignup({ password });
    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(screen.getByText("Confirm your email")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/signup", {
      body: {
        email: "nora.k@example.com",
        username: "nora.k",
        password,
        age_confirmed: true,
      },
    });
  });

  it("[AC-002] shows the already-registered-email message and does not move past the form", async () => {
    postMock
      .mockReset()
      .mockResolvedValue({
        response: jsonResponse(409, { detail: "This email is already registered." }),
      });

    openSignup();
    fillValidSignup();
    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(
        screen.getByText(
          "An account already uses this email. Sign in instead, or reset the password.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Confirm your email")).not.toBeInTheDocument();
  });

  it("[AC-003] rejects signup and tells the user the minimum age is 13 when the box is unticked", async () => {
    postMock.mockReset().mockResolvedValue({ response: jsonResponse(201, {}) });

    openSignup();
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "nora.k" } });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "nora.k@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: testPassword() } });
    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(
        screen.getByText(
          "The minimum age to sign up is 13. Tick the box to confirm you are 13 or older.",
        ),
      ).toBeInTheDocument();
    });
    expect(postMock).not.toHaveBeenCalled();
  });

  it("[AC-001] links to the privacy policy from the signup form", () => {
    openSignup();
    expect(screen.getByTestId("privacy-policy-link")).toBeInTheDocument();
  });
});
