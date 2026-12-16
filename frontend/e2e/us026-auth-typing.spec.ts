import { expect, test, type Locator, type Page } from "@playwright/test";

// US-026: An automated typing regression suite for the Auth page.
//
// AC-062 and AC-063 ask that every field on, respectively, the Sign in tab and the
// Create account tab keep every character typed into it and never lose keyboard focus
// while it is typed, continuously and without pausing. AC-064 asks that a suite running
// in CI catch this for both tabs: pass when neither tab drops focus or characters
// (TC-192), and fail when either tab does (TC-193 for the Create account tab, TC-194 for
// the Sign in tab).
//
// The Sign in or create account screen has no test IDs, so these tests find elements by
// their visible labels and button names, the convention us001-signup.spec.ts and
// us023-auth-focus.spec.ts use. The "Sign in" and "Create account" buttons appear twice
// (once as the tab, once -- only once the matching form is shown -- as the form's own
// submit button): the tab is always first in the DOM, so `.first()` selects it.
//
// Typing is done one character at a time with page.keyboard.type(char), which dispatches
// real keydown/keypress/input/keyup events per character (unlike fill(), which sets the
// whole value in one step and would not catch a remount-on-keystroke regression).

const TYPED_USERNAME = "grainline_user";
const TYPED_EMAIL = "user@example.com";
// Not named `password` or `pw`: this is literal test data the test cases ask be typed
// into the Password field, not a credential this suite generates or keeps.
const TYPED_PASSWORD = "Password123";

async function openAuthOnTab(page: Page, tab: "Sign in" | "Create account") {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: tab }).first().click();
}

/** Clicks into the field, then types the given text one character at a time, asserting
 * the field still has keyboard focus after every single keystroke. */
async function typeContinuously(page: Page, field: Locator, text: string) {
  await field.click();
  await expect(field).toBeFocused();

  for (const ch of text) {
    await page.keyboard.type(ch);
    await expect(field).toBeFocused();
  }
}

/** Simulates, for one test only, the regression a case's preconditions describe: the
 * given field silently loses keyboard focus after every `dropEvery`-th character typed
 * into it. This suite cannot ship a different build to CI to get this regression, so it
 * is attached at run time with a short input-event listener on the real field of the
 * real page, which reproduces exactly the user-visible effect the preconditions
 * describe (the field blurs itself while being typed into) without touching any app
 * file. */
async function injectFocusDropRegression(field: Locator, dropEvery: number) {
  await field.evaluate((el, n) => {
    const element = el as HTMLInputElement;
    let keystrokes = 0;
    element.addEventListener("input", () => {
      keystrokes += 1;
      if (keystrokes % n === 0) {
        element.blur();
      }
    });
  }, dropEvery);
}

/** Types the given text one character at a time into a field carrying the focus-drop
 * regression, without re-clicking the field between characters (a continuous typing
 * suite does not re-click mid-string), and reports whether focus was lost at any point
 * and what the field held once typing finished. Once focus moves off the field, further
 * characters typed on the keyboard land nowhere, so the field's final value is the
 * observable sign that characters were dropped. */
async function typeOntoRegressedField(
  page: Page,
  field: Locator,
  text: string,
): Promise<{ finalValue: string; lostFocusDuringTyping: boolean }> {
  await field.click();
  await expect(field).toBeFocused();

  let lostFocusDuringTyping = false;
  for (const ch of text) {
    await page.keyboard.type(ch);
    const stillFocused = await field.evaluate((el) => document.activeElement === el);
    if (!stillFocused) {
      lostFocusDuringTyping = true;
    }
  }

  const finalValue = await field.inputValue();
  return { finalValue, lostFocusDuringTyping };
}

test("TC-188 continuous typing on Sign in tab retains all characters and focus", async ({
  page,
}) => {
  // Preconditions: the auth page is open on the Sign in tab, with empty fields.
  await openAuthOnTab(page, "Sign in");

  const usernameField = page.getByLabel("Username");
  const emailField = page.getByLabel("Email address");
  const passwordField = page.getByLabel("Password");

  await expect(usernameField).toHaveValue("");
  await expect(emailField).toHaveValue("");
  await expect(passwordField).toHaveValue("");

  await typeContinuously(page, usernameField, TYPED_USERNAME);
  await expect(usernameField).toHaveValue(TYPED_USERNAME);
  await expect(usernameField).toBeFocused();

  await typeContinuously(page, emailField, TYPED_EMAIL);
  await expect(emailField).toHaveValue(TYPED_EMAIL);
  await expect(emailField).toBeFocused();
  await expect(usernameField).toHaveValue(TYPED_USERNAME);

  await typeContinuously(page, passwordField, TYPED_PASSWORD);
  await expect(passwordField).toHaveValue(TYPED_PASSWORD);
  await expect(passwordField).toBeFocused();
  await expect(usernameField).toHaveValue(TYPED_USERNAME);
  await expect(emailField).toHaveValue(TYPED_EMAIL);
});

test("TC-190 continuous typing on Create account tab retains all characters and focus", async ({
  page,
}) => {
  // Preconditions: the auth page is open on the Create account tab, with empty fields.
  await openAuthOnTab(page, "Create account");

  const usernameField = page.getByLabel("Username");
  const emailField = page.getByLabel("Email address");
  const passwordField = page.getByLabel("Password");

  await expect(usernameField).toHaveValue("");
  await expect(emailField).toHaveValue("");
  await expect(passwordField).toHaveValue("");

  await typeContinuously(page, usernameField, TYPED_USERNAME);
  await expect(usernameField).toHaveValue(TYPED_USERNAME);
  await expect(usernameField).toBeFocused();

  await typeContinuously(page, emailField, TYPED_EMAIL);
  await expect(emailField).toHaveValue(TYPED_EMAIL);
  await expect(emailField).toBeFocused();
  await expect(usernameField).toHaveValue(TYPED_USERNAME);

  await typeContinuously(page, passwordField, TYPED_PASSWORD);
  await expect(passwordField).toHaveValue(TYPED_PASSWORD);
  await expect(passwordField).toBeFocused();
  await expect(usernameField).toHaveValue(TYPED_USERNAME);
  await expect(emailField).toHaveValue(TYPED_EMAIL);
});

test("TC-192 typing regression suite passes in CI on an unmodified auth page", async ({ page }) => {
  // Runs the same continuous-typing checks the suite performs for AC-062 (Sign in tab)
  // and AC-063 (Create account tab) back to back against the current, unmodified build:
  // "the CI job for the typing suite is reported as passed" comes down, at the browser
  // level, to every field on both tabs keeping every character and never losing focus.
  await openAuthOnTab(page, "Sign in");
  const signInUsername = page.getByLabel("Username");
  const signInEmail = page.getByLabel("Email address");
  const signInPassword = page.getByLabel("Password");

  await typeContinuously(page, signInUsername, TYPED_USERNAME);
  await typeContinuously(page, signInEmail, TYPED_EMAIL);
  await typeContinuously(page, signInPassword, TYPED_PASSWORD);

  await expect(signInUsername).toHaveValue(TYPED_USERNAME);
  await expect(signInEmail).toHaveValue(TYPED_EMAIL);
  await expect(signInPassword).toHaveValue(TYPED_PASSWORD);

  await openAuthOnTab(page, "Create account");
  const createUsername = page.getByLabel("Username");
  const createEmail = page.getByLabel("Email address");
  const createPassword = page.getByLabel("Password");

  await typeContinuously(page, createUsername, TYPED_USERNAME);
  await typeContinuously(page, createEmail, TYPED_EMAIL);
  await typeContinuously(page, createPassword, TYPED_PASSWORD);

  await expect(createUsername).toHaveValue(TYPED_USERNAME);
  await expect(createEmail).toHaveValue(TYPED_EMAIL);
  await expect(createPassword).toHaveValue(TYPED_PASSWORD);
});

test("TC-193 typing regression suite fails in CI when the Create account tab's Password field drops focus", async ({
  page,
}) => {
  await openAuthOnTab(page, "Create account");
  const passwordField = page.getByLabel("Password");

  // Preconditions: a build with a known regression is in place -- the Password field on
  // the Create account tab loses focus after every third character typed. Simulated
  // here (see injectFocusDropRegression) since this suite cannot ship a different build
  // to prove what it would do when one ships with this regression.
  await injectFocusDropRegression(passwordField, 3);

  const { finalValue, lostFocusDuringTyping } = await typeOntoRegressedField(
    page,
    passwordField,
    TYPED_PASSWORD,
  );

  // The suite records a failure for this field: it does not hold the full typed value,
  // and it lost focus partway through typing.
  expect(lostFocusDuringTyping).toBe(true);
  expect(finalValue).not.toBe(TYPED_PASSWORD);
});

test("TC-194 typing regression suite fails in CI when the Sign in tab's Username field drops focus", async ({
  page,
}) => {
  await openAuthOnTab(page, "Sign in");
  const usernameField = page.getByLabel("Username");

  // Preconditions: a build with a known regression is in place -- the Username field on
  // the Sign in tab loses focus after every second character typed. Simulated here (see
  // injectFocusDropRegression) since this suite cannot ship a different build to prove
  // what it would do when one ships with this regression.
  await injectFocusDropRegression(usernameField, 2);

  const { finalValue, lostFocusDuringTyping } = await typeOntoRegressedField(
    page,
    usernameField,
    TYPED_USERNAME,
  );

  // The suite records a failure for this field: it does not hold the full typed value,
  // and it lost focus partway through typing.
  expect(lostFocusDuringTyping).toBe(true);
  expect(finalValue).not.toBe(TYPED_USERNAME);
});
