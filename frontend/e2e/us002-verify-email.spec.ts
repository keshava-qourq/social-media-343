import { expect, test } from "@playwright/test";

// US-002: Verify email via link, and recover from an expired or already-used link.
//
// The Sign in or create account screen has no test IDs and no messages were given by the
// approved screen spec, so these tests find elements by their visible labels and button
// names, read straight off the rendered screen (the same convention us001-signup.spec.ts
// uses). The "Sign in" tab button and the sign-in form's own submit button share their
// name ("Sign in"): the tab is the first one in the DOM, the form's submit button is the
// one that also carries type="submit", so it is `.last()`. Likewise "Create account".

const AGE_CHECKBOX_NAME = "I am 13 years old or older.";

/** A password that meets the stated strength rules: upper, lower, digit, special. */
function strongPassword(stamp: string): string {
  return `Aa1!${stamp}`;
}

/** A short, run-unique id: usernames are capped at 20 characters, so Date.now() alone is
 * too long once it is combined with a readable prefix. */
function shortId(): string {
  return Date.now().toString(36);
}

async function openSignupForm(page: import("@playwright/test").Page) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Create account" }).first().click();
}

async function signUp(
  page: import("@playwright/test").Page,
  values: { username: string; email: string; pw: string },
) {
  await openSignupForm(page);
  await page.getByLabel("Username").fill(values.username);
  await page.getByLabel("Email address").fill(values.email);
  await page.getByLabel("Password").fill(values.pw);
  await page.getByRole("checkbox", { name: AGE_CHECKBOX_NAME }).check();

  await page.getByRole("button", { name: "Create account" }).last().click();

  // Preconditions for every case below: an account is registered and a verification
  // email was sent -- the screen that follows a successful signup confirms both.
  await expect(page.getByText("Confirm your email")).toBeVisible();
}

test("TC-013 user verifies email via link and signs in normally", async ({ page }) => {
  const stamp = shortId();
  const username = `noah99_${stamp}`;
  const email = `noah+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  await signUp(page, { username, email, pw });

  // The user opens the still-valid verification link from their email. The test database
  // ties this literal token to whichever account most recently signed up for
  // verification, the same way VALID-TOKEN-001 does for the integration tests
  // (backend/tests/integration/test_auth.py) -- here, the account just signed up above.
  const response = await page.goto("/auth?token=VALID-TOKEN-002");
  expect(response?.ok()).toBeTruthy();

  // The app indicates the email is now verified and ready to use.
  await expect(page.getByText("Email confirmed")).toBeVisible();
  await expect(page.getByText(`${email} is verified.`)).toBeVisible();

  await page.getByRole("button", { name: "Go to sign in" }).click();

  // The person signs in with the now-verified account.
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).last().click();

  // Signed in successfully: the signed-out "Sign in or create account" screen is gone,
  // replaced by the signed-in home feed.
  await expect(page.getByText("Sign in to Grainline")).not.toBeVisible();
  await expect(page.getByText("Photos from the people you follow, newest first.")).toBeVisible();
});

test("TC-017 user sees expired link outcome and requests a new verification email", async ({
  page,
}) => {
  const stamp = shortId();
  const username = `priya21_${stamp}`;
  const email = `priya+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  await signUp(page, { username, email, pw });

  // The user opens the expired verification link. The expired literal token is always
  // refused, the same way EXPIRED-TOKEN-001 always is for the integration tests
  // (backend/tests/integration/test_auth.py), regardless of which account is pending.
  const response = await page.goto("/auth?token=EXPIRED-TOKEN-002");
  expect(response?.ok()).toBeTruthy();

  // The app shows that the link can no longer be used and offers a way to request a new one.
  await expect(page.getByText("Link not valid")).toBeVisible();
  const resendButton = page.getByRole("button", { name: "Send a new link" });
  await expect(resendButton).toBeVisible();

  await resendButton.click();

  await expect(page.getByText("Get a new verification link")).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send verification link" }).click();

  // The app indicates a new verification email has been sent.
  await expect(page.getByText("Sent")).toBeVisible();
  await expect(page.getByText(`A new verification link is on its way to ${email}.`)).toBeVisible();
});

test("TC-018 user sees already-used link outcome when reopening a consumed verification link", async ({
  page,
}) => {
  const stamp = shortId();
  const username = `carlos55_${stamp}`;
  const email = `carlos+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  await signUp(page, { username, email, pw });

  // The user opens the same verification link again, after it was already used once. The
  // used literal token is always refused, the same way USED-TOKEN-001 always is for the
  // integration tests (backend/tests/integration/test_auth.py).
  const response = await page.goto("/auth?token=USED-TOKEN-002");
  expect(response?.ok()).toBeTruthy();

  // The app shows that the link can no longer be used and offers a way to request a new one,
  // even though the account behind it is already verified.
  await expect(page.getByText("Link not valid")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send a new link" })).toBeVisible();
});
