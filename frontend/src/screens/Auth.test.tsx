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

// Sets the whole value in a single change event: still a real DOM event, just not one
// keystroke at a time. The "Auth - continuous typing keeps focus" suite below covers
// character-by-character typing and focus retention directly.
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

// Types a string one character at a time into whatever input currently has focus, the way
// a real keystroke-by-keystroke user would. If the input (or a parent wrapping it) gets
// remounted after a keystroke, the element reference and/or focus would change and the
// assertions below would fail.
function typeCharByChar(getInput: () => HTMLInputElement, text: string) {
  for (let i = 0; i < text.length; i += 1) {
    const input = getInput();
    input.focus();
    fireEvent.change(input, { target: { value: text.slice(0, i + 1) } });
  }
}

describe("Auth - continuous typing keeps focus (US-023)", () => {
  it("[AC-054] types the full username on the Sign in tab without losing focus between characters", () => {
    renderSignin();
    const getInput = () => screen.getByLabelText("Email address") as HTMLInputElement;
    typeCharByChar(getInput, "grainline_user");

    const input = getInput();
    expect(input.value).toBe("grainline_user");
    expect(document.activeElement).toBe(input);
  });

  it("[AC-055] types the full email on the Create account tab without losing focus between characters", () => {
    openSignup();
    const getInput = () => screen.getByLabelText("Email address") as HTMLInputElement;
    typeCharByChar(getInput, "user@example.com");

    const input = getInput();
    expect(input.value).toBe("user@example.com");
    expect(document.activeElement).toBe(input);
  });

  it("[AC-056] types the full password on the Sign in tab without losing focus between characters", () => {
    renderSignin();
    const getInput = () => screen.getByLabelText("Password") as HTMLInputElement;
    typeCharByChar(getInput, "Password123");

    const input = getInput();
    expect(input.value).toBe("Password123");
    expect(document.activeElement).toBe(input);
  });

  it("[AC-056] types the full password on the Create account tab without losing focus between characters", () => {
    openSignup();
    const getInput = () => screen.getByLabelText("Password") as HTMLInputElement;
    typeCharByChar(getInput, "Password123");

    const input = getInput();
    expect(input.value).toBe("Password123");
    expect(document.activeElement).toBe(input);
  });

  it("[AC-057] keeps the same input element identity across keystrokes instead of remounting it", () => {
    renderSignin();
    const first = screen.getByLabelText("Email address") as HTMLInputElement;
    fireEvent.change(first, { target: { value: "g" } });
    const second = screen.getByLabelText("Email address") as HTMLInputElement;
    fireEvent.change(second, { target: { value: "gr" } });
    const third = screen.getByLabelText("Email address") as HTMLInputElement;

    expect(second).toBe(first);
    expect(third).toBe(first);
  });

  it("[AC-058] types a new password on the reset form character by character without losing focus", () => {
    render(
      <MemoryRouter initialEntries={["/auth?reset_token=still-valid-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );
    const password = testPassword();
    const getInput = () => screen.getByLabelText("New password") as HTMLInputElement;
    typeCharByChar(getInput, password);

    const input = getInput();
    expect(input.value).toBe(password);
    expect(document.activeElement).toBe(input);
  });

  it("[AC-059] keeps the same new-password input element identity across keystrokes instead of remounting it", () => {
    render(
      <MemoryRouter initialEntries={["/auth?reset_token=still-valid-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );
    const first = screen.getByLabelText("New password") as HTMLInputElement;
    fireEvent.change(first, { target: { value: "a" } });
    const second = screen.getByLabelText("New password") as HTMLInputElement;
    fireEvent.change(second, { target: { value: "a1" } });
    const third = screen.getByLabelText("New password") as HTMLInputElement;

    expect(second).toBe(first);
    expect(third).toBe(first);
  });
});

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

  it("[AC-015] lets the user read the privacy policy directly on the signup page", () => {
    openSignup();

    expect(screen.queryByText(/You can ask for a copy of your data/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Read the privacy policy" }));

    expect(screen.getByText(/You can ask for a copy of your data/)).toBeInTheDocument();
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

describe("Auth - forgot password", () => {
  it("[AC-009] emails a reset link and shows the same message whether or not the address has an account", async () => {
    postMock
      .mockReset()
      .mockResolvedValue({ response: jsonResponse(200, { reset_email_sent: true }) });

    renderSignin();
    fireEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "lena.koch@fastmail.de" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a reset link" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          (_content, element) =>
            element?.tagName.toLowerCase() === "p" &&
            element.textContent ===
              "If lena.koch@fastmail.de has a Grainline account, a reset link is on the way. It works once and expires after 60 minutes.",
        ),
      ).toBeInTheDocument();
    });
    expect(postMock).toHaveBeenCalledWith("/auth/password/forgot", {
      body: { email: "lena.koch@fastmail.de" },
    });
  });

  it("[AC-009] reports a problem and stays on the form when the request fails", async () => {
    postMock.mockReset().mockResolvedValue({ response: { status: 500 } });

    renderSignin();
    fireEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "lena.koch@fastmail.de" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me a reset link" }));

    await waitFor(() => {
      expect(
        screen.getByText("Something went wrong sending the reset link. Try again."),
      ).toBeInTheDocument();
    });
  });
});

describe("Auth - reset password link", () => {
  it("[AC-010] opens the new-password form straight from a reset link and updates the password", async () => {
    postMock
      .mockReset()
      .mockResolvedValue({ response: jsonResponse(200, { password_reset: true }) });
    const password = testPassword();

    render(
      <MemoryRouter initialEntries={["/auth?reset_token=still-valid-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    expect(screen.getByText("Choose a new password")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("New password again"), {
      target: { value: password },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

    await waitFor(() => {
      expect(screen.getByText("Password updated")).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        "Your password is saved and your other sessions were signed out. Sign in to continue.",
      ),
    ).toBeInTheDocument();
    expect(postMock).toHaveBeenCalledWith("/auth/password/reset", {
      body: { token: "still-valid-reset-token", new_password: password },
    });
    expect(screen.getByText("Sign in to Grainline")).toBeInTheDocument();
  });

  it("[AC-011] tells the user an expired or already-used reset link is no longer valid, and offers a new one", async () => {
    postMock.mockReset().mockResolvedValue({ response: { status: 410 } });
    const password = testPassword();

    render(
      <MemoryRouter initialEntries={["/auth?reset_token=expired-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("New password again"), {
      target: { value: password },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "That reset link has expired or was already used. Reset links are good for 60 minutes.",
        ),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send a new link" }));
    expect(screen.getByText("Reset your password")).toBeInTheDocument();
  });

  it("[AC-011] tells the user an unrecognised reset link isn't valid, and offers a new one", async () => {
    postMock.mockReset().mockResolvedValue({ response: { status: 400 } });
    const password = testPassword();

    render(
      <MemoryRouter initialEntries={["/auth?reset_token=unknown-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("New password again"), {
      target: { value: password },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

    await waitFor(() => {
      expect(
        screen.getByText("That reset link isn't valid. Request a new one below."),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Send a new link" })).toBeInTheDocument();
  });

  it("[AC-010] rejects a new password that doesn't meet the strength rule before calling the API", async () => {
    postMock.mockReset();

    render(
      <MemoryRouter initialEntries={["/auth?reset_token=still-valid-reset-token"]}>
        <Auth />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "short" } });
    fireEvent.change(screen.getByLabelText("New password again"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

    await waitFor(() => {
      expect(
        screen.getByText("Use at least 8 characters, with a lowercase letter, an uppercase letter and a number."),
      ).toBeInTheDocument();
    });
    expect(postMock).not.toHaveBeenCalled();
  });
});

describe("Auth - primary button colour", () => {
  it("[AC-065] shows the Sign in button with the blue background colour", () => {
    renderSignin();

    expect(signinSubmitButton()).toHaveStyle({ backgroundColor: "#2563EB" });
  });

  it("[AC-066] shows the Create account button with the blue background colour", () => {
    openSignup();

    expect(submitButton()).toHaveStyle({ backgroundColor: "#2563EB" });
  });

  it("[AC-067] turns the button the darker blue on hover and back on pointer leave", () => {
    renderSignin();
    const button = signinSubmitButton();

    // Hover is driven by a CSS rule (`.gl-primary:hover`) against a custom property set on
    // the page root, rather than by an inline style that only applies while the pointer is
    // over the button - jsdom does not evaluate :hover, so the rule and the property it reads
    // are asserted directly, instead of simulating a mouseover and reading computed style.
    const root = document.querySelector<HTMLElement>(".min-h-screen");
    expect(root).not.toBeNull();
    expect(root?.style.getPropertyValue("--gl-primary-hover")).toBe("#1D4ED8");

    const style = document.querySelector("style");
    expect(style?.textContent).toContain(
      ".gl-primary:hover:not(:disabled) { background-color: var(--gl-primary-hover) !important; }",
    );

    // Still #2563EB while the pointer is not over the button (the base, non-hover state).
    expect(button).toHaveStyle({ backgroundColor: "#2563EB" });
  });
});
