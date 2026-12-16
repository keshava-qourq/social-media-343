import { expect, test } from "@playwright/test";

// US-003: Log in and log out.
//
// Neither the Sign in or create account screen nor the Profile screen has test IDs, and
// no visible messages were given by the approved screen spec, so these tests find
// elements by their visible labels and button names (the convention
// us001-signup.spec.ts and us002-verify-email.spec.ts use). The "Sign in" and "Create
// account" tab buttons share their names with the submit buttons that appear once the
// matching form is shown, so the tab (always first in the DOM) is `.first()` and the
// form's own submit button is `.last()`.
//
// Each test needs a verified registered user: there is no API or UI shortcut to create
// one directly, so every test signs up a fresh account through the UI and verifies it
// the same way TC-013 in us002-verify-email.spec.ts does -- the literal token
// VALID-TOKEN-002 is tied by the test database to whichever account most recently signed
// up for verification, which, with a single worker running one test at a time to
// completion, is always this test's own account.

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

/** Signs up a new, verified user through the UI and leaves the page on the sign in form,
 * ready to log in with the given credentials. */
async function signUpAndVerify(
  page: import("@playwright/test").Page,
  values: { username: string; email: string; pw: string },
) {
  await openSignupForm(page);
  await page.getByLabel("Username").fill(values.username);
  await page.getByLabel("Email address").fill(values.email);
  await page.getByLabel("Password").fill(values.pw);
  await page.getByRole("checkbox", { name: AGE_CHECKBOX_NAME }).check();
  await page.getByRole("button", { name: "Create account" }).last().click();

  await expect(page.getByText("Confirm your email")).toBeVisible();

  const response = await page.goto("/auth?token=VALID-TOKEN-002");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByText("Email confirmed")).toBeVisible();

  await page.getByRole("button", { name: "Go to sign in" }).click();
  await expect(page.getByText("Sign in to Grainline")).toBeVisible();
}

async function login(page: import("@playwright/test").Page, email: string, pw: string) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(pw);
  await page.getByRole("button", { name: "Sign in" }).last().click();
}

test("TC-031 user logs in and reaches the home feed", async ({ page }) => {
  const stamp = shortId();
  const username = `dana31_${stamp}`;
  const email = `dana31+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  // Preconditions: a verified registered user Dana exists, and she is signed out and on
  // the Sign in or create account screen.
  await signUpAndVerify(page, { username, email, pw });

  await login(page, email, pw);

  // The person is taken away from the sign in screen...
  await expect(page.getByText("Sign in to Grainline")).not.toBeVisible();
  // ...and the home feed is shown, confirming she is authenticated.
  await expect(page.getByText("Photos from the people you follow, newest first.")).toBeVisible();
});

test("TC-034 user sees a generic error after entering a wrong password", async ({ page }) => {
  const stamp = shortId();
  const username = `dana34_${stamp}`;
  const email = `dana34+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  // Preconditions: a verified registered user Dana exists, and she is signed out and on
  // the Sign in or create account screen.
  await signUpAndVerify(page, { username, email, pw });

  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(`Wrong#${stamp}`);
  await page.getByRole("button", { name: "Sign in" }).last().click();

  // A single generic error message is shown, without saying whether the email or the
  // password was wrong.
  await expect(
    page.getByText(
      "That email and password don't match an account. Check for a typo, or reset your password.",
    ),
  ).toBeVisible();

  // Login is rejected and the person stays on the sign in screen, not authenticated.
  await expect(page.getByText("Sign in to Grainline")).toBeVisible();
  await expect(
    page.getByText("Photos from the people you follow, newest first."),
  ).not.toBeVisible();
});

test("TC-036 user logs out and loses access to a protected page", async ({ page }) => {
  const stamp = shortId();
  const username = `dana36_${stamp}`;
  const email = `dana36+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  // Preconditions: a verified registered user Dana exists, and she is already logged in
  // and viewing her Profile screen. The session lives only in the single-page app's
  // memory (there is no token in local or session storage), so every move between
  // screens below is a click on the app's own navigation, never a page.goto: a full page
  // load would throw the session away regardless of what logout does, and that is not
  // what this case is testing.
  await signUpAndVerify(page, { username, email, pw });
  await login(page, email, pw);

  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByRole("button", { name: "Edit profile" })).toBeVisible();

  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("button", { name: "Log out" }).click();

  // The person is taken away from the Profile screen and is no longer logged in.
  await expect(page.getByText("Sign in to Grainline")).toBeVisible();

  // Trying to open the Profile screen again without logging in shows the sign in form
  // instead: the protected page cannot be viewed. There is no session left to lose here,
  // so a fresh page load (as if opening the URL directly) is used for this one check.
  const retryResponse = await page.goto("/profile");
  expect(retryResponse?.ok()).toBeTruthy();
  await expect(page.getByText("Sign in to Grainline")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit profile" })).not.toBeVisible();

  // Logging in again, successfully, makes the Profile screen viewable once more.
  await login(page, email, pw);
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByRole("button", { name: "Edit profile" })).toBeVisible();
});
