import { expect, test } from "@playwright/test";

// US-001: Sign up with email and password.
//
// The Sign in or create account screen has no test IDs, so these tests find elements
// by their visible labels and button names, read straight off the rendered screen.
// The "Sign in" and "Create account" tab buttons share their names with the submit
// buttons inside each form, so the tab (always first in the DOM) is `.first()` and the
// form's own submit button (rendered after the form appears) is `.last()`.

const AGE_CHECKBOX_NAME = "I am 13 years old or older.";

/** A password that meets the stated strength rules: upper, lower, digit, special. */
function strongPassword(stamp: string): string {
  return `Aa1!${stamp}`;
}

/** A short, run-unique id: usernames are capped at 20 characters, so Date.now() alone is
 * too long once it is combined with a readable prefix like "helena1_". */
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

async function fillSignupForm(
  page: import("@playwright/test").Page,
  values: { username: string; email: string; pw: string; ageConfirmed: boolean },
) {
  await page.getByLabel("Username").fill(values.username);
  await page.getByLabel("Email address").fill(values.email);
  await page.getByLabel("Password").fill(values.pw);
  const ageBox = page.getByRole("checkbox", { name: AGE_CHECKBOX_NAME });
  if (values.ageConfirmed) {
    await ageBox.check();
  }

  await expect(page.getByLabel("Username")).toHaveValue(values.username);
  await expect(page.getByLabel("Email address")).toHaveValue(values.email);
  await expect(page.getByLabel("Password")).toHaveValue(values.pw);
  if (values.ageConfirmed) {
    await expect(ageBox).toBeChecked();
  } else {
    await expect(ageBox).not.toBeChecked();
  }
}

async function submitSignupForm(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Create account" }).last().click();
}

test("TC-002 visitor signs up successfully through the UI", async ({ page }) => {
  const stamp = shortId();
  const username = `bobby99${stamp}`;
  const email = `bob+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  await openSignupForm(page);
  await fillSignupForm(page, { username, email, pw, ageConfirmed: true });
  await submitSignupForm(page);

  // The screen shows that the account was created and a verification email has been sent.
  await expect(page.getByText("Confirm your email")).toBeVisible();
  await expect(page.getByText("We sent a link to")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
});

test("TC-004 visitor sees username-taken message on signup", async ({ page }) => {
  const stamp = shortId();
  const takenUsername = `helena1_${stamp}`;
  const firstEmail = `helena+${stamp}@example.com`;
  const firstPw = strongPassword(stamp);

  // Preconditions: an account already exists with this username, created through the UI.
  await openSignupForm(page);
  await fillSignupForm(page, {
    username: takenUsername,
    email: firstEmail,
    pw: firstPw,
    ageConfirmed: true,
  });
  await submitSignupForm(page);
  await expect(page.getByText("Confirm your email")).toBeVisible();

  const secondEmail = `helena2+${stamp}@example.com`;
  const secondPw = strongPassword(`${stamp}b`);

  await openSignupForm(page);
  await fillSignupForm(page, {
    username: takenUsername,
    email: secondEmail,
    pw: secondPw,
    ageConfirmed: true,
  });
  await submitSignupForm(page);

  // The screen shows a message explaining that this username is already taken, and no
  // account is created: the screen stays on the signup form, it does not move on to the
  // verification-sent screen.
  await expect(page.getByText("is taken. Try another one.")).toBeVisible();
  await expect(page.getByText("Confirm your email")).not.toBeVisible();
});

test("TC-006 visitor sees password strength message on signup", async ({ page }) => {
  const stamp = shortId();
  const username = `julia1_${stamp}`;
  const email = `julia+${stamp}@example.com`;
  // All lowercase letters and digits: no uppercase letter, no special character.
  const weakPw = `juliapw${stamp}`;

  await openSignupForm(page);
  await fillSignupForm(page, { username, email, pw: weakPw, ageConfirmed: true });
  await submitSignupForm(page);

  // The screen shows a message explaining the password does not meet what is required,
  // and no account is created: the screen stays on the signup form.
  await expect(page.getByText("Use at least 8 characters, including one number.")).toBeVisible();
  await expect(page.getByText("Confirm your email")).not.toBeVisible();
});

test("TC-008 visitor sees email-already-registered message on signup", async ({ page }) => {
  const stamp = shortId();
  const sharedEmail = `dave+${stamp}@example.com`;
  const firstUsername = `dave1_${stamp}`;
  const firstPw = strongPassword(stamp);

  // Preconditions: an account already exists for this email, created through the UI.
  await openSignupForm(page);
  await fillSignupForm(page, {
    username: firstUsername,
    email: sharedEmail,
    pw: firstPw,
    ageConfirmed: true,
  });
  await submitSignupForm(page);
  await expect(page.getByText("Confirm your email")).toBeVisible();

  const secondUsername = `dave2_${stamp}`;
  const secondPw = strongPassword(`${stamp}b`);

  await openSignupForm(page);
  await fillSignupForm(page, {
    username: secondUsername,
    email: sharedEmail,
    pw: secondPw,
    ageConfirmed: true,
  });
  await submitSignupForm(page);

  // The screen shows a message explaining that this email is already registered, and no
  // account is created: the screen stays on the signup form.
  await expect(
    page.getByText("An account already uses this email. Sign in instead, or reset the password."),
  ).toBeVisible();
  await expect(page.getByText("Confirm your email")).not.toBeVisible();
});

test("TC-010 visitor sees minimum-age message when age checkbox left unchecked", async ({
  page,
}) => {
  const stamp = shortId();
  const username = `frank1_${stamp}`;
  const email = `frank+${stamp}@example.com`;
  const pw = strongPassword(stamp);

  await openSignupForm(page);
  await fillSignupForm(page, { username, email, pw, ageConfirmed: false });
  await submitSignupForm(page);

  // The screen shows a message explaining that the minimum age to sign up is 13, and no
  // account is created: the screen stays on the signup form.
  await expect(
    page.getByText(
      "The minimum age to sign up is 13. Tick the box to confirm you are 13 or older.",
    ),
  ).toBeVisible();
  await expect(page.getByText("Confirm your email")).not.toBeVisible();
});
