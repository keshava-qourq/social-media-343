import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { api } from "@/api/client";
import { getSessionToken } from "@/lib/api";
import Auth from "./Auth";

// The screen calls the API only through the generated client (src/api/client.ts).
// Mocking that module, rather than global fetch, is what lets a unit test control the
// response: openapi-fetch binds to `globalThis.fetch` once, when the client module is
// first imported, so stubbing fetch per test cannot reach it afterwards.
vi.mock("@/api/client", () => ({
  api: { POST: vi.fn(), GET: vi.fn() },
}));

const postMock = api.POST as unknown as ReturnType<typeof vi.fn>;
const getMock = api.GET as unknown as ReturnType<typeof vi.fn>;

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

function renderSignin() {
  render(
    <MemoryRouter initialEntries={["/auth"]}>
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/feed" element={<div>Home feed screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillSignin(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
}

// The tab strip's "Sign in" button is always rendered first in the DOM, before the
// sign-in form's own "Sign in" submit button exists.
function signinSubmitButton() {
  const matches = screen.getAllByRole("button", { name: "Sign in" });
  return matches[matches.length - 1];
}

describe("Auth - sign in", () => {
  it("[AC-006] authenticates and takes the user to the home feed on success", async () => {
    const token = `tok_${crypto.randomUUID()}`;
    postMock.mockReset().mockResolvedValue({ data: { token }, response: { status: 200 } });

    renderSignin();
    fillSignin("lena.koch@fastmail.de", testPassword());
    fireEvent.click(signinSubmitButton());

    await waitFor(() => {
      expect(screen.getByText("Home feed screen")).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/login", {
      body: { email: "lena.koch@fastmail.de", password: expect.any(String) },
    });
    expect(getSessionToken()).toBe(token);
  });

  it("[AC-007] rejects an incorrect email or password with one generic error that names no field", async () => {
    postMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 401 } });

    renderSignin();
    fillSignin("lena.koch@fastmail.de", "wrong-password-value");
    fireEvent.click(signinSubmitButton());

    await waitFor(() => {
      expect(
        screen.getByText(
          "That email and password don't match an account. Check for a typo, or reset your password.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("Home feed screen")).not.toBeInTheDocument();
  });
});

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
    postMock.mockReset().mockResolvedValue({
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

describe("Auth - email verification link", () => {
  it("[AC-004] marks the email verified and tells the user the account is ready, for a still-valid link", async () => {
    getMock.mockReset().mockResolvedValue({
      data: { email: "mirjam.hald@posteo.de", verified: true },
      response: { status: 200 },
    });

    render(
      <MemoryRouter initialEntries={["/auth?token=still-valid-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    expect(getMock).toHaveBeenCalledWith("/auth/verify", {
      params: { query: { token: "still-valid-token" } },
    });
    await waitFor(() => {
      expect(screen.getByText("Email confirmed")).toBeInTheDocument();
    });
    expect(screen.getByText("mirjam.hald@posteo.de")).toBeInTheDocument();
    expect(
      screen.getByText(/is verified\. Sign in to open your feed and post your first photo\./),
    ).toBeInTheDocument();
  });

  it("[AC-005] tells the user an expired link is no longer valid and offers to send a new one", async () => {
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 410 } });

    render(
      <MemoryRouter initialEntries={["/auth?token=expired-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "That verification link has expired or was already used. Links are good for 24 hours.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Sign in to Grainline")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
  });

  it("[AC-005] tells the user a used or unknown link is not valid, offering a new one too", async () => {
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 400 } });

    render(
      <MemoryRouter initialEntries={["/auth?token=already-used-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("That verification link isn't valid. Request a new one below."),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
  });

  it("[AC-005] requests a new verification link for the address the user enters", async () => {
    getMock.mockReset().mockResolvedValue({ data: undefined, response: { status: 410 } });
    postMock.mockReset().mockResolvedValue({ response: jsonResponse(200, {}) });

    render(
      <MemoryRouter initialEntries={["/auth?token=expired-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "Send a new link" }));

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "mirjam.hald@posteo.de" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send verification link" }));

    await waitFor(() => {
      expect(
        screen.getByText("A new verification link is on its way to mirjam.hald@posteo.de."),
      ).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/verify/resend", {
      body: { email: "mirjam.hald@posteo.de" },
    });
  });
});
