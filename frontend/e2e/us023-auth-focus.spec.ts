import { expect, test } from "@playwright/test";

// US-023: The Auth screen's fields must accept a full string typed without interruption
// and never lose keyboard focus mid-type (no remount on each keystroke).
//
// The Sign in or create account screen has no test IDs, so these tests find elements by
// their visible labels and button names, the convention us001-signup.spec.ts and
// us003-login-logout.spec.ts use. The "Sign in" and "Create account" buttons appear
// twice (once as the tab, once -- only once the matching form is shown -- as the form's
// own submit button): the tab is always first in the DOM, so `.first()` selects it.
//
// Typing is done one character at a time with page.keyboard.type(char), which dispatches
// real keydown/keypress/input/keyup events per character (unlike fill(), which sets the
// whole value in one step and would not catch a remount-on-keystroke regression).
// Keyboard focus is re-checked after every character, which is the behaviour each case
// is proving.

async function openAuthOnTab(
  page: import("@playwright/test").Page,
  tab: "Sign in" | "Create account",
) {
  const response = await page.goto("/auth");
  expect(response?.ok()).toBeTruthy();

  await expect(page.getByRole("button", { name: "Sign in" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" }).first()).toBeVisible();

  await page.getByRole("button", { name: tab }).first().click();
}

/** Clicks into the field, then types the given text one character at a time, asserting
 * the field still has keyboard focus after every single keystroke. */
async function typeContinuously(
  page: import("@playwright/test").Page,
  field: import("@playwright/test").Locator,
  text: string,
) {
  await field.click();
  await expect(field).toBeFocused();

  for (const ch of text) {
    await page.keyboard.type(ch);
    await expect(field).toBeFocused();
  }
}

test("TC-178 continuous typing in Username field keeps focus", async ({ page }) => {
  // Preconditions: the /auth page is open on the Sign in tab.
  await openAuthOnTab(page, "Sign in");

  const usernameField = page.getByLabel("Username");
  await typeContinuously(page, usernameField, "grainline_user");

  // The field shows the full text and kept keyboard focus for every keystroke.
  await expect(usernameField).toHaveValue("grainline_user");
  await expect(usernameField).toBeFocused();
});

test("TC-180 continuous typing in Email field keeps focus", async ({ page }) => {
  // Preconditions: the /auth page is open on the Create account tab.
  await openAuthOnTab(page, "Create account");

  const emailField = page.getByLabel("Email address");
  await typeContinuously(page, emailField, "user@example.com");

  // The field shows the full text and kept keyboard focus for every keystroke.
  await expect(emailField).toHaveValue("user@example.com");
  await expect(emailField).toBeFocused();
});

test("TC-182 continuous typing in Password field keeps focus on Sign in tab", async ({ page }) => {
  // Preconditions: the /auth page is open on the Sign in tab.
  await openAuthOnTab(page, "Sign in");

  const passwordField = page.getByLabel("Password");
  await typeContinuously(page, passwordField, "Password123");

  // The field shows the full text and kept keyboard focus for every keystroke.
  await expect(passwordField).toHaveValue("Password123");
  await expect(passwordField).toBeFocused();
});

test("TC-183 continuous typing in Password field keeps focus on Create account tab", async ({
  page,
}) => {
  // Preconditions: the /auth page is open on the Create account tab.
  await openAuthOnTab(page, "Create account");

  const passwordField = page.getByLabel("Password");
  await typeContinuously(page, passwordField, "Password123");

  // The field shows the full text and kept keyboard focus for every keystroke.
  await expect(passwordField).toHaveValue("Password123");
  await expect(passwordField).toBeFocused();
});

test("TC-186 editing mid-string does not reset cursor or lose focus", async ({ page }) => {
  // Preconditions: the /auth page is open on the Create account tab.
  await openAuthOnTab(page, "Create account");

  const usernameField = page.getByLabel("Username");
  await typeContinuously(page, usernameField, "grainlineuser");
  await expect(usernameField).toHaveValue("grainlineuser");
  await expect(usernameField).toBeFocused();

  // Place the cursor right after the letters "grain" (index 5), between "grain" and
  // "lineuser", using keyboard navigation rather than a pixel-position click, which
  // would be unreliable across renders.
  await usernameField.press("Home");
  for (let i = 0; i < "grain".length; i += 1) {
    await usernameField.press("ArrowRight");
  }
  await expect(usernameField).toBeFocused();
  let cursor = await usernameField.evaluate((el) => (el as HTMLInputElement).selectionStart);
  expect(cursor).toBe("grain".length);

  // Type the inserted character without clicking elsewhere.
  await page.keyboard.type("_");

  // The inserted character appears at the clicked position, the cursor stays right
  // after it (not jumped to the end of the text), and focus is never lost.
  await expect(usernameField).toHaveValue("grain_lineuser");
  await expect(usernameField).toBeFocused();
  cursor = await usernameField.evaluate((el) => (el as HTMLInputElement).selectionStart);
  expect(cursor).toBe("grain_".length);
});
